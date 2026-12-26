# Architecture

Krikbuzz Live turns one stream of deliveries into a live score, commentary, predictions, chat and answers for every connected fan. Three decisions shape everything else:

1. **The ball log is the source of truth.** Every delivery is one immutable MongoDB document with a gap-free sequence number. Scores, archives and answers are all derived from it and can be rebuilt.
2. **Pub/Sub is only a fast path.** Redis can lose a message, or be down. Correct delivery depends on sequence numbers and MongoDB, never on Redis.
3. **One scoring engine.** The rules of cricket live in [`shared/engine`](shared/engine) as pure functions, used by the simulator, the API, the statistics service and the browser.

## System overview

```mermaid
flowchart LR
  fan([Fans]) -->|HTTPS| edge[Nginx / CDN]
  edge -->|/api| api[API<br/>SERVICES=api]
  edge -->|/ws| hub[Realtime hubs<br/>SERVICES=ws]
  sim[Simulator<br/>SERVICES=simulator] -->|1. insert ball| mongo[(MongoDB)]
  sim -->|2. publish| pubsub{{Redis Pub/Sub}}
  sim -->|3. enqueue| queue[[BullMQ queue]]
  api --> mongo
  api -->|chat, admin balls| pubsub
  pubsub --> hub
  hub -->|replay, reconcile| mongo
  queue --> worker[Workers<br/>SERVICES=worker]
  worker --> llm[Claude / Gemini / Groq / OpenRouter]
  worker -->|commentary| mongo
  worker -->|commentary| pubsub
  api --> llm
```

The backend is one image. `SERVICES` picks the roles a process plays, so development runs one process and production scales each role separately. [`application.ts`](backend/src/application.ts) is the composition root that wires them together.

## Backend

| Layer | Responsibility |
| --- | --- |
| `routes`, `middlewares` | URL mapping, authentication, admin checks, rate limits |
| `controllers` | Parse input with Zod, call a service, shape the response |
| `services` | Business rules: deliveries, predictions, chat, moderation, commentary, ask |
| `repositories` | MongoDB queries for matches, balls, commentary and archives |
| `simulator` | Ball generator, leader lock, delivery timer |
| `sockets` | WebSocket server, hub, per-fan delivery algorithm |
| `events`, `queues`, `workers`, `jobs` | Pub/Sub, background work and its repair pass |
| `ai` | Provider adapters, budget and circuit breaker, grounding checks, fallbacks |

## Frontend

React with TanStack Query for request/response data and Zustand for the live match.

- [`LiveMatchProvider`](frontend/src/context/LiveMatchProvider.tsx) owns the single snapshot and socket for the whole app.
- [`MatchSocket`](frontend/src/services/matchSocket.ts) tracks the last sequence, reconnects with exponential backoff and jitter, and treats 20 seconds of silence as a dead connection.
- [`matchStore`](frontend/src/store/matchStore.ts) feeds each ball to the shared engine. The score updates instantly, and no request is made per ball.
- The service worker caches the app shell and the public score, never user data. An offline score is labelled with the time it was saved.

## Data model

```mermaid
erDiagram
  MATCH ||--o{ BALL : "has, by seq"
  MATCH ||--o{ MATCH_STATISTICS : "archives innings"
  BALL ||--o| COMMENTARY : "described by"
  USER ||--o{ PREDICTION : makes
  USER ||--o{ CHAT_MESSAGE : writes
  USER ||--o{ PUSH_SUBSCRIPTION : registers
  MATCH { string _id PK "demo" }
  MATCH { int lastSeq "snapshot position" }
  MATCH { object state "materialised score" }
  BALL { int seq "unique per match" }
  BALL { int innings }
  BALL { int over "zero-based" }
  PREDICTION { string bucket "0-5, 6-10, 11+" }
  PREDICTION { string status "open, scored, void" }
```

