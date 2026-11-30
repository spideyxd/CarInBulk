/** PATCH /api/connect/:id — accept | decline (recipient) or cancel (sender). */
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { apiHandler, ok, parseJson } from "@/server/http/api-handler";
import { respondToConnectRequest } from "@/server/services/connect.service";
import { respondConnectSchema } from "@/lib/validation/schemas";

export const PATCH = apiHandler<{ id: string }>("PATCH /api/connect/[id]", async ({ req, params }) => {
  const user = await requireUser();
  const id = z.uuid().parse(params.id);
  const { action } = await parseJson(req, respondConnectSchema);
  const request = await respondToConnectRequest(user.id, id, action);
  return ok({ request: { id: request.id, status: request.status } });
});
