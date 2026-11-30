# Deployment

The app is a standard Node.js Next.js server plus PostgreSQL. Two proven setups:

## Option A — Vercel + managed Postgres (fastest)

1. Create a Postgres database on **Neon**, **Supabase** or **Vercel Postgres**. Use the **pooled** connection string.
2. Import the repo in Vercel and set these environment variables (see `.env.example`):
   `DATABASE_URL`, `AUTH_SECRET`, `NEXT_PUBLIC_SITE_URL=https://yourdomain.in`, `SMS_PROVIDER=twilio` (+ Twilio keys),
   `LOG_LEVEL=info`, `PAID_CONTACT_ENABLED=false`, optional `OTEL_EXPORTER_OTLP_ENDPOINT`.
3. Run migrations from your machine or CI against production:
   `DATABASE_URL=<prod url> npm run db:migrate`
4. Set `DATABASE_POOL_MAX` low (e.g. `3`) on serverless, where each function instance has its own pool.
5. **Rate limiting:** on serverless, replace the in-memory store with Redis/Upstash (see ARCHITECTURE.md, "Scaling path").

## Option B — Docker / VM (Railway, Render, Fly.io, AWS, DigitalOcean)

```bash
npm ci
npm run build
npm run db:migrate          # once per release, before starting
npm start                   # listens on $PORT (default 3000)
```

- Put it behind a reverse proxy or load balancer that terminates HTTPS and forwards `x-forwarded-for` and `x-forwarded-host`.
- Point the health check at `GET /api/health`.
- Run 2+ instances for availability. When you run more than one, move rate limiting to Redis.

## CI pipeline

[.github/workflows/ci.yml](../.github/workflows/ci.yml) runs on every push to `main` and on every pull request:

```
npm ci → lint → next typegen → typecheck → unit tests → db:migrate (fresh Postgres) → build
```

It uses dummy CI-only environment values. Never put real secrets in the workflow file. When you add automatic
deploys, store real secrets in **GitHub → Settings → Secrets and variables → Actions** or in your hosting provider.
To block merges when CI fails: **Settings → Branches → Add rule for `main` → Require status checks → "Lint, typecheck, test, build"**.

## Database migrations

- Edit `src/server/db/schema.ts`, run `npm run db:generate`, review the SQL in `/drizzle` and commit it.
- Migrations are applied with `npm run db:migrate`. Never edit an already-applied migration file.

## Post-deploy checks

- `GET /api/health` returns 200.
- `https://yourdomain.in/sitemap.xml` and `/robots.txt` use the production domain.
- Log in with a real phone and confirm the SMS arrives.
- Submit the sitemap in **Google Search Console** and **Bing Webmaster Tools**.
