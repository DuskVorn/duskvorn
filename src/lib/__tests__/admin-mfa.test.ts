import { afterEach, describe, expect, it } from "vitest";
import {
  createAdminMfaSecret,
  createAdminStepUpToken,
  decryptAdminMfaSecret,
  encryptAdminMfaSecret,
  generateRecoveryCodes,
  hashRecoveryCode,
  matchTotpStep,
  verifyAdminStepUpToken,
} from "../admin-mfa";
import { generateTotpCode } from "../admin-mfa-totp";

const previousKey = process.env.ADMIN_MFA_ENCRYPTION_KEY;
const previousAuthSecret = process.env.NEXTAUTH_SECRET;

afterEach(() => {
  if (previousKey === undefined) delete process.env.ADMIN_MFA_ENCRYPTION_KEY;
  else process.env.ADMIN_MFA_ENCRYPTION_KEY = previousKey;
  if (previousAuthSecret === undefined) delete process.env.NEXTAUTH_SECRET;
  else process.env.NEXTAUTH_SECRET = previousAuthSecret;
});

describe("administrator MFA cryptographic helpers", () => {
  it("encrypts secrets with authenticated encryption and round-trips", () => {
    process.env.ADMIN_MFA_ENCRYPTION_KEY = Buffer.alloc(32, 7).toString("base64");
    const secret = createAdminMfaSecret();
    const encrypted = encryptAdminMfaSecret(secret);
    expect(encrypted).not.toContain(secret);
    expect(decryptAdminMfaSecret(encrypted)).toBe(secret);
    const [iv, tag, data] = encrypted.split(".");
    const tamperedTag = `${tag[0] === "A" ? "B" : "A"}${tag.slice(1)}`;
    expect(() => decryptAdminMfaSecret([iv, tamperedTag, data].join("."))).toThrow();
  });

  it("requires a correctly sized encryption key", () => {
    process.env.ADMIN_MFA_ENCRYPTION_KEY = "short";
    expect(() => encryptAdminMfaSecret("ABC")).toThrow(/exactly 32 bytes/);
  });

  it("matches TOTP steps and rejects malformed or stale codes", () => {
    const secret = "GEZDGNBVGY3TQOJQGEZDGNBVGY3TQOJQ";
    const now = 1_700_000_000_000;
    const code = generateTotpCode(secret, now)!;
    expect(matchTotpStep(secret, code, now)).toBe(Math.floor(now / 30_000));
    expect(matchTotpStep(secret, "12x456", now)).toBeNull();
    expect(matchTotpStep(secret, "123456", now + 180_000)).toBeNull();
  });

  it("creates unique, high-entropy recovery codes and stable hashes", () => {
    const codes = generateRecoveryCodes();
    expect(codes).toHaveLength(10);
    expect(new Set(codes).size).toBe(10);
    expect(codes.every((code) => /^[A-F0-9]{4}(?:-[A-F0-9]{4}){3}$/.test(code))).toBe(true);
    expect(hashRecoveryCode(codes[0])).toBe(hashRecoveryCode(codes[0].toLowerCase()));
  });

  it("signs step-up tokens for one user only and rejects expiry/tampering", () => {
    process.env.NEXTAUTH_SECRET = "test-secret-that-is-long-enough-for-hmac";
    const now = 1_700_000_000_000;
    const token = createAdminStepUpToken("admin-1", now);
    expect(verifyAdminStepUpToken(token, "admin-1", now)).toBe(true);
    expect(verifyAdminStepUpToken(token, "admin-2", now)).toBe(false);
    expect(verifyAdminStepUpToken(token, "admin-1", now + 13 * 60 * 60 * 1000)).toBe(false);
    expect(verifyAdminStepUpToken(token + "x", "admin-1", now)).toBe(false);
  });
});
