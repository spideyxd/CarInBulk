/**
 * Session management: a signed JWT (HS256) stored in an HttpOnly cookie.
 *
 * - HttpOnly + SameSite=Lax + Secure (in production) cookie.
 * - Stateless verification (no DB hit) — `getCurrentUser()` then loads the user
 *   so deleted users are rejected.
 * - To support "log out of all devices", add a `sessionVersion` column on users
 *   and embed it in the token (see docs/ROADMAP.md).
 */
import "server-only";
import { cache } from "react";
import { cookies } from "next/headers";
import { eq } from "drizzle-orm";
import { jwtVerify, SignJWT } from "jose";
import { db, schema } from "@/server/db/client";
import { env, isProduction } from "@/server/env";
import { Errors } from "@/server/errors";
import { setContextUser } from "@/server/observability/context";
import { getLogger } from "@/server/observability/logger";

const log = getLogger("auth");

export const SESSION_COOKIE = "cib_session";
const SESSION_TTL_SECONDS = 60 * 60 * 24 * 30; // 30 days

const secretKey = () => new TextEncoder().encode(env().AUTH_SECRET);

/** Creates a signed session token for a user. */
export async function createSessionToken(userId: string): Promise<string> {
  return new SignJWT({})
    .setProtectedHeader({ alg: "HS256" })
    .setSubject(userId)
    .setIssuedAt()
    .setExpirationTime(`${SESSION_TTL_SECONDS}s`)
    .sign(secretKey());
}

/** Verifies a token and returns the user id, or null if invalid/expired. */
export async function verifySessionToken(token: string): Promise<string | null> {
  try {
    const { payload } = await jwtVerify(token, secretKey(), { algorithms: ["HS256"] });
    return typeof payload.sub === "string" ? payload.sub : null;
  } catch (err) {
    log.debug({ reason: (err as Error).name }, "invalid session token");
    return null;
  }
}

/** Sets the session cookie (call from a Route Handler or Server Action). */
export async function setSessionCookie(userId: string): Promise<void> {
  const token = await createSessionToken(userId);
  (await cookies()).set(SESSION_COOKIE, token, {
    httpOnly: true,
    secure: isProduction(),
    sameSite: "lax",
    path: "/",
    maxAge: SESSION_TTL_SECONDS,
  });
}

/** Clears the session cookie. */
export async function clearSessionCookie(): Promise<void> {
  (await cookies()).delete(SESSION_COOKIE);
}

export interface SessionUser {
  id: string;
  name: string | null;
  phone: string;
}

/**
 * Returns the logged-in user or null. Memoised per request with React `cache`
 * so multiple components can call it without extra DB queries.
 */
export const getCurrentUser = cache(async (): Promise<SessionUser | null> => {
  const token = (await cookies()).get(SESSION_COOKIE)?.value;
  if (!token) return null;
  const userId = await verifySessionToken(token);
  if (!userId) return null;
  const [user] = await db()
    .select({ id: schema.users.id, name: schema.users.name, phone: schema.users.phone })
    .from(schema.users)
    .where(eq(schema.users.id, userId))
    .limit(1);
  if (user) setContextUser(user.id);
  return user ?? null;
});

/** Like getCurrentUser but throws UNAUTHENTICATED when not logged in. */
export async function requireUser(): Promise<SessionUser> {
  const user = await getCurrentUser();
  if (!user) throw Errors.unauthenticated();
  return user;
}
