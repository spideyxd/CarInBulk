/**
 * Database schema (Drizzle ORM, PostgreSQL).
 *
 * After changing this file run:
 *   npm run db:generate   # writes a new SQL migration in /drizzle
 *   npm run db:migrate    # applies it
 *
 * Indexing strategy: the hot path is "find active listings for brand+model+city",
 * served by `listings_search_idx`. Everything else is keyed by user or FK.
 */
import { sql } from "drizzle-orm";
import {
  index,
  integer,
  jsonb,
  pgEnum,
  pgTable,
  text,
  timestamp,
  uniqueIndex,
  uuid,
  varchar,
} from "drizzle-orm/pg-core";
import {
  CONNECT_STATUSES,
  FUEL_TYPES,
  LISTING_STATUSES,
  TIMELINES,
  TRANSMISSIONS,
} from "../../lib/catalog/options"; // relative: drizzle-kit loads this file outside Next's alias resolution

/* ----------------------------------- Enums ---------------------------------- */

export const fuelEnum = pgEnum("fuel_type", FUEL_TYPES);
export const transmissionEnum = pgEnum("transmission", TRANSMISSIONS);
export const timelineEnum = pgEnum("timeline", TIMELINES);
export const listingStatusEnum = pgEnum("listing_status", LISTING_STATUSES);
export const connectStatusEnum = pgEnum("connect_status", CONNECT_STATUSES);

/** Reusable timestamp columns. */
const timestamps = {
  createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  updatedAt: timestamp("updated_at", { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
};

/* ----------------------------------- Users ---------------------------------- */

/** A person identified by a verified mobile number (phone OTP login). */
export const users = pgTable("users", {
  id: uuid("id").primaryKey().defaultRandom(),
  /** E.164 format, e.g. +919876543210. Only revealed to accepted connections. */
  phone: varchar("phone", { length: 16 }).notNull().unique(),
  name: varchar("name", { length: 60 }),
  lastLoginAt: timestamp("last_login_at", { withTimezone: true }),
  ...timestamps,
});

/* -------------------------------- OTP codes --------------------------------- */

/**
 * One-time login codes. Only an HMAC hash of the code is stored, never the code.
 * Rows are short-lived; a periodic cleanup job can delete expired rows.
 */
export const otpCodes = pgTable(
  "otp_codes",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    phone: varchar("phone", { length: 16 }).notNull(),
    codeHash: varchar("code_hash", { length: 128 }).notNull(),
    expiresAt: timestamp("expires_at", { withTimezone: true }).notNull(),
    attempts: integer("attempts").notNull().default(0),
    consumedAt: timestamp("consumed_at", { withTimezone: true }),
    requestIp: varchar("request_ip", { length: 64 }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("otp_codes_phone_created_idx").on(t.phone, t.createdAt)],
);

/* --------------------------------- Listings --------------------------------- */

/** "I am buying <brand model> in <city/area> within <timeline>." */
export const listings = pgTable(
  "listings",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    brandSlug: varchar("brand_slug", { length: 64 }).notNull(),
    modelSlug: varchar("model_slug", { length: 64 }).notNull(),
    citySlug: varchar("city_slug", { length: 64 }).notNull(),
    area: varchar("area", { length: 80 }).notNull(),
    pincode: varchar("pincode", { length: 6 }),
    variant: varchar("variant", { length: 60 }),
    fuel: fuelEnum("fuel"),
    transmission: transmissionEnum("transmission"),
    timeline: timelineEnum("timeline").notNull(),
    note: text("note"),
    status: listingStatusEnum("status").notNull().default("active"),
    ...timestamps,
  },
  (t) => [
    // Hot path: search by car + city, newest first, active only.
    index("listings_search_idx")
      .on(t.brandSlug, t.modelSlug, t.citySlug, t.createdAt.desc())
      .where(sql`${t.status} = 'active'`),
    index("listings_user_idx").on(t.userId),
    // A user can have only one ACTIVE listing per car per city (prevents spam/duplicates).
    uniqueIndex("listings_one_active_per_car_city")
      .on(t.userId, t.brandSlug, t.modelSlug, t.citySlug)
      .where(sql`${t.status} = 'active'`),
  ],
);

/* ----------------------------- Connect requests ----------------------------- */

/**
 * A request from one user to contact the owner of a listing.
 * Contact details are revealed to both sides ONLY when status = 'accepted'.
 */
export const connectRequests = pgTable(
  "connect_requests",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    fromUserId: uuid("from_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toUserId: uuid("to_user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    toListingId: uuid("to_listing_id")
      .notNull()
      .references(() => listings.id, { onDelete: "cascade" }),
    message: text("message"),
    status: connectStatusEnum("status").notNull().default("pending"),
    respondedAt: timestamp("responded_at", { withTimezone: true }),
    ...timestamps,
  },
  (t) => [
    // One request per sender per listing (idempotency + anti-spam).
    uniqueIndex("connect_unique_sender_listing").on(t.fromUserId, t.toListingId),
    index("connect_to_user_idx").on(t.toUserId, t.status),
    index("connect_from_user_idx").on(t.fromUserId, t.status),
  ],
);

/* ------------------------------- Notifications ------------------------------ */

/** In-app notifications (also the outbox for future SMS/WhatsApp delivery). */
export const notifications = pgTable(
  "notifications",
  {
    id: uuid("id").primaryKey().defaultRandom(),
    userId: uuid("user_id")
      .notNull()
      .references(() => users.id, { onDelete: "cascade" }),
    type: varchar("type", { length: 40 }).notNull(),
    title: varchar("title", { length: 140 }).notNull(),
    body: text("body"),
    link: varchar("link", { length: 300 }),
    payload: jsonb("payload"),
    readAt: timestamp("read_at", { withTimezone: true }),
    createdAt: timestamp("created_at", { withTimezone: true }).notNull().defaultNow(),
  },
  (t) => [index("notifications_user_idx").on(t.userId, t.createdAt.desc())],
);

export type User = typeof users.$inferSelect;
export type Listing = typeof listings.$inferSelect;
export type NewListing = typeof listings.$inferInsert;
export type ConnectRequest = typeof connectRequests.$inferSelect;
export type Notification = typeof notifications.$inferSelect;
