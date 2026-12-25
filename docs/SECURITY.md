# Security

## Controls

| Area | Control |
| --- | --- |
| Passwords | bcrypt with cost 10. Inputs over bcrypt's 72 bytes are rejected, not truncated |
| Sessions | HS256 JWT, 24 hours by default, with algorithm and issuer checked |
| Roles | Signup always creates a fan. Admin routes read the role from the database, so removing it takes effect at once |
| Login | 10 attempts a minute per account, plus a limit per address. Unknown emails take as long as wrong passwords and get the same answer |
| Input | Every body and query is validated with Zod. Bodies are limited to 10 KB, inbound WebSocket frames to 1 KB |
| Chat | Markup and control characters are removed on the server, and React escapes on display |
| AI | Questions and messages are passed as data. Answers with unverified numbers or names are discarded. User names, emails and ids are never sent to a provider |
| Push | Subscriptions must point to a known browser push service, so they cannot be used to reach internal hosts |
| Browser | Helmet on the API; content security policy, `nosniff` and frame denial from Nginx; CORS limited to `FRONTEND_URL` |
| Errors | Unexpected errors return a generic message. Tokens and passwords are redacted from logs |
| Containers | Backend and Nginx run as non-root. Compose does not publish database ports |
| Metrics | `/metrics` does not exist in production unless `METRICS_TOKEN` is set |

## Admin account

There is no way to become an admin over HTTP. Set `ADMIN_EMAIL` and `ADMIN_PASSWORD`, then start the backend or run `npm run seed`. If someone has already registered that email, the account's password is replaced so that they lose access.

## Secrets

`.env` is ignored by Git. In production the backend will not start without a `JWT_SECRET` of at least 32 characters. Changing it logs everyone out.

## Known trade-offs

- **The token is kept in `localStorage`**, where injected script could read it. The content security policy and escaping reduce that risk. On Vercel, add an equivalent policy that allows your API origin. HTTP-only cookies would be stronger but require the site and API to share a parent domain.
- **Tokens cannot be revoked one by one** before they expire, except that admin rights are checked live.
- **Emails are not verified**, and there is no password reset.
- **`TRUST_PROXY_HOPS` must match your hosting.** Too high and clients can fake their address; too low and all fans share one address for rate limiting.
- **Local moderation rules are a safety net, not a complete filter.** Configure an AI provider for public use.
