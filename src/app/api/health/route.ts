/**
 * GET /api/health — liveness/readiness probe for load balancers & uptime checks.
 * Returns 200 when the database is reachable, 503 otherwise.
 */
import { pingDb } from "@/server/db/client";
import { apiHandler, ok } from "@/server/http/api-handler";
import { getLogger } from "@/server/observability/logger";

const log = getLogger("health");

export const GET = apiHandler("GET /api/health", async () => {
  const started = performance.now();
  let database: "up" | "down" = "down";
  try {
    database = (await pingDb()) ? "up" : "down";
  } catch (err) {
    log.error({ err }, "health check: database unreachable");
  }
  const body = { status: database === "up" ? "ok" : "degraded", database, latencyMs: Math.round(performance.now() - started) };
  return ok(body, { status: database === "up" ? 200 : 503, headers: { "Cache-Control": "no-store" } });
});
