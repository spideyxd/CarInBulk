/** POST /api/auth/logout — clear the session cookie. */
import { clearSessionCookie } from "@/server/auth/session";
import { apiHandler, ok } from "@/server/http/api-handler";

export const POST = apiHandler("POST /api/auth/logout", async () => {
  await clearSessionCookie();
  return ok({ ok: true });
});
