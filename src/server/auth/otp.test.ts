import { describe, expect, it } from "vitest";
import { generateOtp, hashOtp, verifyOtpHash } from "./otp";

const SECRET = "unit-test-secret-unit-test-secret-1234";

describe("otp", () => {
  it("generates 6-digit numeric codes", () => {
    for (let i = 0; i < 50; i++) expect(generateOtp()).toMatch(/^\d{6}$/);
  });

  it("verifies the correct code and rejects others", () => {
    const hash = hashOtp("+919876543210", "123456", SECRET);
    expect(verifyOtpHash("+919876543210", "123456", hash, SECRET)).toBe(true);
    expect(verifyOtpHash("+919876543210", "654321", hash, SECRET)).toBe(false);
  });

  it("binds the code to the phone number and secret", () => {
    const hash = hashOtp("+919876543210", "123456", SECRET);
    expect(verifyOtpHash("+919999999999", "123456", hash, SECRET)).toBe(false);
    expect(verifyOtpHash("+919876543210", "123456", hash, `${SECRET}x`)).toBe(false);
  });
});
