<p align="center"><img src="frontend/public/icons/icon-192.png" width="96" alt="Krikbuzz Live logo"></p>
<h1 align="center">Krikbuzz Live</h1>
<p align="center"><strong>Every Ball. Every Moment. Every Fan.</strong></p>

A real-time T20 match centre. A simulated match runs around the clock, and every connected fan receives every ball, in order, even after losing their connection. Fans predict overs, climb a leaderboard, chat, and ask questions that are answered from the recorded balls.

![Krikbuzz Live home page](docs/screenshots/home.png)

## Quick start

You need Docker.

```bash
docker compose up --build
```

Open **http://localhost:8080**. The match is already being played.

To get an admin account as well, set its details first:

```bash
ADMIN_EMAIL=admin@example.com ADMIN_PASSWORD=choose-a-password docker compose up --build
```

## Features

- **Live match.** Match `demo` plays a ball every 2.5 seconds, forever: wides, no-balls, free hits, byes, run-outs, chases and results, scored by one engine shared by server and browser.
- **Reliable delivery.** Reconnecting fans receive exactly what they missed, with no gaps, repeats or reordering, on any server instance.
- **Predictions and leaderboard.** Call the next over as 0-5, 6-10 or 11+. Exact earns 10 points, close earns 3.
- **Fan chat.** Live rooms with distributed rate limiting and two-stage moderation.
- **Krik AI.** Logged-in fans ask about the match in their own words. With an AI key it is a conversation based on the live scorecard, and every figure is checked before it is shown; without one, answers are computed from stored deliveries.
- **Ball commentary.** Written in the background, so it never delays a score.
- **Also included.** Innings highlights, run charts, results archive, wicket notifications, offline scorecard, installable app, keyboard and screen reader support.

| Match centre | Fan zone | On a phone |
| --- | --- | --- |
| ![Match overview with charts](docs/screenshots/overview.png) | ![Fan chat and Krik AI](docs/screenshots/fan-zone.png) | ![Mobile layout](docs/screenshots/mobile.png) |

## Technology

| Area | Tools |
| --- | --- |
| Frontend | React 19, TypeScript, Vite, Tailwind CSS, Framer Motion, React Router, TanStack Query, Zustand, Recharts |
| Backend | Node.js, Express 5, `ws`, Mongoose, BullMQ, Zod, JWT, bcrypt |
| Data | MongoDB, Redis (Pub/Sub, queue, rate limits, leader lock) |
| AI | Claude, Gemini, Groq or OpenRouter, all optional |
| Quality | Vitest, Supertest, Playwright, k6, ESLint, GitHub Actions |

## How it works

```mermaid
flowchart LR
  sim[Simulator] -->|unique seq| mongo[(MongoDB)]
  sim --> redis{{Redis Pub/Sub}}
  redis --> hubs[WebSocket hubs]
  mongo -->|replay| hubs
  hubs --> fans([Fans])
  sim -.->|queue| worker[AI commentary worker]
  worker --> redis
```

Each ball gets a gap-free sequence number, enforced by a unique index. When a fan connects, the hub starts buffering live balls, replays history from MongoDB, then drains the buffer. [ARCHITECTURE.md](ARCHITECTURE.md) covers the algorithm, failure handling and the path to 100,000 fans.

```
frontend/         React app, Nginx configuration, browser tests
backend/          API, WebSocket hub, simulator, workers and their tests
shared/           Types, validation schemas and the scoring engine
scripts/          Seed, health check, load test
infrastructure/   Redis configuration, databases for local development
docs/             API, deployment, security and load testing
```

## Local development

You need Node.js 22 or newer, and Docker for the databases.

```bash
npm install
npm run infra:up    # MongoDB on port 27018, Redis on 6380
npm run dev         # site on http://localhost:5173, API on port 4000
```

To change settings, copy `.env.example` to `.env`. Run one side alone with `npm run dev -w backend` or `npm run dev -w frontend`.

### Admin

