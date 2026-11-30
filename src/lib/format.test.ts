import { describe, expect, it } from "vitest";
import { anonymizeName, maskPhone, timeAgo, whatsappLink } from "./format";

describe("anonymizeName", () => {
  it("shows first name and last initial only", () => {
    expect(anonymizeName("Rahul Kumar Sharma")).toBe("Rahul S.");
    expect(anonymizeName("Priya")).toBe("Priya");
  });

  it("falls back for missing names", () => {
    expect(anonymizeName(null)).toBe("A buyer");
    expect(anonymizeName("   ")).toBe("A buyer");
  });
});

describe("maskPhone", () => {
  it("keeps only country code and last 4 digits", () => {
    expect(maskPhone("+919876543210")).toBe("+91******3210");
  });
});

describe("timeAgo", () => {
  it("formats relative times", () => {
    const now = new Date("2026-01-10T12:00:00Z");
    expect(timeAgo(new Date("2026-01-07T12:00:00Z"), now)).toBe("3 days ago");
    expect(timeAgo(new Date("2026-01-10T11:59:50Z"), now)).toBe("just now");
  });
});

describe("whatsappLink", () => {
  it("strips the plus sign and encodes text", () => {
    expect(whatsappLink("+919876543210", "Hi there")).toBe("https://wa.me/919876543210?text=Hi%20there");
  });
});
