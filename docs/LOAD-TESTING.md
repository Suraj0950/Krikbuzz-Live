# Load testing

Fifty fans follow the match at the same time, and each one loses and resumes the connection twice. In the latest runs every fan received every ball exactly once and in order, and 99% of balls arrived within 78 ms of being bowled.

This shows that delivery is correct at 50 fans on one machine. It does not show how many fans the system can hold.

## Run it

Start the app, then run the test in a second terminal:

```bash
docker compose up -d --build --wait
npm run test:load
```

For the multi-instance setup, with `JWT_SECRET` and `FRONTEND_URL` set as in the [README](../README.md#scaling):

```bash
docker compose -f docker-compose.prod.yml up -d --build --wait
docker compose -f docker-compose.prod.yml --profile loadtest run --rm loadtest
```

The run takes about 50 seconds. Close other heavy programs first, and do not run the browser tests alongside it. To try more fans, add `-e FANS=200` after `run --rm`. All fans share one IP address, so above about 100, signups hit the rate limit. Add a higher `AUTH_RATE_LIMIT_PER_MINUTE` to the backend's `environment` in the Compose file first.

The test creates accounts, chat messages and predictions. Do not point it at a deployment whose data you care about.

## What each fan does

1. Signs up. All 50 do so at once.
2. Connects for 16 seconds, drops for 5, resumes for 13, drops for 4, then resumes for 9.
3. Meanwhile makes a prediction, and three times over sends a chat message, asks a question, and loads the leaderboard and commentary.
4. Downloads the stored ball log and compares it with what arrived.

The run fails if any ball is missing, repeated or out of order, any connection or request fails, ball latency reaches 1 second at p99, or API response time reaches 500 ms at p95.

## Results

Measured on 26 December 2026.

| | Single backend | Production layout |
| --- | --- | --- |
| Compose file | `docker-compose.yml` | `docker-compose.prod.yml` |
| Instances | 1 running every role | 2 API, 2 realtime, 2 simulator, 1 worker |
| Fans | 50 | 50 |
| Duration | 49 s | 49 s |
| Connections succeeded | 100% | 100% |
| Reconnections succeeded | 100 of 100 | 100 of 100 |
| Balls received, all fans | 938 | 937 |
| Missing / duplicate / out of order | 0 / 0 / 0 | 0 / 0 / 0 |
| Frames received | 7,905 (161.1 per second) | 7,924 (162.6 per second) |
| API requests | 850 (17.3 per second) | 850 (17.4 per second) |
| API errors | 0% | 0% |
| Ball latency | 18 / 70 / 78 / 79 | 9 / 16 / 21 / 23 |
| Reconnect and replay | 20 / 41 / 54 / 60 | 15 / 29 / 36 / 41 |
| API | 33 / 124 / 172 / 225 | 22 / 57 / 94 / 137 |
| Signup, all at once | 1,127 / 1,883 / 1,992 / 1,994 | 845 / 1,584 / 1,640 / 1,683 |

Times are in milliseconds, as p50 / p95 / p99 / max.

- **Ball latency** runs from the timestamp set when the ball is bowled to its arrival at the fan, so it includes the database write. Both clocks are on the same machine.
- **Reconnect and replay** runs from opening the socket until the fan has caught up.
- **API** excludes signup, which is listed separately because password hashing is slow on purpose.

### Environment

| | |
| --- | --- |
| Machine | Windows 11 PC with 12 logical CPUs |
| Docker | 29.7.2, limited to 7.4 GiB of memory |
| Software | Node 24, MongoDB 7, Redis 8, k6 2.4.0 |
| Settings | One ball every 2.5 seconds, no AI provider, bcrypt cost 10 |

The load generator, databases and app shared this machine. There was no real network between them, so fans on the internet will see higher latency.

## Failure test

With the production layout running and a client connected, the leading simulator was killed with `kill -9`, followed by each realtime instance in turn.

| | Result |
| --- | --- |
| Balls received in 45 seconds | 17, with no gaps or repeats |
| Reconnections | 2 |
| Longest pause between balls | 4.7 seconds |

The pause is the time a standby simulator needs to notice that the leader's lease has expired. This was a manual test and is not part of the automated suite.

## Bottlenecks

1. **Password hashing.** Signup is the slowest request by far. Fifty at once queue for the CPU.
2. **Fan-out.** Every ball, commentary line and chat message is written once per connected fan. At 50 fans this is small, but it grows with the audience, and chat grows fastest because more fans also send more messages.
3. **Replay reads.** Each reconnecting fan reads from MongoDB. A mass reconnect becomes a burst of identical queries.

Only the first is visible in these results. The other two follow from the design.

## What to do next

- Add API instances to absorb signup peaks. Keep the bcrypt cost.
- Batch chat into one frame every 250 to 500 ms.
- Keep the latest few hundred balls in memory or Redis for replay.
- Find the real limit of one realtime instance: run k6 from separate machines against a hosted deployment, and add fans until p99 latency or event loop lag climbs.

[ARCHITECTURE.md](../ARCHITECTURE.md#scaling-to-100000-concurrent-fans) puts these in order for a very large audience.
