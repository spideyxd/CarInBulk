# Architecture

## Goals

1. **Simple product flow**: Brand → Model → City/Area → buyers → connect → contacts revealed.
2. **Privacy by design**: phone numbers are revealed only after mutual consent.
3. **Traceable**: any user-visible error can be followed to a log line and a trace.
4. **Scalable**: stateless web tier, indexed queries, swappable infrastructure adapters.
5. **SEO-first**: hundreds of prerendered, crawlable landing pages.

## Layers

```
Browser ──► proxy.ts ──► app/ (pages & api route handlers)
                              │
                              ▼
                     server/services/*   ← all business rules live here
                              │
                ┌─────────────┼──────────────┐
                ▼             ▼              ▼
          server/db      server/sms     server/http/rate-limit
         (Postgres)   (console/Twilio)  (memory → Redis)
```

| Layer | Rule |
|---|---|
| `app/api/*` | **Thin.** Parse input with zod → call one service → return JSON. Always wrapped in `apiHandler`. |
| `server/services/*` | Business logic, authorisation checks, logging, spans. No HTTP concepts. |
| `server/db` | Schema + pooled client. Services query via Drizzle. |
| `lib/*` | Pure code shared with the browser (catalog, validation, formatting). Never imports `server/*`. |
| `components/*` | UI. Server components may call services; client components call the API via `apiFetch`. |

`server-only` imports make the build fail if server code is ever pulled into a client bundle.

## Data model

```
users (id, phone UNIQUE, name, last_login_at)
  │1
  ├──< listings (brand_slug, model_slug, city_slug, area, pincode, variant, fuel,
  │              transmission, timeline, note, status[active|paused|purchased])
  │                 idx: (brand, model, city, created_at DESC) WHERE status='active'
  │                 unique: one ACTIVE listing per user per car per city
  ├──< connect_requests (from_user → to_user, to_listing, message,
  │                      status[pending|accepted|declined|cancelled])
  │                 unique: (from_user, to_listing)
  ├──< notifications (type, title, body, link, payload, read_at)
otp_codes (phone, code_hash, expires_at, attempts, consumed_at)
```

Brand/model/city are **slugs from a static catalog** (`src/lib/catalog`). Keeping them static means:
no joins for display, instant client-side dropdowns, and every SEO page can be prerendered.
Slugs are persisted, so never rename one. Add a new slug and migrate the data instead.

## Key flows

### Login (phone OTP)
1. `POST /api/auth/otp/request` checks the per-IP limit, the per-phone hourly limit (5) and the resend cooldown (30s), stores an HMAC hash of the code, and sends an SMS.
2. `POST /api/auth/otp/verify` checks expiry (5 min) and attempts (5), compares in constant time, consumes the code atomically, upserts the user and sets an HttpOnly JWT cookie.

### Search
`searchListings()` filters active listings by brand + model + city (index-backed) and excludes the viewer's own listings. When an area is given, listings in that area rank first. Results are anonymised ("Rahul S.") and never include phone numbers.

### Connect & reveal
`sendConnectRequest` (idempotent, max 30/day) → recipient gets a notification →
`respondToConnectRequest` (conditional `UPDATE … WHERE status='pending'` makes concurrent responses safe) →
`listConnections` is the **only** function that selects another user's phone, and only for `accepted` rows.

## Rendering (Next.js 16 Cache Components)

- Static content (hero, catalog pages, copy) is **prerendered** into an HTML shell.
- Request-specific data (session, DB queries, `searchParams`) streams inside `<Suspense>`. Those components call `await connection()` to mark themselves as request-time.
- `/cars/[brand]/[model]/[city]` builds ~570 static pages via `generateStaticParams`. `proxy.ts` returns hard 404s for unknown slugs. `dynamicParams` isn't available with Cache Components, so the check has to happen there.

## Security

- HttpOnly, SameSite=Lax, Secure session cookie. Mutating API calls must come from the same origin (`apiHandler`).
- zod validation on every input. Parameterised SQL through Drizzle. LIKE wildcards escaped.
- Rate limits on OTP, search, listing creation, connects and client logs.
- Security headers (HSTS, X-Frame-Options, nosniff, Referrer-Policy, Permissions-Policy) in `next.config.ts`.
- Open-redirect protection on `?next=` after login.
- Logs redact phone, OTP, cookie and authorization fields.

## Scaling path

| Concern | Today | When you outgrow it |
|---|---|---|
| Web tier | Stateless Next.js, scale horizontally | Add instances behind a load balancer |
| Rate limiting | In-memory (per instance) | Implement `RateLimitStore` with Redis/Upstash, no call-site changes |
| DB connections | `pg` pool per instance (`DATABASE_POOL_MAX`) | PgBouncer / Neon / Supabase pooler |
| Reads | Indexed partial index on active listings | Read replica; `use cache` + `cacheTag` for counts |
| Notifications | DB rows (outbox) | Background worker delivering SMS/WhatsApp from the outbox |
| Search | SQL filters | Postgres trigram index on `area`, or PostGIS for radius search |
