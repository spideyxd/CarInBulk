/** GET /api/auth/me — current user (or null). Phone is the user's own, so it is safe to return. */
import { getCurrentUser } from "@/server/auth/session";
import { apiHandler, ok } from "@/server/http/api-handler";

export const GET = apiHandler("GET /api/auth/me", async () => {
  const user = await getCurrentUser();
  return ok({ user }, { headers: { "Cache-Control": "no-store" } });
});
