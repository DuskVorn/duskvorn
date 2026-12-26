import { describe, expect, it } from "vitest";
import {
  buildTotpProvisioningUri,
  generateTotpCode,
  generateTotpSecret,
  verifyTotpCode,
} from "../admin-mfa-totp";

describe("admin MFA TOTP core (RFC 6238 / HOTP)", () => {
  // RFC 4226 test secret: ASCII "12345678901234567890", encoded as Base32.
  const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";

  it("matches the RFC 6238 SHA-1 six-digit vector at 59 seconds", () => {
    expect(generateTotpCode(secret, 59_000)).toBe("287082");
  });

  it("verifies current and adjacent time-step codes", () => {
    const now = 1_700_000_000_000;
    const current = generateTotpCode(secret, now)!;
    const previous = generateTotpCode(secret, now - 30_000)!;
    const next = generateTotpCode(secret, now + 30_000)!;
    expect(verifyTotpCode(secret, current, now)).toBe(true);
    expect(verifyTotpCode(secret, previous, now)).toBe(true);
    expect(verifyTotpCode(secret, next, now)).toBe(true);
  });

  it("rejects malformed codes, invalid secrets and codes outside the allowed window", () => {
    const now = 1_700_000_000_000;
    expect(verifyTotpCode(secret, "12x456", now)).toBe(false);
    expect(verifyTotpCode(secret, "12345", now)).toBe(false);
    expect(verifyTotpCode("not-base32!", "123456", now)).toBe(false);
    const stale = generateTotpCode(secret, now - 120_000)!;
    expect(verifyTotpCode(secret, stale, now)).toBe(false);
  });

  it("generates a high-entropy Base32 secret and a standards-compatible URI", () => {
    const generated = generateTotpSecret();
    expect(generated).toMatch(/^[A-Z2-7]{32}$/);
    const uri = buildTotpProvisioningUri(generated, "admin@example.com");
    expect(uri).toContain("otpauth://totp/");
    expect(uri).toContain("issuer=DuskVorn");
    expect(uri).toContain("digits=6");
    expect(uri).toContain("period=30");
  });

  it("rejects unsafe verification windows", () => {
    expect(verifyTotpCode(secret, "287082", 59_000, 3)).toBe(false);
  });
});
