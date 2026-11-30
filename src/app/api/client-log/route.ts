/**
 * POST /api/client-log — receives browser-side errors so frontend bugs land in
 * the same structured server logs (with requestId) as backend errors.
 */
import { enforceRateLimit } from "@/server/http/rate-limit";
import { apiHandler, clientIp, ok, parseJson } from "@/server/http/api-handler";
import { getLogger } from "@/server/observability/logger";
import { clientLogSchema } from "@/lib/validation/schemas";

const log = getLogger("client");

export const POST = apiHandler("POST /api/client-log", async ({ req }) => {
  await enforceRateLimit(`client-log:ip:${clientIp(req)}`, 30, 60 * 1000);
  const report = await parseJson(req, clientLogSchema);
  const payload = { clientUrl: report.url, digest: report.digest, stack: report.stack, userAgent: req.headers.get("user-agent") };
  if (report.level === "error") log.error(payload, `[client] ${report.message}`);
  else log.warn(payload, `[client] ${report.message}`);
  return ok({ ok: true });
});
