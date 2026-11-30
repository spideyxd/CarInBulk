/**
 * One-time-password primitives (pure, unit-tested).
 * Codes are stored as HMAC-SHA256(secret, phone:code) so a database leak does
 * not reveal valid codes, and comparisons are constant-time.
 */
import { createHmac, randomInt, timingSafeEqual } from "node:crypto";

export const OTP_LENGTH = 6;
export const OTP_TTL_MS = 5 * 60 * 1000;
export const OTP_MAX_ATTEMPTS = 5;
export const OTP_RESEND_COOLDOWN_MS = 30 * 1000;
export const OTP_MAX_PER_PHONE_PER_HOUR = 5;

/** Generates a cryptographically random 6-digit code (leading zeros allowed). */
export function generateOtp(): string {
  return randomInt(0, 10 ** OTP_LENGTH).toString().padStart(OTP_LENGTH, "0");
}

/** Deterministic keyed hash of a code bound to the phone number. */
export function hashOtp(phone: string, code: string, secret: string): string {
  return createHmac("sha256", secret).update(`${phone}:${code}`).digest("hex");
}

/** Constant-time comparison of a submitted code against a stored hash. */
export function verifyOtpHash(phone: string, code: string, storedHash: string, secret: string): boolean {
  const candidate = Buffer.from(hashOtp(phone, code, secret), "hex");
  const stored = Buffer.from(storedHash, "hex");
  return candidate.length === stored.length && timingSafeEqual(candidate, stored);
}
