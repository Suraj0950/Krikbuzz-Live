/**
 * k6 load test: 50 fans on one live match, each dropping and resuming their connection twice.
 *
 *   docker compose --profile loadtest run --rm loadtest
 *
 * Every fan compares the sequence numbers it received with the server's stored ball log, so a
 * single missing, repeated or reordered delivery fails the run.
 */
import { check } from 'k6';
import http from 'k6/http';
import { Counter, Rate, Trend } from 'k6/metrics';
import { WebSocket } from 'k6/websockets';

const BASE = __ENV.BASE_URL || 'http://localhost:8080';
const FANS = Number(__ENV.FANS || 50);
const SOCKET = `${BASE.replace(/^http/, 'ws')}/ws`;

/** Seconds connected, then seconds away. */
const SESSIONS = [
  { online: 16, away: 5 },
  { online: 13, away: 4 },
  { online: 9, away: 0 },
];

const ballLatency = new Trend('ball_delivery_latency', true);
const replayTime = new Trend('replay_time', true);
const ballsReceived = new Counter('balls_received');
const framesReceived = new Counter('frames_received');
const missing = new Counter('balls_missing');
const duplicated = new Counter('balls_duplicated');
const outOfOrder = new Counter('balls_out_of_order');
const connected = new Rate('ws_connect_success');
const resumed = new Rate('ws_reconnect_success');
const apiErrors = new Rate('api_errors');
const signupTime = new Trend('signup_time', true);
const apiTime = new Trend('api_time', true);

const NONE = [{ threshold: 'count==0' }];

export const options = {
  scenarios: { fans: { executor: 'per-vu-iterations', vus: FANS, iterations: 1, maxDuration: '2m' } },
  summaryTrendStats: ['med', 'p(95)', 'p(99)', 'max'],
  thresholds: {
    ball_delivery_latency: ['p(99)<1000'],
    balls_missing: NONE,
    balls_duplicated: NONE,
    balls_out_of_order: NONE,
    balls_received: ['count>0'],
    ws_connect_success: ['rate==1'],
    ws_reconnect_success: ['rate==1'],
    api_errors: ['rate==0'],
    api_time: ['p(95)<500'],
    checks: ['rate==1'],
  },
};

const pause = (seconds) => new Promise((resolve) => setTimeout(resolve, seconds * 1000));

async function call(method, path, body, token, accepted = [200, 201]) {
  // Asynchronous, so a slow response never delays the socket events whose latency is being measured.
  const response = await http.asyncRequest(method, `${BASE}${path}`, body && JSON.stringify(body), {
    headers: { 'Content-Type': 'application/json', ...(token && { Authorization: `Bearer ${token}` }) },
    responseCallback: http.expectedStatuses(...accepted),
    tags: { name: `${method} ${path.split('?')[0]}` },
  });
  const isAccepted = accepted.includes(response.status);
  apiErrors.add(!isAccepted);
  // Fifty simultaneous signups are a burst of deliberately slow password hashing; report them apart.
  (path === '/api/auth/signup' ? signupTime : apiTime).add(response.timings.duration);
  if (!isAccepted) console.error(`${method} ${path} -> ${response.status} ${response.body}`);
  return response;
}

/** Stays connected for the given time; `position.seq` is the last ball received in any session. */
function watch(position, received, seconds, isReconnect) {
  return new Promise((resolve) => {
    const openedAt = Date.now();
    const socket = new WebSocket(`${SOCKET}?matchId=demo&since=${position.seq}`);
    let isSynced = false;
    socket.onmessage = ({ data }) => {
      const now = Date.now();
      framesReceived.add(1);
      const frame = JSON.parse(data);
      if (frame.type === 'synced') {
        isSynced = true;
        if (isReconnect) replayTime.add(now - openedAt);
      }
      if (frame.type !== 'ball') return;
      ballsReceived.add(1);
      if (frame.seq <= position.seq) (received.has(frame.seq) ? duplicated : outOfOrder).add(1);
      received.add(frame.seq);
      position.seq = Math.max(position.seq, frame.seq);
      // Replayed balls are old by design; only live ones say anything about propagation.
      if (isSynced) ballLatency.add(Math.max(0, now - Date.parse(frame.data.timestamp)));
    };
    socket.onclose = () => {
      (isReconnect ? resumed : connected).add(isSynced);
      resolve();
    };
    setTimeout(() => socket.close(), seconds * 1000);
  });
}

