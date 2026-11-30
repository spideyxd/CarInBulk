/**
 * Notifications use-cases.
 *
 * Notifications are written to the `notifications` table (shown in the
 * dashboard). The table doubles as an outbox: a background worker can later
 * pick unsent rows and deliver them over SMS/WhatsApp without touching callers.
 */
import "server-only";
import { and, desc, eq, inArray, isNull } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { getLogger } from "@/server/observability/logger";

const log = getLogger("notifications");

export type NotificationType =
  | "connect_request_received"
  | "connect_request_accepted"
  | "new_matching_buyer";

export interface NotifyInput {
  userId: string;
  type: NotificationType;
  title: string;
  body?: string;
  link?: string;
  payload?: Record<string, unknown>;
}

/**
 * Persists one or more notifications. Failures are logged but NOT thrown:
 * a notification problem must never break the user's primary action.
 */
export async function notify(inputs: NotifyInput | NotifyInput[]): Promise<void> {
  const rows = Array.isArray(inputs) ? inputs : [inputs];
  if (rows.length === 0) return;
  try {
    await db().insert(schema.notifications).values(rows);
    log.debug({ count: rows.length, type: rows[0].type }, "notifications created");
  } catch (err) {
    log.error({ err, count: rows.length }, "failed to create notifications");
  }
}

/** Latest notifications for a user (dashboard). */
export async function listNotifications(userId: string, limit = 20) {
  return db()
    .select()
    .from(schema.notifications)
    .where(eq(schema.notifications.userId, userId))
    .orderBy(desc(schema.notifications.createdAt))
    .limit(limit);
}

/** Marks the given (or all) unread notifications of a user as read. */
export async function markNotificationsRead(userId: string, ids?: string[]): Promise<number> {
  const conditions = [eq(schema.notifications.userId, userId), isNull(schema.notifications.readAt)];
  if (ids?.length) conditions.push(inArray(schema.notifications.id, ids));
  const updated = await db()
    .update(schema.notifications)
    .set({ readAt: new Date() })
    .where(and(...conditions))
    .returning({ id: schema.notifications.id });
  return updated.length;
}
