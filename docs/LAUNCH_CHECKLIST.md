# Launch checklist — things YOU must change

These items need your accounts, decisions or legal input. Everything else is production-ready.

## Must do before going live

- [ ] **`AUTH_SECRET`**: generate a new random value (48+ bytes) for production. Never reuse the dev one.
- [ ] **`NEXT_PUBLIC_SITE_URL`**: set your real domain. It drives canonical URLs, the sitemap and OpenGraph.
- [ ] **SMS provider**: create a Twilio account (or another provider) and set `SMS_PROVIDER=twilio` and the `TWILIO_*` keys.
  - India requires **DLT registration** (sender ID + OTP template) with TRAI before SMS gets delivered.
    Indian gateways such as **MSG91** or **Gupshup** handle DLT more easily. To add one, implement `SmsProvider` in
    `src/server/sms/provider.ts` (about 30 lines).
- [ ] **Production database** with automated backups (Neon, Supabase or RDS). Run `npm run db:migrate`.
- [ ] **Legal pages**: `src/app/privacy/page.tsx` and `src/app/terms/page.tsx` are templates. Have them reviewed for
      India's **DPDP Act 2023** and add a contact email or grievance officer.
- [ ] **Brand assets**: replace `src/app/icon.svg` with your logo and adjust `src/app/opengraph-image.tsx`.
- [ ] **Catalog**: review the brands, models and cities in `src/lib/catalog/`. Launch with your target city first
      if you want to concentrate early users there.
- [ ] **Log drain**: connect stdout logs to a log service (Better Stack, Axiom, Datadog, Grafana Loki).
- [ ] **Uptime monitor** on `/api/health`.

## Should do soon after launch

- [ ] Rate limiting on Redis/Upstash if you run more than one instance or deploy to serverless.
- [ ] Trace export: set `OTEL_EXPORTER_OTLP_ENDPOINT`.
- [ ] Analytics (PostHog or GA4) to measure the funnel: search, then list, then connect, then accept.
- [ ] Submit the sitemap to Google Search Console.
- [ ] Scheduled cleanup job: `DELETE FROM otp_codes WHERE created_at < now() - interval '1 day'`.
- [ ] Account deletion flow (DPDP "right to erasure"). Deleting a user cascades to all their data.

## Where to change common things

| Want to change… | File |
|---|---|
| Brands, models, cities | `src/lib/catalog/cars.ts`, `cities.ts` |
| Site name, tagline, description | `src/lib/site.ts` |
| Home page copy, FAQ | `src/app/page.tsx` |
| Colours / design primitives | `src/components/ui/primitives.tsx` |
| Rate limits | the `enforceRateLimit(...)` calls in `src/app/api/**/route.ts` |
| OTP rules (expiry, attempts) | `src/server/auth/otp.ts` |
| Daily connect limit | `DAILY_CONNECT_LIMIT` in `src/server/services/connect.service.ts` |
| Turn on paid contacts | `PAID_CONTACT_ENABLED` (see ROADMAP.md first) |
