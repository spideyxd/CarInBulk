/**
 * Connect-request use-cases.
 *
 * Lifecycle:  pending --accept--> accepted   (contacts revealed to both sides)
 *             pending --decline-> declined
 *             pending --cancel--> cancelled  (by sender; may re-send later)
 *
 * PRIVACY: `listConnections` is the ONLY function in the codebase that selects
 * another user's phone number, and it filters strictly on status = 'accepted'
 * where the caller is one of the two parties.
 */
import "server-only";
import { aliasedTable, and, count, desc, eq, gt, or } from "drizzle-orm";
import { db, schema } from "@/server/db/client";
import { Errors } from "@/server/errors";
import { features } from "@/server/features";
import { anonymizeName } from "@/lib/format";
import { carLabel } from "@/lib/catalog/cars";
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";
import { notify } from "./notifications.service";

const log = getLogger("connect.service");

/** Anti-spam: max connect requests a user may send per rolling 24h. */
export const DAILY_CONNECT_LIMIT = 30;

/** Sends (or idempotently re-sends) a connect request to a listing owner. */
export async function sendConnectRequest(fromUserId: string, listingId: string, message?: string) {
  return withSpan("connect.send", { listingId }, async () => {
    if (features.paidContact()) {
      // Monetisation hook: integrate payment, then create the request on success.
      throw Errors.paymentRequired("Contacting buyers requires a small fee. Payments are coming soon.");
    }

    const [listing] = await db()
      .select({
        id: schema.listings.id,
        userId: schema.listings.userId,
        status: schema.listings.status,
        brand: schema.listings.brandSlug,
        model: schema.listings.modelSlug,
      })
      .from(schema.listings)
      .where(eq(schema.listings.id, listingId))
      .limit(1);

    if (!listing || listing.status !== "active") throw Errors.notFound("Listing");
    if (listing.userId === fromUserId) throw Errors.badRequest("You cannot connect with your own listing.");

    const [existing] = await db()
      .select()
      .from(schema.connectRequests)
      .where(and(eq(schema.connectRequests.fromUserId, fromUserId), eq(schema.connectRequests.toListingId, listingId)))
      .limit(1);

    if (existing) {
      if (existing.status === "pending" || existing.status === "accepted") return existing; // idempotent
      if (existing.status === "declined") throw Errors.conflict("This buyer declined your earlier request.");
    }

    const [{ sentToday }] = await db()
      .select({ sentToday: count() })
      .from(schema.connectRequests)
      .where(
        and(
          eq(schema.connectRequests.fromUserId, fromUserId),
          gt(schema.connectRequests.createdAt, new Date(Date.now() - 24 * 60 * 60 * 1000)),
        ),
      );
    if (sentToday >= DAILY_CONNECT_LIMIT) {
      throw Errors.rateLimited(`You can send up to ${DAILY_CONNECT_LIMIT} requests per day.`);
    }

    // Either revive a cancelled request or create a fresh one.
    const [request] = existing
      ? await db()
          .update(schema.connectRequests)
          .set({ status: "pending", message: message ?? null, respondedAt: null })
          .where(eq(schema.connectRequests.id, existing.id))
          .returning()
      : await db()
          .insert(schema.connectRequests)
          .values({ fromUserId, toUserId: listing.userId, toListingId: listingId, message })
          .onConflictDoNothing()
          .returning();

    // onConflictDoNothing returns [] if a concurrent request won the race.
    if (!request) {
      const [winner] = await db()
        .select()
        .from(schema.connectRequests)
        .where(and(eq(schema.connectRequests.fromUserId, fromUserId), eq(schema.connectRequests.toListingId, listingId)))
        .limit(1);
      return winner;
    }

    log.info({ connectRequestId: request.id, listingId }, "connect request sent");
    await notify({
      userId: listing.userId,
      type: "connect_request_received",
      title: `A buyer wants to connect about your ${carLabel(listing.brand, listing.model)}`,
      body: message ? `"${message}"` : "Accept to share contact details with each other.",
      link: "/dashboard#requests",
      payload: { connectRequestId: request.id },
    });
    return request;
  });
}

