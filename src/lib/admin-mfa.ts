import { createCipheriv, createDecipheriv, createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import { generateTotpCode, generateTotpSecret } from "./admin-mfa-totp";

const STEP_SECONDS = 30;
const STEP_UP_COOKIE = "duskvorn-admin-stepup";
const STEP_UP_TTL_SECONDS = 12 * 60 * 60;

function encryptionKey(): Buffer {
  const raw = process.env.ADMIN_MFA_ENCRYPTION_KEY;
  if (!raw) throw new Error("ADMIN_MFA_ENCRYPTION_KEY is required for administrator MFA");
  const key = /^[a-f0-9]{64}$/i.test(raw) ? Buffer.from(raw, "hex") : Buffer.from(raw, "base64");
  if (key.length !== 32) throw new Error("ADMIN_MFA_ENCRYPTION_KEY must decode to exactly 32 bytes");
  return key;
}

function signingKey(): Buffer {
  const secret = process.env.NEXTAUTH_SECRET;
  if (!secret || secret.length < 32) throw new Error("NEXTAUTH_SECRET must contain at least 32 characters");
  return Buffer.from(secret, "utf8");
}

export function encryptAdminMfaSecret(secret: string): string {
  const iv = randomBytes(12);
  const cipher = createCipheriv("aes-256-gcm", encryptionKey(), iv);
  const encrypted = Buffer.concat([cipher.update(secret, "utf8"), cipher.final()]);
  return [iv.toString("base64url"), cipher.getAuthTag().toString("base64url"), encrypted.toString("base64url")].join(".");
}

export function decryptAdminMfaSecret(value: string): string {
  const [ivPart, tagPart, dataPart, extra] = value.split(".");
  if (!ivPart || !tagPart || !dataPart || extra) throw new Error("Invalid encrypted MFA secret");
  const decipher = createDecipheriv("aes-256-gcm", encryptionKey(), Buffer.from(ivPart, "base64url"));
  decipher.setAuthTag(Buffer.from(tagPart, "base64url"));
  return Buffer.concat([decipher.update(Buffer.from(dataPart, "base64url")), decipher.final()]).toString("utf8");
}

export function createAdminMfaSecret(): string {
  return generateTotpSecret();
}

export function matchTotpStep(secret: string, code: string, now = Date.now()): number | null {
  if (!/^\\d{6}$/.test(code)) return null;
  const current = Math.floor(now / 1000 / STEP_SECONDS);
  for (const step of [current, current - 1, current + 1]) {
    if (step < 0) continue;
    if (generateTotpCode(secret, step * STEP_SECONDS * 1000) === code) return step;
  }
  return null;
}

export function hashRecoveryCode(code: string): string {
  return createHash("sha256").update(code.trim().toUpperCase()).digest("hex");
}

export function generateRecoveryCodes(count = 10): string[] {
  return Array.from({ length: count }, () => {
    const raw = randomBytes(8).toString("hex").toUpperCase();
    return raw.match(/.{1,4}/g)!.join("-");
  });
}

export function createAdminStepUpToken(userId: string, now = Date.now()): string {
  const expiresAt = Math.floor(now / 1000) + STEP_UP_TTL_SECONDS;
  const payload = `${userId}.${expiresAt}`;
  const signature = createHmac("sha256", signingKey()).update(payload).digest("base64url");
  return `${payload}.${signature}`;
}

export function verifyAdminStepUpToken(token: string | undefined, userId: string, now = Date.now()): boolean {
  if (!token) return false;
  const parts = token.split(".");
  if (parts.length !== 3 || parts[0] !== userId) return false;
  const expiresAt = Number(parts[1]);
  if (!Number.isSafeInteger(expiresAt) || expiresAt <= Math.floor(now / 1000)) return false;
  const payload = `${parts[0]}.${parts[1]}`;
  const expected = createHmac("sha256", signingKey()).update(payload).digest();
  let supplied: Buffer;
  try { supplied = Buffer.from(parts[2], "base64url"); } catch { return false; }
  return supplied.length === expected.length && timingSafeEqual(supplied, expected);
}

export const ADMIN_STEP_UP_COOKIE = STEP_UP_COOKIE;
export const ADMIN_STEP_UP_MAX_AGE = STEP_UP_TTL_SECONDS;
