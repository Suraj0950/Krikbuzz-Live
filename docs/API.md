# API

Base path: `/api`. Requests and responses are JSON. Protected endpoints need `Authorization: Bearer <token>`.

## Conventions

Errors always have this shape:

```json
{ "error": { "code": "VALIDATION_ERROR", "message": "Request validation failed", "details": [{ "path": "email", "message": "Enter a valid email address" }] } }
```

| Status | Codes |
| --- | --- |
| 400 | `VALIDATION_ERROR`, `INVALID_JSON`, `INVALID_OVER` |
| 401 | `UNAUTHORIZED` |
| 403 | `FORBIDDEN` |
| 404 | `NOT_FOUND` |
| 409 | `EMAIL_TAKEN`, `ALREADY_PREDICTED`, `PREDICTION_LOCKED`, `SEQUENCE_CONTENTION` |
| 413 | `PAYLOAD_TOO_LARGE` (bodies over 10 KB) |
| 422 | `MESSAGE_BLOCKED` |
| 429 | `RATE_LIMITED`, with a `Retry-After` header |
| 500 | `INTERNAL_ERROR` |

**Numbering.** `over` is zero-based everywhere, so `over: 5` is the sixth over. `innings` never resets: fixture N uses innings `2N-1` and `2N`.

## Endpoints

| Method and path | Access | Purpose |
| --- | --- | --- |
| `GET /health` | Public | Liveness |
| `GET /ready` | Public | Dependency status |
| `POST /auth/signup` | Public | Create a fan account |
| `POST /auth/login` | Public | Get a token |
| `GET /auth/me` | Fan | Current user |
| `GET /matches` | Public | All matches |
| `GET /matches/:id` | Public | Match with its live score |
| `GET /matches/:id/balls?since=` | Public | Every ball after a sequence number |
| `GET /matches/:id/commentary` | Public | Balls with commentary, newest first |
| `GET /matches/:id/history` | Public | Finished fixtures, newest first |
| `GET /matches/:id/fixtures/:fixture` | Public | Archived scorecards and highlights |
| `POST /matches/:id/predictions` | Fan | Predict an over |
| `GET /matches/:id/predictions/me` | Fan | Own predictions and totals |
| `GET /matches/:id/leaderboard` | Public | Ranking, plus own position with a token |
| `GET /matches/:id/chat` | Public | Recent messages |
| `POST /matches/:id/chat` | Fan | Send a message |
| `POST /matches/:id/ask` | Public | Ask the Match |
| `POST /matches/:id/ask/stream` | Fan | Krik AI conversation |
| `POST /matches/:id/simulate` | Admin | Bowl deliveries now |
| `GET /push/key` | Public | VAPID public key, or null when disabled |
| `POST`, `DELETE /push/subscriptions` | Fan | Manage wicket alerts |

### Health

`GET /health` returns `{ "status": "ok" }`.

`GET /ready` returns 200, or 503 without MongoDB. `status` is `degraded` when only Redis is missing.

```json
{ "status": "ok", "dependencies": { "mongodb": "up", "redis": "up" } }
```

### Authentication

`POST /auth/signup` returns 201. Passwords need 8 characters or more, names 2 to 40.

```json
{ "email": "user@example.com", "password": "password123", "name": "Suryaveer" }
```

`POST /auth/login` returns 200. Both respond with:

```json
{
  "token": "eyJhbGciOi...",
  "user": { "id": "66f0c1...", "name": "Suryaveer", "email": "user@example.com", "role": "fan" }
}
```

New accounts are always fans; a `role` in the request is ignored. An account allows 10 login attempts per minute.

### Matches

`GET /matches/demo` (shortened):

```json
{
  "match": {
    "id": "demo",
    "status": "live",
    "state": {
      "lastSeq": 812,
      "fixture": 4,
      "innings": [{
        "innings": 7, "battingTeam": "che", "bowlingTeam": "mum",
        "runs": 124, "wickets": 3, "legalBalls": 71, "target": null, "isComplete": false,
        "striker": "Sanjay Murugan", "nonStriker": "Prakash Iyer", "bowler": "Omkar Jadhav",
        "extras": { "wides": 3, "noBalls": 1, "byes": 0, "legByes": 2, "total": 6 },
        "currentOver": { "over": 11, "runs": 7, "wickets": 0, "bowlerRuns": 7, "deliveries": 6 },
        "batting": [], "bowling": [], "fallOfWickets": [], "overs": []
      }],
      "result": null,
      "recentBalls": []
    }
  }
}
```

`legalBalls` is the exact measure of progress: 71 legal balls is 11.5 overs.

`GET /matches/demo/balls?since=810` returns every later ball, in ascending order. Without `limit` nothing is truncated.

```json
{
  "balls": [{
    "matchId": "demo", "seq": 811, "innings": 7, "fixture": 4, "over": 11, "ball": 4,
    "runs": 4, "batRuns": 4, "extras": 0, "extraType": null,
    "isLegal": true, "isFreeHit": false,
    "isWicket": false, "dismissalType": null, "dismissedPlayer": null, "fielder": null,
    "batsman": "Sanjay Murugan", "nonStriker": "Prakash Iyer", "bowler": "Omkar Jadhav",
    "battingTeam": "che", "bowlingTeam": "mum", "timestamp": "2026-01-10T14:03:22.114Z"
  }]
}
```

