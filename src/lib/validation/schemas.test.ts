import { describe, expect, it } from "vitest";
import { createListingSchema, normalizeIndianPhone, searchFiltersSchema } from "./schemas";

describe("normalizeIndianPhone", () => {
  it.each([
    ["9876543210", "+919876543210"],
    ["09876543210", "+919876543210"],
    ["+91 98765-43210", "+919876543210"],
    ["91 9876543210", "+919876543210"],
  ])("normalises %s", (input, expected) => {
    expect(normalizeIndianPhone(input)).toBe(expected);
  });

  it.each(["12345", "5876543210", "+1 4155552671", "98765432101", ""])("rejects %s", (input) => {
    expect(normalizeIndianPhone(input)).toBeNull();
  });
});

describe("createListingSchema", () => {
  const valid = {
    name: "Rahul Sharma",
    brand: "hyundai",
    model: "creta",
    city: "bengaluru",
    area: "Whitefield",
    timeline: "within_1_month",
  };

  it("accepts a valid listing and drops empty optional text", () => {
    const parsed = createListingSchema.parse({ ...valid, variant: "", note: "  " });
    expect(parsed.variant).toBeUndefined();
    expect(parsed.note).toBeUndefined();
  });

  it("rejects a model that does not belong to the brand", () => {
    const result = createListingSchema.safeParse({ ...valid, brand: "tata" });
    expect(result.success).toBe(false);
    expect(result.error?.issues[0].path).toEqual(["model"]);
  });

  it("rejects unsupported cities and bad pincodes", () => {
    expect(createListingSchema.safeParse({ ...valid, city: "atlantis" }).success).toBe(false);
    expect(createListingSchema.safeParse({ ...valid, pincode: "012345" }).success).toBe(false);
    expect(createListingSchema.safeParse({ ...valid, pincode: "560066" }).success).toBe(true);
  });
});

describe("searchFiltersSchema", () => {
  it("falls back to safe defaults for junk optional params", () => {
    const parsed = searchFiltersSchema.parse({ brand: "hyundai", model: "creta", city: "bengaluru", fuel: "steam", page: "-4" });
    expect(parsed.fuel).toBeUndefined();
    expect(parsed.page).toBe(1);
  });
});
