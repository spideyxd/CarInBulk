/**
 * Zod schemas shared by API route handlers (authoritative validation) and
 * client forms (fast feedback). Every external input goes through one of these.
 */
import { z } from "zod";
import { isValidBrandModel } from "@/lib/catalog/cars";
import { isValidCity } from "@/lib/catalog/cities";
import { FUEL_TYPES, TIMELINES, TRANSMISSIONS } from "@/lib/catalog/options";

/**
 * Normalises an Indian mobile number to E.164 (+91XXXXXXXXXX).
 * Accepts "9876543210", "09876543210", "+91 98765-43210", "91 9876543210".
 * Returns null when the input is not a valid Indian mobile number.
 */
export function normalizeIndianPhone(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  let local: string;
  if (digits.length === 10) local = digits;
  else if (digits.length === 11 && digits.startsWith("0")) local = digits.slice(1);
  else if (digits.length === 12 && digits.startsWith("91")) local = digits.slice(2);
  else return null;
  // Indian mobile numbers start with 6, 7, 8 or 9.
  return /^[6-9]\d{9}$/.test(local) ? `+91${local}` : null;
}

/** Phone field: validates and transforms to E.164 in one step. */
export const phoneSchema = z
  .string()
  .trim()
  .transform((value, ctx) => {
    const normalized = normalizeIndianPhone(value);
    if (!normalized) {
      ctx.addIssue({ code: "custom", message: "Enter a valid 10-digit Indian mobile number" });
      return z.NEVER;
    }
    return normalized;
  });

export const otpRequestSchema = z.object({ phone: phoneSchema });

export const otpVerifySchema = z.object({
  phone: phoneSchema,
  code: z.string().trim().regex(/^\d{6}$/, "OTP must be 6 digits"),
});

/** Optional free-text that collapses empty strings to undefined. */
const optionalText = (max: number) =>
  z
    .string()
    .trim()
    .max(max)
    .optional()
    .transform((v) => (v ? v : undefined));

/** Payload for creating a "I'm buying this car" listing. */
export const createListingSchema = z
  .object({
    name: z.string().trim().min(2, "Name is too short").max(60),
    brand: z.string().trim().min(1, "Select a brand"),
    model: z.string().trim().min(1, "Select a model"),
    city: z.string().trim().refine(isValidCity, "Select a supported city"),
    area: z.string().trim().min(2, "Enter your area / locality").max(80),
    pincode: z
      .string()
      .trim()
      .optional()
      .transform((v) => (v ? v : undefined))
      .refine((v) => v === undefined || /^[1-9]\d{5}$/.test(v), "Enter a valid 6-digit pincode"),
    variant: optionalText(60),
    fuel: z.enum(FUEL_TYPES).optional(),
    transmission: z.enum(TRANSMISSIONS).optional(),
    timeline: z.enum(TIMELINES),
    note: optionalText(280),
  })
  .refine((v) => isValidBrandModel(v.brand, v.model), {
    message: "Select a valid brand and model",
    path: ["model"],
  });
export type CreateListingInput = z.infer<typeof createListingSchema>;

export const updateListingSchema = z.object({
  status: z.enum(["active", "paused", "purchased"]),
});

/** Search filters parsed from URL query parameters. */
export const searchFiltersSchema = z.object({
  brand: z.string().trim().min(1),
  model: z.string().trim().min(1),
  city: z.string().trim().refine(isValidCity),
  area: optionalText(80),
  fuel: z.enum(FUEL_TYPES).optional().catch(undefined),
  timeline: z.enum(TIMELINES).optional().catch(undefined),
  page: z.coerce.number().int().min(1).max(500).catch(1).default(1),
});
export type SearchFilters = z.infer<typeof searchFiltersSchema>;

export const createConnectSchema = z.object({
  listingId: z.uuid(),
  message: optionalText(280),
});

export const respondConnectSchema = z.object({
  action: z.enum(["accept", "decline", "cancel"]),
});

/** Client-side error report sent from the browser for traceability. */
export const clientLogSchema = z.object({
  level: z.enum(["error", "warn"]),
  message: z.string().max(2000),
  stack: z.string().max(8000).optional(),
  url: z.string().max(2000).optional(),
  digest: z.string().max(200).optional(),
});
