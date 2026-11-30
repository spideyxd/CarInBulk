/**
 * Structured JSON logger (pino).
 *
 * Every log line automatically includes:
 *  - requestId / userId / route   (from AsyncLocalStorage request context)
 *  - traceId / spanId             (from the active OpenTelemetry span)
 * so any log line can be joined to its request and its distributed trace.
 *
 * Sensitive fields (phone numbers, OTPs, cookies, tokens) are redacted.
 *
 * Usage:
 *   import { logger } from "@/server/observability/logger";
 *   const log = logger.child({ module: "listings" });
 *   log.info({ listingId }, "listing created");
 */
import pino from "pino";
import { trace } from "@opentelemetry/api";
import { getContext } from "./context";

const level = process.env.LOG_LEVEL ?? (process.env.NODE_ENV === "production" ? "info" : "debug");

export const logger = pino({
  level,
  base: {
    service: process.env.OTEL_SERVICE_NAME ?? "carinbulk-web",
    env: process.env.NODE_ENV,
  },
  timestamp: pino.stdTimeFunctions.isoTime,
  formatters: {
    // Emit "level":"info" instead of numeric levels — friendlier for log search.
    level: (label) => ({ level: label }),
  },
  // Injected into every log line at write time.
  mixin() {
    const ctx = getContext();
    const spanContext = trace.getActiveSpan()?.spanContext();
    return {
      ...(ctx && { requestId: ctx.requestId, userId: ctx.userId, route: ctx.route }),
      ...(spanContext && { traceId: spanContext.traceId, spanId: spanContext.spanId }),
    };
  },
  redact: {
    paths: [
      "phone",
      "*.phone",
      "code",
      "*.code",
      "otp",
      "token",
      "*.token",
      "password",
      "req.headers.cookie",
      "req.headers.authorization",
      "headers.cookie",
      "headers.authorization",
    ],
    censor: "[REDACTED]",
  },
  serializers: { err: pino.stdSerializers.err },
});

/** Creates a module-scoped child logger, e.g. `getLogger("auth")`. */
export function getLogger(module: string) {
  return logger.child({ module });
}
