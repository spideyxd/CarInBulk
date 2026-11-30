/**
 * Next.js instrumentation (runs once per server instance at startup).
 *
 * 1. Registers OpenTelemetry via @vercel/otel. Spans from Next.js itself
 *    (routing, rendering, fetch) and our `withSpan` helper are exported when
 *    OTEL_EXPORTER_OTLP_ENDPOINT is set; otherwise trace IDs still flow into logs.
 * 2. `onRequestError` captures every uncaught server error (render, route,
 *    action, proxy) into structured logs together with the request id.
 */
import type { Instrumentation } from "next";
import { registerOTel } from "@vercel/otel";

export function register() {
  registerOTel({ serviceName: process.env.OTEL_SERVICE_NAME ?? "carinbulk-web" });
}

export const onRequestError: Instrumentation.onRequestError = async (err, request, context) => {
  if (process.env.NEXT_RUNTIME !== "nodejs") return;
  const { getLogger } = await import("@/server/observability/logger");
  const requestIdHeader = request.headers["x-request-id"];
  getLogger("next").error(
    {
      err,
      digest: typeof err === "object" && err !== null && "digest" in err ? String(err.digest) : undefined,
      requestId: Array.isArray(requestIdHeader) ? requestIdHeader[0] : requestIdHeader,
      path: request.path,
      method: request.method,
      routePath: context.routePath,
      routeType: context.routeType,
    },
    "unhandled server error",
  );
};