| Index | Purpose |
| --- | --- |
| `balls {matchId, seq}` unique | Commit point for a delivery; also serves replay in order |
| `balls {matchId, innings, over, seq}` | Rebuild an innings, total an over |
| `predictions {matchId, userId, innings, over}` unique | One prediction per fan per over; "my predictions" |
| `predictions {matchId, innings, over}` where open | Find what needs settling; stays tiny |
| `predictions {matchId, status, userId, points}` | Leaderboard aggregation |
| `commentaries {matchId, seq}` unique | One line per ball, so retries are harmless |
| `matchstatistics {matchId, innings}` unique | One archive per innings; history newest first |
| `chatmessages {matchId, _id}` | Pages of one room |
| `users {email}` unique | Decides simultaneous signups |
| `pushsubscriptions {endpoint}` unique | One record per browser |

**Endless match.** The match id is always `demo`. Fixtures follow one another inside it, and `innings` keeps counting (1 and 2 are the first fixture, 3 and 4 the second), so `(innings, over)` never repeats. Teams, venue and toss are a pure function of the fixture number, so the server and browsers agree without exchanging them.

## Bowling a ball

[`DeliveryService`](backend/src/services/delivery.service.ts) is the only write path, shared by the simulator and the admin endpoint.

1. Load the state: the saved snapshot plus any balls after it.
2. Generate the next ball with `seq = lastSeq + 1`.
3. Insert it. **The unique index is the commit.** If another writer owns that number, back off, reload and try again.
4. Publish it.
5. Save the snapshot, only if it is newer than the stored one.
6. Start follow-up work (commentary, settlement, archive, push) without waiting for it.

A crash after step 3 loses nothing: the next load replays the log over the old snapshot.

**One simulator at a time.** A Redis lease elects a leader. It controls pace, not correctness, because a paused process can wake up after its lease expired. If that happens, the unique index rejects its ball. A standby checks every 500 ms and takes over when the 4.5 second lease lapses.

## Delivering every ball

```mermaid
sequenceDiagram
  participant F as Fan (since=100)
  participant H as Hub
  participant R as Redis
  participant M as MongoDB
  F->>H: connect
  Note over H: register fan, start buffering
  H->>R: subscribe, wait for confirmation
  H->>M: last persisted seq?
  M-->>H: 104
  R-->>H: live ball 105 (buffered)
  H->>M: balls 101 to 104
  M-->>H: 101, 102, 103, 104
  H-->>F: 101, 102, 103, 104
  H-->>F: 105 from the buffer
  Note over H: buffer empty, go live
  R-->>H: 106
  H-->>F: 106
```

Subscribing after reading history would lose any ball published between the two. Subscribing first closes that window, and the overlap it creates is removed by sequence number. [`FanConnection`](backend/src/sockets/fanConnection.ts) holds this logic:

- A ball is sent from exactly one function, which refuses anything but `lastSeq + 1`. Gaps, repeats and reordering are therefore impossible within a connection.
- A live ball that skips ahead sends the connection back to replay before anything newer goes out.
- Every two seconds the hub compares each fan with the database. This finds a lost ball even when no later ball reveals the gap, and keeps scores moving when Redis is down.
- A client that stops reading is disconnected before it can exhaust memory. It resumes with `since` and loses nothing.

Because a connection's only state is `since`, a fan can resume on any instance. **Sticky sessions are not needed.**

**Why `ws` rather than Socket.IO.** The required contract is a plain URL, `/ws?matchId=demo&since=123`, with plain JSON frames. Socket.IO adds its own handshake and framing, so an ordinary WebSocket client could not use it. Its rooms and Redis adapter would also not replace the sequence logic above.

## Predictions

```mermaid
stateDiagram-v2
  [*] --> open: submitted before the over's first ball
  open --> scored: over finished
  open --> void: innings ended before that over
```

- **Locking.** The ball log decides. The service inserts the prediction and then checks whether the over has a first ball. If it does, the prediction is withdrawn and rejected, which covers a race with the simulator.
- **Settlement.** Whenever an over ends, every open prediction behind the current position is settled. Work missed in a crash is picked up next time.
- **No double scoring.** Updates only match `status: open`, so each prediction changes once. The leaderboard sums predictions and keeps no separate counter that could drift.
- An over cut short by the end of an innings counts with the runs it had. Extras always count.

## AI

Every call goes through [`AiClient`](backend/src/ai/aiClient.ts), which returns `null` when AI is disabled, slow, failing or over budget. Each caller therefore has to have a fallback. Background commentary may use at most 80% of the request budget, so questions and moderation still get through.

