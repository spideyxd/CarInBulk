/** POST /api/auth/otp/request — send a login OTP to a phone number. */
import { enforceRateLimit } from "@/server/http/rate-limit";
import { apiHandler, clientIp, ok, parseJson } from "@/server/http/api-handler";
import { requestOtp } from "@/server/services/auth.service";
import { otpRequestSchema } from "@/lib/validation/schemas";

export const POST = apiHandler("POST /api/auth/otp/request", async ({ req }) => {
  const ip = clientIp(req);
  await enforceRateLimit(`otp-request:ip:${ip}`, 10, 15 * 60 * 1000);
  const { phone } = await parseJson(req, otpRequestSchema);
  const result = await requestOtp(phone, ip);
  return ok({ ok: true, ...result });
});
