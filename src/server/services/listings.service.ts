/**
 * Listings use-cases: create, search, manage.
 *
 * Privacy rule enforced here: search results expose ONLY anonymised data
 * (first name + last initial, area, preferences). Phone numbers are never
 * selected by any query in this module.
 */
import "server-only";
import { and, count, desc, eq, inArray, ne, sql, type SQL } from "drizzle-orm";
import { db, schema, timed } from "@/server/db/client";
import { Errors } from "@/server/errors";
import { anonymizeName } from "@/lib/format";
import { carLabel } from "@/lib/catalog/cars";
import { getCity } from "@/lib/catalog/cities";
import type { ConnectStatus, FuelType, ListingStatus, Timeline, Transmission } from "@/lib/catalog/options";
import type { CreateListingInput, SearchFilters } from "@/lib/validation/schemas";
import { getLogger } from "@/server/observability/logger";
import { withSpan } from "@/server/observability/tracing";
import { notify } from "./notifications.service";

const log = getLogger("listings.service");

export const SEARCH_PAGE_SIZE = 20;
/** Upper bound on "new matching buyer" notifications fan-out per listing. */
const MATCH_NOTIFY_LIMIT = 200;

/** Public, anonymised view of a listing returned by search. */
export interface PublicListing {
  id: string;
  displayName: string;
  area: string;
  variant: string | null;
  fuel: FuelType | null;
  transmission: Transmission | null;
  timeline: Timeline;
  note: string | null;
  createdAt: Date;
  /** True when the listing's area matches the searched area. */
  isNearby: boolean;
  /** Status of the viewer's existing connect request to this listing, if any. */
  viewerRequestStatus: ConnectStatus | null;
}

