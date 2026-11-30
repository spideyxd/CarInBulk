/**
 * Option lists shared by forms, validation and the database enums.
 * Keeping them in one place guarantees the UI, API and DB never drift apart.
 */

export const FUEL_TYPES = ["petrol", "diesel", "cng", "electric", "hybrid"] as const;
export type FuelType = (typeof FUEL_TYPES)[number];

export const TRANSMISSIONS = ["manual", "automatic"] as const;
export type Transmission = (typeof TRANSMISSIONS)[number];

/** How soon the buyer plans to purchase — critical for useful matches. */
export const TIMELINES = ["within_1_month", "1_to_3_months", "3_plus_months"] as const;
export type Timeline = (typeof TIMELINES)[number];

export const LISTING_STATUSES = ["active", "paused", "purchased"] as const;
export type ListingStatus = (typeof LISTING_STATUSES)[number];

export const CONNECT_STATUSES = ["pending", "accepted", "declined", "cancelled"] as const;
export type ConnectStatus = (typeof CONNECT_STATUSES)[number];

export const FUEL_LABELS: Record<FuelType, string> = {
  petrol: "Petrol",
  diesel: "Diesel",
  cng: "CNG",
  electric: "Electric",
  hybrid: "Hybrid",
};

export const TRANSMISSION_LABELS: Record<Transmission, string> = {
  manual: "Manual",
  automatic: "Automatic",
};

export const TIMELINE_LABELS: Record<Timeline, string> = {
  within_1_month: "Within 1 month",
  "1_to_3_months": "1–3 months",
  "3_plus_months": "3+ months",
};
