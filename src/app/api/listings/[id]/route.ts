/** PATCH /api/listings/:id — change my listing status (active | paused | purchased). */
import { z } from "zod";
import { requireUser } from "@/server/auth/session";
import { apiHandler, ok, parseJson } from "@/server/http/api-handler";
import { updateListingStatus } from "@/server/services/listings.service";
import { updateListingSchema } from "@/lib/validation/schemas";

export const PATCH = apiHandler<{ id: string }>("PATCH /api/listings/[id]", async ({ req, params }) => {
  const user = await requireUser();
  const id = z.uuid().parse(params.id);
  const { status } = await parseJson(req, updateListingSchema);
  const listing = await updateListingStatus(user.id, id, status);
  return ok({ listing });
});
