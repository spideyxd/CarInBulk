/** POST /api/connect — send a connect request to a listing owner (auth). */
import { requireUser } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { apiHandler, ok, parseJson } from "@/server/http/api-handler";
import { sendConnectRequest } from "@/server/services/connect.service";
import { createConnectSchema } from "@/lib/validation/schemas";

export const POST = apiHandler("POST /api/connect", async ({ req }) => {
  const user = await requireUser();
  await enforceRateLimit(`connect:user:${user.id}`, 10, 60 * 1000);
  const { listingId, message } = await parseJson(req, createConnectSchema);
  const request = await sendConnectRequest(user.id, listingId, message);
  return ok({ request: { id: request.id, status: request.status } }, { status: 201 });
});
