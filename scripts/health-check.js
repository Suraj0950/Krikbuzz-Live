/**
 * Verifies a running deployment end to end:
 *   node scripts/health-check.js https://api.example.com
 * Checks the health endpoints, that the demo match is advancing, and live + replay WebSocket delivery.
 */
const base = (process.argv[2] ?? process.env.BASE_URL ?? 'http://localhost:8080').replace(/\/+$/, '');

async function getJson(path) {
  const response = await fetch(base + path, { signal: AbortSignal.timeout(10_000) });
  if (!response.ok) throw new Error(`${path} returned HTTP ${response.status}`);
  return response.json();
}

/** Resumes three balls in the past and waits for the replay plus one live ball. */
function receiveBalls(lastSeq) {
  const since = Math.max(0, lastSeq - 3);
  return new Promise((resolve, reject) => {
    const socket = new WebSocket(`${base.replace(/^http/, 'ws')}/ws?matchId=demo&since=${since}`);
    const timer = setTimeout(() => finish(new Error('no live ball within 12 seconds')), 12_000);
    let expected = since + 1;
    const finish = (error) => {
      clearTimeout(timer);
      socket.close();
      if (error) reject(error);
      else resolve(expected - 1);
    };
    socket.onerror = () => finish(new Error('connection failed'));
    socket.onmessage = ({ data }) => {
      const frame = JSON.parse(data);
      if (frame.type !== 'ball') return;
      if (frame.seq !== expected) return finish(new Error(`expected ball ${expected}, received ${frame.seq}`));
      expected += 1;
      if (frame.seq > lastSeq) finish();
    };
  });
}

let lastSeq = 0;
const checks = {
  'API is alive': async () => (await getJson('/api/health')).status,
  'Dependencies are ready': async () => {
    const { status } = await getJson('/api/ready');
    if (status !== 'ok') throw new Error(`status is ${status}`);
    return status;
  },
  'Demo match exists': async () => {
    lastSeq = (await getJson('/api/matches/demo')).match.state.lastSeq;
    return `at ball ${lastSeq}`;
  },
  'WebSocket replays, then goes live': async () => `received up to ball ${await receiveBalls(lastSeq)}`,
};

console.log(`Checking ${base}`);
for (const [name, run] of Object.entries(checks)) {
  try {
    console.log(`  ok    ${name}: ${await run()}`);
  } catch (error) {
    console.log(`  FAIL  ${name}: ${error.message}`);
    process.exitCode = 1;
  }
}