Set `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `.env`, then restart or run `npm run seed`. Admins see a **Match control** panel for bowling a six or a wicket on demand. There is no way to become an admin through the API.

### AI

The app is complete without an AI key: commentary uses templates, questions get computed answers, and chat uses local moderation rules. To enable a provider:

```bash
AI_PROVIDER=claude      # or gemini, groq, openrouter
AI_API_KEY=your-key
```

Krik AI then holds a real conversation: it reads the live scorecard with every question. An answer with a figure that is not on the scorecard is replaced by the computed answer or a refusal.

Claude keys come from [platform.claude.com](https://platform.claude.com) and are billed there, separately from a Claude Pro plan. `AI_MODEL` chooses Krik AI's model; commentary, summaries and moderation always use Claude Haiku, the cheapest.

Commentary runs on every ball, about 34,000 requests a day, which is far beyond most free tiers. `AI_SCOPE=questions` keeps AI to what fans ask.

Set `AI_MAX_REQUESTS_PER_MINUTE` below your quota. Balls over the budget use templates.

### Wicket notifications

Run `npx web-push generate-vapid-keys`, set the three `VAPID_` variables, and turn alerts on from the profile page. They need HTTPS or `localhost`, and a production build.

## Testing

```bash
npm run typecheck && npm run lint
npm run test:unit           # scoring, replay, AI guards, interface
npm run test:integration    # API and WebSockets; needs npm run infra:up
npm run test:e2e            # browser tests; needs the Docker stack running
npm run test:load           # 50 fans; needs the Docker stack running
```

Browser tests need Chromium once: `npx playwright install chromium`.

The load test connects 50 fans, drops and resumes each one twice, and compares what every fan received with the database. In the latest local run no ball was missing, repeated or out of order. See [the results](docs/LOAD-TESTING.md).

## WebSocket in brief

```
ws://localhost:8080/ws?matchId=demo&since=123
```

```json
{ "type": "ball", "seq": 124, "matchId": "demo", "data": { "runs": 4, "batsman": "Sanjay Murugan" } }
```

To resume, reconnect with the last `seq` you received. [docs/API.md](docs/API.md) describes every endpoint and frame.

## Deployment

[docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) has the steps for Vercel with Render, MongoDB Atlas and Redis, and for self-hosting. A production backend needs these variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `JWT_SECRET` | At least 32 characters: `openssl rand -hex 48` |
| `MONGODB_URI`, `REDIS_URL` | Your database addresses |
| `FRONTEND_URL` | The site's origin |

The hosted frontend also needs `VITE_API_URL`, the backend's origin. Check any deployment with:

```bash
node scripts/health-check.js https://your-backend.example.com
```

## Scaling

One image plays four roles (API, WebSocket, simulator, worker), so each scales separately. Any WebSocket instance can serve any fan, and only one simulator bowls at a time. Try it locally with two of each:

```bash
JWT_SECRET=$(openssl rand -hex 48) FRONTEND_URL=http://localhost:8080 \
  docker compose -f docker-compose.prod.yml up --build
```

A 50-fan test does not prove capacity for 100,000. [ARCHITECTURE.md](ARCHITECTURE.md) explains what would have to change to get there.

## Security

Passwords are hashed with bcrypt, admin rights are checked against the database on each request, and all input is validated. [docs/SECURITY.md](docs/SECURITY.md) lists the controls and the known trade-offs.

## Known limitations

- The match is simulated, and teams and players are fictional. There is no feed from real matches.
- AI providers are tested against local stand-ins, not the live services.
- Wicket notifications are tested up to the push service, not on a physical device.
- If the simulator crashes, play pauses for about 5 seconds before a standby takes over.
- The ball log grows by about 35,000 balls a day and is never trimmed.
- There is no email verification or password reset.

## Possible next steps

- Real match data behind the same delivery pipeline
- Chat batching and rooms for very large crowds
- Hindi and regional language commentary
- Private prediction leagues
