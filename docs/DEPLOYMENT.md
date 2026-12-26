# Deployment

The backend holds WebSocket connections open and bowls continuously, so it needs a host that runs containers without putting them to sleep. Serverless functions will not work.

| Part | Suggested | Included configuration |
| --- | --- | --- |
| Frontend | Vercel | [`vercel.json`](../vercel.json), [`frontend/vercel.json`](../frontend/vercel.json) |
| Backend | Render (or Railway, Fly.io) | [`render.yaml`](../render.yaml), [`backend/Dockerfile`](../backend/Dockerfile) |
| MongoDB | Atlas | |
| Redis | Render Key Value | [`render.yaml`](../render.yaml) |

**This project has not been deployed to these platforms.** The Docker setups below have been run and tested locally; the hosted steps follow each platform's documented configuration.

## Hosted

1. **MongoDB Atlas.** Create a cluster near the backend, which `render.yaml` places in Singapore, and a user with read and write access to one database. Copy the connection string and add the database name: `mongodb+srv://USER:PASSWORD@HOST/krikbuzz`. Under Network Access, allow the outbound addresses that Render lists for the service.
2. **Redis.** The Render blueprint creates it. To use another provider, set `REDIS_URL` to its TCP address with eviction turned off. Avoid plans billed per command: one backend sends about 30 commands a second, or 2.7 million a day.
3. **Backend.** In Render, choose New > Blueprint and select the repository. The blueprint uses the free plan, which sleeps after 15 minutes without traffic: the match pauses, and the next visitor waits about a minute. Set `plan: 0.5c-512mb` to keep it running. Fill in the values it asks for, with `none` for `AI_PROVIDER` if you have no key. Set `FRONTEND_URL` in `render.yaml` to your Vercel address, without a trailing slash; until it matches, browsers block every request from the site.
4. **Frontend.** Import the repository in Vercel. The root directory may be the repository root or `frontend`; each has its own `vercel.json`, so change both together. Set `VITE_API_URL` to the backend's origin, for example `https://krikbuzz-backend.onrender.com`. It is compiled into the site, so redeploy after changing it. The WebSocket address is derived from it (`https` becomes `wss`).
5. **Verify.** This checks the API, dependencies, replay and a live ball:

   ```bash
   node scripts/health-check.js https://krikbuzz-backend.onrender.com
   ```

   Then open the site and check that the header says "Live".

On other hosts, build `backend/Dockerfile` from the repository root and use `/api/ready` as the health check.

## Self-hosted with Docker

[`docker-compose.prod.yml`](../docker-compose.prod.yml) runs two API, two realtime and two simulator instances and one worker behind Nginx.

```bash
cp .env.example .env   # set JWT_SECRET, FRONTEND_URL, and the admin account
docker compose -f docker-compose.prod.yml up -d --build --wait
node scripts/health-check.js http://localhost:8080
```

The bundled databases are used unless `MONGODB_URI` and `REDIS_URL` are set.

Put a TLS proxy in front of port 8080 and set `TRUST_PROXY_HOPS=2`. Scale a role with `--scale realtime=4`.

## Production environment

| Variable | Required | Notes |
| --- | --- | --- |
| `NODE_ENV` | Yes | `production` |
| `JWT_SECRET` | Yes | `openssl rand -hex 48`; the same on every instance |
| `MONGODB_URI`, `REDIS_URL` | Yes | |
| `FRONTEND_URL` | Yes | Allowed browser origins, comma separated |
| `SERVICES` | No | Defaults to all four roles |
| `TRUST_PROXY_HOPS` | Check | Number of proxies that append to `X-Forwarded-For` |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | No | Creates the admin account |
| `AI_PROVIDER`, `AI_API_KEY`, `AI_MODEL` | No | Without them, built-in fallbacks are used |
| `AI_SCOPE` | No | `all` by default. `questions` leaves out commentary, summaries and moderation, which costs far less |
| `AI_MAX_REQUESTS_PER_MINUTE` | No | Keep below your provider's quota. The match alone bowls 24 balls a minute and may use 80% of this, so 30 is the least that covers every ball |
| `VAPID_*` | No | Wicket notifications |
| `METRICS_TOKEN` | No | Enables `/metrics` |

[`.env.example`](../.env.example) lists every variable.

## Operations

- **Releases.** On `SIGTERM` the backend stops bowling, hands over the simulator lease, closes sockets with code 1012 and finishes running jobs. Fans reconnect and receive anything they missed.
- **Logs** are JSON on standard output.
- **Storage.** The match produces about 35,000 balls a day, and nothing is deleted. That is roughly 28 MB a day, so a 512 MB free Atlas cluster fills in about 18 days. Plan for growth, or start again with an empty database.
