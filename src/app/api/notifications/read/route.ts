/** POST /api/notifications/read — mark my notifications as read (all, or `ids`). */
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { apiHandler, ok, parseJson } from "@/server/http/api-handler";
import { markNotificationsRead } from "@/server/services/notifications.service";

const bodySchema = z.object({ ids: z.array(z.uuid()).max(100).optional() });

export const POST = apiHandler("POST /api/notifications/read", async ({ req }) => {
  const user = await requireUser();
  const { ids } = await parseJson(req, bodySchema);
  const updated = await markNotificationsRead(user.id, ids);
  return ok({ updated });
});