export interface SearchResult {
  items: PublicListing[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

/** Postgres unique-violation error code. */
const isUniqueViolation = (err: unknown) => (err as { code?: string })?.code === "23505" ||
  (err as { cause?: { code?: string } })?.cause?.code === "23505";

/** Escapes LIKE wildcards in user input. */
const escapeLike = (value: string) => value.replace(/[\\%_]/g, (c) => `\\${c}`);

/**
 * Creates a listing for `userId` and notifies existing buyers of the same car
 * in the same city. Also stores the user's display name.
 */
export async function createListing(userId: string, input: CreateListingInput) {
  return withSpan("listings.create", { "car.brand": input.brand, "car.model": input.model, city: input.city }, async () => {
    await db().update(schema.users).set({ name: input.name }).where(eq(schema.users.id, userId));

    let listing: typeof schema.listings.$inferSelect;
    try {
      [listing] = await db()
        .insert(schema.listings)
        .values({
          userId,
          brandSlug: input.brand,
          modelSlug: input.model,
          citySlug: input.city,
          area: input.area,
          pincode: input.pincode,
          variant: input.variant,
          fuel: input.fuel,
          transmission: input.transmission,
          timeline: input.timeline,
          note: input.note,
        })
        .returning();
    } catch (err) {
      if (isUniqueViolation(err)) {
        throw Errors.conflict("You already have an active listing for this car in this city.");
      }
      throw err;
    }

    log.info({ listingId: listing.id, brand: input.brand, model: input.model, city: input.city }, "listing created");
    await notifyMatchingBuyers(listing);
    return listing;
  });
}

/** Tells owners of other active listings for the same car+city that a new buyer joined. */
async function notifyMatchingBuyers(listing: typeof schema.listings.$inferSelect) {
  const matches = await db()
    .selectDistinct({ userId: schema.listings.userId })
    .from(schema.listings)
    .where(
      and(
        eq(schema.listings.brandSlug, listing.brandSlug),
        eq(schema.listings.modelSlug, listing.modelSlug),
        eq(schema.listings.citySlug, listing.citySlug),
        eq(schema.listings.status, "active"),
        ne(schema.listings.userId, listing.userId),
      ),
    )
    .limit(MATCH_NOTIFY_LIMIT);

  const car = carLabel(listing.brandSlug, listing.modelSlug);
  const city = getCity(listing.citySlug)?.name ?? listing.citySlug;
  const link = `/search?${new URLSearchParams({ brand: listing.brandSlug, model: listing.modelSlug, city: listing.citySlug, area: listing.area })}`;
  await notify(
    matches.map((m) => ({
      userId: m.userId,
      type: "new_matching_buyer" as const,
      title: `New ${car} buyer in ${city}`,
      body: `Someone in ${listing.area} just joined. Connect to plan a group deal.`,
      link,
      payload: { listingId: listing.id },
    })),
  );
  log.debug({ listingId: listing.id, notified: matches.length }, "matching buyers notified");
}

/**
 * Searches active listings for a car in a city.
 * Ranking: same-area buyers first, then newest. Excludes the viewer's own listings.
 */
export async function searchListings(filters: SearchFilters, viewerId?: string): Promise<SearchResult> {
  return withSpan("listings.search", { "car.brand": filters.brand, "car.model": filters.model, city: filters.city }, async () => {
    const conditions: SQL[] = [
      eq(schema.listings.brandSlug, filters.brand),
      eq(schema.listings.modelSlug, filters.model),
      eq(schema.listings.citySlug, filters.city),
      eq(schema.listings.status, "active"),
    ];
    if (filters.fuel) conditions.push(eq(schema.listings.fuel, filters.fuel));
    if (filters.timeline) conditions.push(eq(schema.listings.timeline, filters.timeline));
    if (viewerId) conditions.push(ne(schema.listings.userId, viewerId));
    const where = and(...conditions);

    const nearbyExpr = filters.area
      ? sql<boolean>`(${schema.listings.area} ilike ${`%${escapeLike(filters.area)}%`})`
      : sql<boolean>`false`;
    // Postgres rejects constant ORDER BY expressions, so only rank by proximity when an area is given.
    const orderBy = [
      ...(filters.area ? [desc(nearbyExpr)] : []),
      desc(schema.listings.createdAt),
      desc(schema.listings.id),
    ];

    const page = filters.page;
    const offset = (page - 1) * SEARCH_PAGE_SIZE;

    const [rows, [{ total }]] = await timed("listings.search", () =>
      Promise.all([
        db()
          .select({
            id: schema.listings.id,
            name: schema.users.name,
            area: schema.listings.area,
            variant: schema.listings.variant,
            fuel: schema.listings.fuel,
            transmission: schema.listings.transmission,
            timeline: schema.listings.timeline,
            note: schema.listings.note,
            createdAt: schema.listings.createdAt,
            isNearby: nearbyExpr,
          })
          .from(schema.listings)
          .innerJoin(schema.users, eq(schema.users.id, schema.listings.userId))
          .where(where)
          .orderBy(...orderBy)
          .limit(SEARCH_PAGE_SIZE)
          .offset(offset),
        db().select({ total: count() }).from(schema.listings).where(where),
      ]),
    );

    // Viewer's existing requests, so the UI can show "Requested" / "Connected".
    const requestStatusByListing = new Map<string, ConnectStatus>();
    if (viewerId && rows.length > 0) {
      const requests = await db()
        .select({ listingId: schema.connectRequests.toListingId, status: schema.connectRequests.status })
        .from(schema.connectRequests)
        .where(
          and(
            eq(schema.connectRequests.fromUserId, viewerId),
            inArray(
              schema.connectRequests.toListingId,
              rows.map((r) => r.id),
            ),
          ),
        );
      for (const r of requests) requestStatusByListing.set(r.listingId, r.status);
    }

    const items: PublicListing[] = rows.map((r) => ({
      id: r.id,
      displayName: anonymizeName(r.name),
      area: r.area,
      variant: r.variant,
      fuel: r.fuel,
      transmission: r.transmission,
      timeline: r.timeline,
      note: r.note,
      createdAt: r.createdAt,
      isNearby: Boolean(r.isNearby),
      viewerRequestStatus: requestStatusByListing.get(r.id) ?? null,
    }));

    log.debug({ total, returned: items.length, page }, "search executed");
    return { items, total, page, pageSize: SEARCH_PAGE_SIZE, totalPages: Math.max(1, Math.ceil(total / SEARCH_PAGE_SIZE)) };
  });
}

/** Number of active buyers for a car, optionally within a city (SEO pages). */
export async function countActiveBuyers(brand: string, model: string, city?: string): Promise<number> {
  const conditions = [
    eq(schema.listings.brandSlug, brand),
    eq(schema.listings.modelSlug, model),
    eq(schema.listings.status, "active"),
  ];
  if (city) conditions.push(eq(schema.listings.citySlug, city));
  const [{ total }] = await db().select({ total: count() }).from(schema.listings).where(and(...conditions));
  return total;
}

/** Most in-demand car+city combinations (homepage "trending"). */
export async function trendingDemand(limit = 6) {
  const total = count();
  return db()
    .select({
      brand: schema.listings.brandSlug,
      model: schema.listings.modelSlug,
      city: schema.listings.citySlug,
      buyers: total,
    })
    .from(schema.listings)
    .where(eq(schema.listings.status, "active"))
    .groupBy(schema.listings.brandSlug, schema.listings.modelSlug, schema.listings.citySlug)
    .orderBy(desc(total))
    .limit(limit);
}

/** All listings owned by a user (dashboard). */
export async function listMyListings(userId: string) {
  return db()
    .select()
    .from(schema.listings)
    .where(eq(schema.listings.userId, userId))
    .orderBy(desc(schema.listings.createdAt));
}

/** Changes a listing's status; only the owner may do this. */
export async function updateListingStatus(userId: string, listingId: string, status: ListingStatus) {
  const [listing] = await db()
    .select({ userId: schema.listings.userId })
    .from(schema.listings)
    .where(eq(schema.listings.id, listingId))
    .limit(1);
  if (!listing) throw Errors.notFound("Listing");
  if (listing.userId !== userId) throw Errors.forbidden();

  try {
    const [updated] = await db()
      .update(schema.listings)
      .set({ status })
      .where(eq(schema.listings.id, listingId))
      .returning();
    log.info({ listingId, status }, "listing status updated");
    return updated;
  } catch (err) {
    if (isUniqueViolation(err)) {
      throw Errors.conflict("You already have another active listing for this car in this city.");
    }
    throw err;
  }
}