/** Accept/decline (recipient) or cancel (sender) a pending request. */
export async function respondToConnectRequest(userId: string, requestId: string, action: "accept" | "decline" | "cancel") {
  return withSpan("connect.respond", { requestId, action }, async () => {
    const [request] = await db()
      .select()
      .from(schema.connectRequests)
      .where(eq(schema.connectRequests.id, requestId))
      .limit(1);
    if (!request) throw Errors.notFound("Request");

    const isRecipient = request.toUserId === userId;
    const isSender = request.fromUserId === userId;
    if (action === "cancel" ? !isSender : !isRecipient) throw Errors.forbidden();

    const nextStatus = action === "accept" ? "accepted" : action === "decline" ? "declined" : "cancelled";

    // Conditional update makes concurrent responses safe: only one can win.
    const [updated] = await db()
      .update(schema.connectRequests)
      .set({ status: nextStatus, respondedAt: new Date() })
      .where(and(eq(schema.connectRequests.id, requestId), eq(schema.connectRequests.status, "pending")))
      .returning();
    if (!updated) throw Errors.conflict(`This request is already ${request.status}.`);

    log.info({ connectRequestId: requestId, status: nextStatus }, "connect request updated");

    if (nextStatus === "accepted") {
      await notify({
        userId: request.fromUserId,
        type: "connect_request_accepted",
        title: "Your connect request was accepted 🎉",
        body: "You can now see each other's contact details.",
        link: "/dashboard#connections",
        payload: { connectRequestId: requestId },
      });
    }
    return updated;
  });
}

/** Pending requests other users sent to me (anonymised until accepted). */
export async function listIncomingRequests(userId: string) {
  const rows = await db()
    .select({
      id: schema.connectRequests.id,
      message: schema.connectRequests.message,
      createdAt: schema.connectRequests.createdAt,
      fromName: schema.users.name,
      brand: schema.listings.brandSlug,
      model: schema.listings.modelSlug,
    })
    .from(schema.connectRequests)
    .innerJoin(schema.users, eq(schema.users.id, schema.connectRequests.fromUserId))
    .innerJoin(schema.listings, eq(schema.listings.id, schema.connectRequests.toListingId))
    .where(and(eq(schema.connectRequests.toUserId, userId), eq(schema.connectRequests.status, "pending")))
    .orderBy(desc(schema.connectRequests.createdAt));
  return rows.map(({ fromName, ...r }) => ({ ...r, fromDisplayName: anonymizeName(fromName) }));
}

/** Requests I sent, with their current status. */
export async function listOutgoingRequests(userId: string) {
  const rows = await db()
    .select({
      id: schema.connectRequests.id,
      status: schema.connectRequests.status,
      createdAt: schema.connectRequests.createdAt,
      toName: schema.users.name,
      brand: schema.listings.brandSlug,
      model: schema.listings.modelSlug,
      area: schema.listings.area,
    })
    .from(schema.connectRequests)
    .innerJoin(schema.users, eq(schema.users.id, schema.connectRequests.toUserId))
    .innerJoin(schema.listings, eq(schema.listings.id, schema.connectRequests.toListingId))
    .where(and(eq(schema.connectRequests.fromUserId, userId)))
    .orderBy(desc(schema.connectRequests.createdAt))
    .limit(100);
  return rows
    .filter((r) => r.status !== "accepted")
    .map(({ toName, ...r }) => ({ ...r, toDisplayName: anonymizeName(toName) }));
}

/**
 * Accepted connections with the OTHER party's full name and phone number.
 * This is the single place contact details are revealed.
 */
export async function listConnections(userId: string) {
  const fromUser = aliasedTable(schema.users, "from_user");
  const toUser = aliasedTable(schema.users, "to_user");
  const rows = await db()
    .select({
      id: schema.connectRequests.id,
      respondedAt: schema.connectRequests.respondedAt,
      fromUserId: schema.connectRequests.fromUserId,
      brand: schema.listings.brandSlug,
      model: schema.listings.modelSlug,
      area: schema.listings.area,
      fromName: fromUser.name,
      fromPhone: fromUser.phone,
      toName: toUser.name,
      toPhone: toUser.phone,
    })
    .from(schema.connectRequests)
    .innerJoin(schema.listings, eq(schema.listings.id, schema.connectRequests.toListingId))
    .innerJoin(fromUser, eq(fromUser.id, schema.connectRequests.fromUserId))
    .innerJoin(toUser, eq(toUser.id, schema.connectRequests.toUserId))
    .where(
      and(
        eq(schema.connectRequests.status, "accepted"),
        or(eq(schema.connectRequests.fromUserId, userId), eq(schema.connectRequests.toUserId, userId)),
      ),
    )
    .orderBy(desc(schema.connectRequests.respondedAt));

  return rows.map((r) => {
    const iAmSender = r.fromUserId === userId;
    return {
      id: r.id,
      respondedAt: r.respondedAt,
      car: carLabel(r.brand, r.model),
      area: r.area,
      name: (iAmSender ? r.toName : r.fromName) ?? "Buyer",
      phone: iAmSender ? r.toPhone : r.fromPhone,
    };
  });
}
