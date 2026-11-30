# CarInBulk

[![CI](https://github.com/spideyxd/CarInBulk/actions/workflows/ci.yml/badge.svg)](https://github.com/spideyxd/CarInBulk/actions/workflows/ci.yml)

**Find people buying the same car near you — team up and negotiate a better group deal at the dealer.**

Users pick **Brand → Model → City (→ Area)**, see anonymised buyers looking for the same car, and send a
**connect request**. When the other person accepts, both see each other's phone number and a WhatsApp link.
Contacting is **free at launch**; a feature flag is ready for a paid unlock later.

---

## Tech stack

| Layer | Choice |
|---|---|
| Framework | Next.js 16 (App Router, Cache Components / Partial Prerendering, `proxy.ts`) + React 19 + TypeScript |
| Styling | Tailwind CSS v4 |
| Database | PostgreSQL 16 + Drizzle ORM (SQL migrations in `/drizzle`) |
| Validation | zod (shared by client forms and API) |
| Auth | Phone OTP (hashed, rate-limited) + signed JWT session cookie (`jose`) |
| Logging | pino structured JSON logs with `requestId`, `userId`, `traceId` on every line |
| Tracing | OpenTelemetry (`@vercel/otel`) + custom spans (`withSpan`) |
| Tests | Vitest (unit) |

## Quick start (local)

Prerequisites: **Node.js 20+**, **Docker Desktop**.

```bash
npm install
cp .env.example .env.local        # then set AUTH_SECRET (see below)
npm run db:up                     # starts Postgres on localhost:5433
npm run db:migrate                # creates tables
npm run db:seed                   # optional: demo buyers (Hyundai Creta in Bengaluru etc.)
npm run dev                       # http://localhost:3000
```

Generate a secret: `node -e "console.log(require('crypto').randomBytes(48).toString('base64'))"`

**Logging in locally:** with `SMS_PROVIDER=console`, the OTP is printed in the server log, and with
`OTP_DEV_ECHO=true` it is also shown on the login screen (never in production).
Seeded demo users use phones `9000000001` … `9000000006`.

> Windows PowerShell: if `npm` is blocked by execution policy, use `npm.cmd` instead.

## Scripts

| Command | Purpose |
|---|---|
| `npm run dev` / `dev:pretty` | Dev server (raw JSON logs / pretty-printed logs) |
| `npm run build` / `start` | Production build / serve |
| `npm run typecheck` · `lint` · `test` | Quality gates |
| `npm run db:up` | Start local Postgres (Docker) |
| `npm run db:generate` | Create a migration after editing `src/server/db/schema.ts` |
| `npm run db:migrate` | Apply migrations |
| `npm run db:studio` | Browse the DB in Drizzle Studio |
| `npm run db:seed` | Insert demo data (dev only) |

## Project structure

```
src/
├─ app/                     # Routes (pages + API route handlers)
│  ├─ api/                  # REST API — thin: validate → call service → respond
│  ├─ cars/[brand]/[model]/[city]/  # Programmatic SEO pages (prerendered)
│  ├─ search/ login/ list-me/ dashboard/
│  ├─ sitemap.ts robots.ts manifest.ts opengraph-image.tsx
│  └─ error.tsx global-error.tsx not-found.tsx
├─ components/              # UI (server + client components)
├─ lib/                     # Shared, framework-free code (safe on client & server)
│  ├─ catalog/              # Brands, models, cities, option enums
│  ├─ validation/           # zod schemas
│  ├─ api-client.ts         # Typed fetch wrapper for the browser
│  └─ format.ts site.ts
├─ server/                  # Server-only code (guarded by `server-only`)
│  ├─ services/             # Business logic (auth, listings, connect, notifications)
│  ├─ db/                   # Drizzle schema + pooled client
│  ├─ auth/                 # OTP + session
│  ├─ http/                 # apiHandler wrapper, rate limiting
│  ├─ observability/        # logger, request context, tracing
│  ├─ sms/                  # SMS provider abstraction (console / Twilio)
│  └─ env.ts errors.ts features.ts
├─ proxy.ts                 # Request IDs, auth redirect, hard 404s
├─ instrumentation.ts       # OpenTelemetry + server error capture
└─ instrumentation-client.ts# Browser error capture
```

## Documentation

- [docs/ARCHITECTURE.md](docs/ARCHITECTURE.md) — layers, data model, request flow, scaling
- [docs/LOGGING_AND_TRACING.md](docs/LOGGING_AND_TRACING.md) — how to trace any bug end-to-end
- [docs/API.md](docs/API.md) — REST endpoints and error format
- [docs/DEPLOYMENT.md](docs/DEPLOYMENT.md) — going to production
- [docs/LAUNCH_CHECKLIST.md](docs/LAUNCH_CHECKLIST.md) — **things you must change before launch**
- [docs/ROADMAP.md](docs/ROADMAP.md) — paid contacts, WhatsApp alerts, and next features