**Commentary.** The ball is broadcast first. A BullMQ job then asks the model for one sentence using only that ball's fields. The text is discarded for a template if it contains a number, player or outcome that the ball does not. A repair pass fills in lines whose job was lost.

**Ask the Match** (`POST /ask`).

```mermaid
flowchart LR
  q[Question] --> scope{In scope?}
  scope -- no --> refuse[Fixed refusal]
  scope -- yes --> rules[Match a known intent]
  rules -- none --> classify[LLM picks an intent id]
  classify -- unknown --> refuse
  rules --> compute[Compute the answer<br/>from stored balls]
  classify --> compute
  compute --> phrase[LLM rephrases]
  phrase --> guard{Any new number<br/>or name?}
  guard -- yes --> verified[Send the computed sentence]
  guard -- no --> friendly[Send the rephrased answer]
```

The model never sees raw data and never calculates. At worst it can choose the wrong known question or phrase a correct fact awkwardly.

**Krik AI** (`POST /ask/stream`), which the interface uses, is a real conversation. The model reads the whole verified scorecard, plus the computed answer when there is one, and replies in its own words. [`isFaithful`](backend/src/ai/grounding.ts) then checks the finished reply before the fan sees any of it: every figure must be on the scorecard, a figure in a sentence about a player must be that player's or the match's, and the players in the computed answer must be named. A reply that fails is replaced by the computed answer or the fixed refusal. The check covers figures and names, not opinions, and it reads number words in English only, so the prompt asks for digits. This endpoint needs a login, because each question sends the whole scorecard to the provider.

## Chat moderation

1. A Redis sliding window allows 5 messages in 10 seconds per fan, across all instances.
2. Markup and control characters are removed.
3. Local rules block clear abuse, including common spelling tricks.
4. The AI classifier judges the rest. If it cannot answer, chat stays open but messages the rules found suspicious are blocked too.
5. Blocked messages return 422 and are neither stored nor broadcast.

## When things fail

| Failure | Effect |
| --- | --- |
| Realtime instance dies | Fans reconnect elsewhere and receive what they missed |
| Simulator leader dies | A standby continues after a pause of about 5 seconds |
| Redis dies while running | Balls arrive by database polling, about 2 seconds late; rate limits become per instance; commentary is repaired later |
| Redis is down at startup | API and replay work, but no simulator can become leader until Redis returns |
| MongoDB dies | No new balls; `/api/ready` returns 503; connected fans keep their last score |
| AI provider dies | Calls stop for 30 seconds after four failures; templates and local rules take over |
| Worker dies | Scores are unaffected; commentary catches up when it returns |

## Scaling to 100,000 concurrent fans

The load test covers 50 fans. **It says nothing about 100,000**, and the figures below are estimates to be tested, not measurements.

**The first bottleneck is fan-out in the realtime hubs.** A ball every 2.5 seconds is one database write, but 40,000 socket writes per second. Commentary doubles that. Chat is worse, because a single message becomes 100,000 writes.

| Step | Change |
| --- | --- |
| 1 | Run many `ws` instances. At a planning figure of 5,000 to 10,000 sockets each, that is 10 to 20 instances plus headroom. Raise file descriptor limits and balance by least connections |
| 2 | Batch chat into one frame every 250 to 500 ms, sample it at peak, and split fans into rooms |
| 3 | Send commentary with the following ball, or let clients fetch it |
| 4 | Serve match snapshots from a CDN with a one second lifetime, so a rush of visitors reaches MongoDB as one request |
| 5 | Keep the latest few hundred balls in a Redis Stream or in hub memory, so mass reconnects do not all read MongoDB. Clients already spread reconnects with jitter |
| 6 | Maintain the leaderboard in a Redis sorted set updated on settlement, and settle predictions in partitioned batches |
| 7 | With many simultaneous matches, move to sharded Pub/Sub so that a hub receives only the matches it serves |

MongoDB write volume stays low throughout. Reads are the concern, and steps 4 to 6 remove them. Useful alerts are already available from `/metrics`: open connections, frames sent, gaps recovered, sequence conflicts, AI outcomes, HTTP latency and event loop lag.
