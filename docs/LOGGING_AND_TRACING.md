# Logging & tracing

Every request can be followed end to end with **one ID**.

## How correlation works

1. **`proxy.ts`** assigns an `x-request-id` to every request. It reuses the ID from an upstream load balancer if one is present.
2. **`apiHandler`** binds that ID, the route and, after authentication, the `userId` to an `AsyncLocalStorage` context.
3. **`logger.ts`** (pino) injects `requestId`, `userId`, `route`, `traceId` and `spanId` into **every** log line automatically. Services never pass IDs around by hand.
4. The ID is returned in the `x-request-id` **response header** and inside every **error body**:
   ```json
   { "error": { "code": "CONFLICT", "message": "…", "requestId": "6447615f-…" } }
   ```
5. For 5xx errors, the UI shows `Ref: 6447615f` so users can quote it to support.

## Example log line

```json
{"level":"info","time":"2026-11-30T20:07:32.021Z","service":"carinbulk-web","env":"production",
 "module":"listings.service","requestId":"a9e3e0b9-…","userId":"576b0864-…","route":"POST /api/listings",
 "traceId":"c72aadb7491272bdcf84267b87dbc3fa","spanId":"b8f8e2a5333812a5",
 "listingId":"7278e8b7-…","brand":"hyundai","model":"creta","city":"bengaluru","msg":"listing created"}
```

## What gets logged

| Source | Level | Content |
|---|---|---|
| Every API request | `info` | `METHOD route status` + `durationMs` |
| Expected rejections (validation, auth, rate limit) | `info` | `errorCode` + `reason` ("request rejected") |
| Unexpected exceptions in API routes | `error` | full stack (`err`) |
| Uncaught render/action/proxy errors | `error` | `instrumentation.ts` → `onRequestError` with `digest` + `requestId` |
| Browser errors / unhandled rejections | `error` | `instrumentation-client.ts` + `error.tsx` → `POST /api/client-log` |
| Slow DB operations (> 300 ms) | `warn` | `label`, `durationMs` |
| Business events | `info` | user logged in, listing created, connect request sent/updated |
| SQL statements | `trace` | only when `LOG_LEVEL=trace` |

**Redacted automatically:** `phone`, `code`, `otp`, `token`, `password`, cookies and authorization headers.
Use `maskPhone()` when you need to log a phone hint.

## Debugging a bug report

1. Get the **Ref / requestId**, or the error **digest** shown on the error page.
2. Search your log store: `requestId:"6447615f*"` (or `digest:"…"`).
3. You get every line from that request across modules: auth, service, DB warnings and the final status.
4. Take the `traceId` from any of those lines and open it in your tracing UI to see the span waterfall (`listings.search`, `connect.send`, `sms.send`, …).

## Tracing (OpenTelemetry)

- `instrumentation.ts` calls `registerOTel()`. Next.js emits spans for routing, rendering and fetch.
- `withSpan(name, attrs, fn)` (in `server/observability/tracing.ts`) wraps services and external calls, records exceptions and sets the span status.
- **To export traces**, set:
  ```
  OTEL_EXPORTER_OTLP_ENDPOINT=https://your-collector:4318
  OTEL_SERVICE_NAME=carinbulk-web
  ```
  These work with Grafana Tempo, Honeycomb, Jaeger, Datadog, New Relic and other OTLP backends. Without the endpoint, trace IDs are still generated and logged.

## Local development

- `npm run dev:pretty` pretty-prints the JSON logs with pino-pretty.
- `LOG_LEVEL=trace` adds every SQL query.

## Shipping logs in production

Logs go to **stdout as JSON**, the standard for containers. Point your platform's log drain at any of these:
Grafana Loki, Datadog, Better Stack, Axiom, CloudWatch or GCP Logging. No code changes are needed.

## Adding logs to new code

```ts
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";

const log = getLogger("payments.service");

export async function unlockContact(userId: string, listingId: string) {
  return withSpan("payments.unlock", { listingId }, async () => {
    log.info({ listingId }, "unlock started");      // requestId/userId/traceId added automatically
    // ...
  });
}
```

Throw `Errors.*` (from `server/errors.ts`) for expected failures. They are mapped to the right HTTP status and
logged at `info`. Anything else is treated as a bug and logged at `error` with its stack.