async function behaveLikeAFan(token, user) {
  await pause(1 + Math.random() * 6);
  const { state } = (await call('GET', '/api/matches/demo')).json().match;
  const innings = state.innings[state.innings.length - 1];
  // Two overs ahead, so the prediction cannot lose a race with the match; it may fall past the innings.
  const over = (innings ? innings.currentOver.over : 0) + 2;
  if (innings && !innings.isComplete && over < 20) {
    const bucket = ['0-5', '6-10', '11+'][__VU % 3];
    // 409: the innings ended between reading the score and predicting.
    await call('POST', '/api/matches/demo/predictions', { innings: innings.innings, over, bucket }, token, [201, 409]);
  }
  for (let round = 0; round < 3; round += 1) {
    await pause(2 + Math.random() * 6);
    await Promise.all([
      call('POST', '/api/matches/demo/chat', { text: `${user.name} is loving this over, round ${round + 1}` }, token),
      call('GET', '/api/matches/demo/leaderboard', null, token),
      call('POST', '/api/matches/demo/ask', { question: 'What is the current run rate?' }, token),
      call('GET', '/api/matches/demo/commentary?limit=30'),
    ]);
  }
}

export default async function () {
  const signup = await call('POST', '/api/auth/signup', {
    email: `load-${Date.now()}-${__VU}@test.local`, password: 'load-test-password', name: `Load Fan ${__VU}`,
  });
  const { token, user } = signup.json();
  const start = (await call('GET', '/api/matches/demo')).json().match.state.lastSeq;

  const position = { seq: start };
  const received = new Set();
  const activity = behaveLikeAFan(token, user);
  for (let i = 0; i < SESSIONS.length; i += 1) {
    await watch(position, received, SESSIONS[i].online, i > 0);
    await pause(SESSIONS[i].away);
  }
  await activity;

  const log = (await call('GET', `/api/matches/demo/balls?since=${start}`)).json().balls;
  const expected = log.map((ball) => ball.seq).filter((seq) => seq <= position.seq);
  const lost = expected.filter((seq) => !received.has(seq));
  missing.add(lost.length);
  check(null, {
    'received exactly the balls in the database': () => lost.length === 0 && received.size === expected.length,
    'the match kept moving': () => expected.length >= 15,
  });
}

export function handleSummary({ metrics, state }) {
  const value = (name, stat) => metrics[name]?.values[stat] ?? 0;
  const ms = (name) => ['med', 'p(95)', 'p(99)', 'max'].map((stat) => `${value(name, stat).toFixed(1)}`.padStart(9)).join('');
  const percent = (name) => `${(value(name, 'rate') * 100).toFixed(2)}%`;
  const failed = Object.entries(metrics).flatMap(([name, metric]) =>
    Object.entries(metric.thresholds || {}).filter(([, result]) => !result.ok).map(([rule]) => `${name} ${rule}`));
  const lines = [
    '', `KRIKBUZZ LIVE LOAD TEST: ${FANS} concurrent fans, ${(state.testRunDurationMs / 1000).toFixed(0)}s, ${BASE}`, '',
    `Connection success       ${percent('ws_connect_success')}`,
    `Reconnect success        ${percent('ws_reconnect_success')} of ${FANS * (SESSIONS.length - 1)}`,
    `Balls received           ${value('balls_received', 'count')}`,
    `Frames received          ${value('frames_received', 'count')} (${value('frames_received', 'rate').toFixed(1)}/s)`,
    `Missing balls            ${value('balls_missing', 'count')}`,
    `Duplicate balls          ${value('balls_duplicated', 'count')}`,
    `Out-of-order balls       ${value('balls_out_of_order', 'count')}`,
    `API requests             ${value('http_reqs', 'count')} (${value('http_reqs', 'rate').toFixed(1)}/s), errors ${percent('api_errors')}`, '',
    `Milliseconds                 p50      p95      p99      max`,
    `Ball delivery latency  ${ms('ball_delivery_latency')}`,
    `Reconnect and replay   ${ms('replay_time')}`,
    `API response time      ${ms('api_time')}`,
    `Signup (all at once)   ${ms('signup_time')}`, '',
    failed.length === 0 ? 'RESULT: PASS, all thresholds met' : `RESULT: FAIL\n  ${failed.join('\n  ')}`, '',
  ];
  return { stdout: `${lines.join('\n')}\n` };
}
