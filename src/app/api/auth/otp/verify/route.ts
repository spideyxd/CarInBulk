/** POST /api/auth/otp/verify — verify OTP, create session cookie. */
import { setSessionCookie } from "@/server/auth/session";
import { enforceRateLimit } from "@/server/http/rate-limit";
import { apiHandler, clientIp, ok, parseJson } from "@/server/http/api-handler";
import { setContextUser } from "@/server/observability/context";
import { verifyOtp } from "@/server/services/auth.service";
import { otpVerifySchema } from "@/lib/validation/schemas";

export const POST = apiHandler("POST /api/auth/otp/verify", async ({ req }) => {
  await enforceRateLimit(`otp-verify:ip:${clientIp(req)}`, 30, 15 * 60 * 1000);
  const { phone, code } = await parseJson(req, otpVerifySchema);
  const { userId, isNewUser } = await verifyOtp(phone, code);
  setContextUser(userId);
  await setSessionCookie(userId);
  return ok({ ok: true, isNewUser });
});