`extraType` is `wide`, `noball`, `bye`, `legbye` or null. `dismissalType` is `bowled`, `caught`, `lbw`, `stumped`, `run out`, `hit wicket` or null.

`GET /matches/demo/commentary?before=812&limit=30` returns `{ "items": [{ "ball": {}, "commentary": { "seq": 811, "text": "...", "source": "ai" } }], "nextBefore": 782 }`. `commentary` is null until it has been written. `history` pages the same way, with `before` as a fixture number.

### Predictions

`POST /matches/demo/predictions` returns 201. Buckets are `0-5`, `6-10` and `11+`.

```json
{ "innings": 7, "over": 12, "bucket": "6-10" }
```

```json
{
  "prediction": {
    "id": "66f0c2...", "matchId": "demo", "innings": 7, "over": 12, "bucket": "6-10",
    "status": "open", "points": 0, "overRuns": null, "createdAt": "2026-01-10T14:03:30.000Z"
  }
}
```

Any over that has not started can be predicted once, in the innings that is open. Points are 10 for the exact bucket, 3 for a neighbouring one and 0 otherwise. `status` becomes `scored`, or `void` if the over was never bowled.

`GET /matches/demo/leaderboard`:

```json
{
  "leaderboard": [{ "rank": 1, "userId": "66f0c1...", "username": "Suryaveer", "totalPoints": 43, "correctPredictions": 4, "totalPredictions": 7 }],
  "me": null
}
```

### Chat

`POST /matches/demo/chat` with `{ "text": "What a fantastic six!" }` returns 201. Messages can have 280 characters.

```json
{ "message": { "id": "66f0c3...", "matchId": "demo", "userId": "66f0c1...", "username": "Suryaveer", "role": "fan", "text": "What a fantastic six!", "createdAt": "2026-01-10T14:03:40.000Z" } }
```

A blocked message returns 422:

```json
{ "error": { "code": "MESSAGE_BLOCKED", "message": "Your message was blocked because it breaks the fan chat rules", "details": { "category": "abuse" } } }
```

The sixth accepted message within 10 seconds returns 429.

### Ask the Match

`POST /matches/demo/ask` with `{ "question": "Who is the top scorer?" }`:

```json
{ "answer": "The top scorer in this match is Sanjay Murugan with 74 runs off 43 balls.", "grounded": true, "intent": "top_scorer", "source": "template" }
```

When stored data cannot answer, `grounded` is false and `answer` is `I don't have enough verified match data to answer that yet.`

### Krik AI conversation

`POST /matches/demo/ask/stream` takes a question and up to 3 earlier turns, oldest first, each answer cut to 600 characters:

```json
{ "question": "And who is second?", "history": [{ "question": "Who is the top scorer?", "answer": "Sanjay Murugan with 74." }] }
```

It answers with server-sent events:

```
data: {"type":"thinking"}

data: {"type":"text","text":"Nitin Gowda is next with 45."}

data: {"type":"done","source":"ai","grounded":true,"isAiDown":false}
```

`source` is `ai` for a reply whose figures were checked against the scorecard, and `template` for a computed answer or a refusal. `grounded` is false only for a refusal. `isAiDown` says that a configured provider failed.

### Simulate

`POST /matches/demo/simulate`, with an optional body. `count` is 1 to 60. `outcome` is `random`, `dot`, `single`, `four`, `six`, `wicket`, `wide` or `noball`.

```json
{ "count": 6, "outcome": "random" }
```

Returns `{ "balls": [], "lastSeq": 818 }` with the balls that were bowled.

## WebSocket

`GET /ws?matchId=demo&since=123`, no authentication. The server sends every ball after `since`, then live balls. Without `since` it starts live.

```json
{ "type": "ball", "seq": 124, "matchId": "demo", "data": { "seq": 124, "runs": 4 } }
```

`data` is a complete ball as above. Only `ball` frames have a top-level `seq`.

| Frame | `data` | Meaning |
| --- | --- | --- |
| `welcome` | `lastSeq`, `since`, `reset` | First frame. `reset: true` means `since` was ahead of the log: reload the match |
| `synced` | `lastSeq` | Replay finished, balls are now live |
| `heartbeat` | `lastSeq`, `viewers` | Every 6 seconds |
| `commentary` | `seq`, `text`, `source` | Commentary for an earlier ball |
| `chat` | A chat message | |
| `over_settled` | `innings`, `over`, `runs`, `bucket` | Predictions for that over were scored |
| `innings_summary` | `innings`, `fixture` | Highlights are available |

| Close code | Meaning |
| --- | --- |
| 4400 | Invalid `matchId` or `since` |
| 4404 | Unknown match |
| 4408 | The client read too slowly; reconnect with `since` |
| 4429 | Too many connections from one address |
| 1011, 1012 | Server error or restart; reconnect with `since` |

To resume, reconnect with the last `seq` received. Nothing else is needed.
