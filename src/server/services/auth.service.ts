/**
 * Phone-OTP authentication use-cases.
 *
 * Abuse protections:
 *  - resend cooldown per phone (30s)
 *  - max OTPs per phone per hour (5)
 *  - max verification attempts per code (5)
 *  - per-IP rate limit enforced at the route level
 */
import "server-only";
import { and, desc, eq, gt, isNull, sql } from "drizzle-orm";
import { db, schema, timed } from "@/server/db/client";
import { env, isProduction } from "@/server/env";
import { Errors } from "@/server/errors";
import { maskPhone } from "@/lib/format";
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";
import { sendSms } from "@/server/sms/provider";
import {
  generateOtp,
  hashOtp,
  OTP_MAX_ATTEMPTS,
  OTP_MAX_PER_PHONE_PER_HOUR,
  OTP_RESEND_COOLDOWN_MS,
  OTP_TTL_MS,
  verifyOtpHash,
} from "@/server/auth/otp";

const log = getLogger("auth.service");

export interface RequestOtpResult {
  expiresInSeconds: number;
  /** Only populated in development when OTP_DEV_ECHO=true. */
  devCode?: string;
}

/** Generates, stores (hashed) and sends a login OTP to `phone` (E.164). */
export async function requestOtp(phone: string, requestIp: string): Promise<RequestOtpResult> {
  return withSpan("auth.requestOtp", {}, async () => {
    const now = Date.now();
    const recent = await timed("otp.recent", () =>
      db()
        .select({ createdAt: schema.otpCodes.createdAt })
        .from(schema.otpCodes)
        .where(and(eq(schema.otpCodes.phone, phone), gt(schema.otpCodes.createdAt, new Date(now - 60 * 60 * 1000))))
        .orderBy(desc(schema.otpCodes.createdAt)),
    );

    if (recent.length >= OTP_MAX_PER_PHONE_PER_HOUR) {
      log.warn({ phoneMasked: maskPhone(phone) }, "otp hourly limit reached");
      throw Errors.rateLimited("Too many OTP requests. Please try again in an hour.");
    }
    if (recent[0] && now - recent[0].createdAt.getTime() < OTP_RESEND_COOLDOWN_MS) {
      throw Errors.rateLimited("Please wait 30 seconds before requesting a new OTP.");
    }

    const code = generateOtp();
    await db()
      .insert(schema.otpCodes)
      .values({
        phone,
        codeHash: hashOtp(phone, code, env().AUTH_SECRET),
        expiresAt: new Date(now + OTP_TTL_MS),
        requestIp,
      });

    await sendSms(phone, `${code} is your CarInBulk login code. It expires in 5 minutes. Do not share it.`);
    log.info({ phoneMasked: maskPhone(phone) }, "otp issued");

    const echo = !isProduction() && env().OTP_DEV_ECHO;
    return { expiresInSeconds: OTP_TTL_MS / 1000, ...(echo && { devCode: code }) };
  });
}

/**
 * Verifies an OTP. On success marks it consumed and upserts the user.
 * Returns the user id to create a session for.
 */
export async function verifyOtp(phone: string, code: string): Promise<{ userId: string; isNewUser: boolean }> {
  return withSpan("auth.verifyOtp", {}, async () => {
    const [otp] = await db()
      .select()
      .from(schema.otpCodes)
      .where(
        and(
          eq(schema.otpCodes.phone, phone),
          isNull(schema.otpCodes.consumedAt),
          gt(schema.otpCodes.expiresAt, new Date()),
        ),
      )
      .orderBy(desc(schema.otpCodes.createdAt))
      .limit(1);

    if (!otp) throw Errors.validation("OTP expired. Please request a new one.");
    if (otp.attempts >= OTP_MAX_ATTEMPTS) {
      throw Errors.rateLimited("Too many incorrect attempts. Please request a new OTP.");
    }

    if (!verifyOtpHash(phone, code, otp.codeHash, env().AUTH_SECRET)) {
      await db()
        .update(schema.otpCodes)
        .set({ attempts: sql`${schema.otpCodes.attempts} + 1` })
        .where(eq(schema.otpCodes.id, otp.id));
      log.info({ phoneMasked: maskPhone(phone), attempt: otp.attempts + 1 }, "otp mismatch");
      throw Errors.validation("Incorrect OTP. Please try again.");
    }

    // Atomic consume: guards against the same code being used twice concurrently.
    const consumed = await db()
      .update(schema.otpCodes)
      .set({ consumedAt: new Date() })
      .where(and(eq(schema.otpCodes.id, otp.id), isNull(schema.otpCodes.consumedAt)))
      .returning({ id: schema.otpCodes.id });
    if (consumed.length === 0) throw Errors.validation("OTP already used. Please request a new one.");

    // `xmax = 0` is true only for freshly inserted rows (Postgres upsert idiom).
    const [user] = await db()
      .insert(schema.users)
      .values({ phone, lastLoginAt: new Date() })
      .onConflictDoUpdate({ target: schema.users.phone, set: { lastLoginAt: new Date() } })
      .returning({ id: schema.users.id, inserted: sql<boolean>`(xmax = 0)` });

    const isNewUser = Boolean(user.inserted);
    log.info({ authUserId: user.id, isNewUser }, "user logged in");
    return { userId: user.id, isNewUser };
  });
}
