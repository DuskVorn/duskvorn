import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

const BASE32_ALPHABET = "ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";
const STEP_SECONDS = 30;
const DEFAULT_DIGITS = 6;

function encodeBase32(bytes: Buffer): string {
  let bits = 0;
  let value = 0;
  let output = "";
  for (let index = 0; index < bytes.length; index += 1) {
    value = (value << 8) | bytes[index];
    bits += 8;
    while (bits >= 5) {
      output += BASE32_ALPHABET[(value >>> (bits - 5)) & 31];
      bits -= 5;
    }
  }
  if (bits > 0) output += BASE32_ALPHABET[(value << (5 - bits)) & 31];
  return output;
}

function decodeBase32(secret: string): Buffer | null {
  const normalized = secret.toUpperCase().replace(/=+$/, "");
  if (!normalized || !/^[A-Z2-7]+$/.test(normalized)) return null;

  let bits = 0;
  let value = 0;
  const bytes: number[] = [];
  for (const char of normalized) {
    value = (value << 5) | BASE32_ALPHABET.indexOf(char);
    bits += 5;
    if (bits >= 8) {
      bytes.push((value >>> (bits - 8)) & 255);
      bits -= 8;
    }
  }
  return Buffer.from(bytes);
}

/** Generate a 160-bit Base32 secret. Store it encrypted at rest; never log it. */
export function generateTotpSecret(): string {
  return encodeBase32(randomBytes(20));
}

function hotp(secret: Buffer, counter: number, digits: number): string {
  const message = Buffer.alloc(8);
  message.writeBigUInt64BE(BigInt(counter));
  const digest = createHmac("sha1", secret).update(message).digest();
  const offset = digest[digest.length - 1] & 0x0f;
  const binary =
    ((digest[offset] & 0x7f) << 24) |
    ((digest[offset + 1] & 0xff) << 16) |
    ((digest[offset + 2] & 0xff) << 8) |
    (digest[offset + 3] & 0xff);
  return String(binary % 10 ** digits).padStart(digits, "0");
}

/** RFC 6238 TOTP. Exposed for deterministic tests and provisioning checks. */
export function generateTotpCode(
  base32Secret: string,
  timestampMs = Date.now(),
  digits = DEFAULT_DIGITS
): string | null {
  const secret = decodeBase32(base32Secret);
  if (!secret || !Number.isInteger(digits) || digits < 6 || digits > 8) return null;
  const counter = Math.floor(timestampMs / 1000 / STEP_SECONDS);
  if (!Number.isSafeInteger(counter) || counter < 0) return null;
  return hotp(secret, counter, digits);
}

/**
 * Verify a six-digit TOTP with a one-step clock-skew allowance.
 * Reject malformed input before doing any secret-dependent comparison.
 */
export function verifyTotpCode(
  base32Secret: string,
  code: string,
  timestampMs = Date.now(),
  window = 1
): boolean {
  if (!/^\d{6}$/.test(code) || !Number.isInteger(window) || window < 0 || window > 2) {
    return false;
  }
  const secret = decodeBase32(base32Secret);
  if (!secret) return false;

  const currentCounter = Math.floor(timestampMs / 1000 / STEP_SECONDS);
  if (!Number.isSafeInteger(currentCounter) || currentCounter < 0) return false;
  const supplied = Buffer.from(code, "ascii");

  for (let offset = -window; offset <= window; offset += 1) {
    const counter = currentCounter + offset;
    if (counter < 0) continue;
    const expected = Buffer.from(hotp(secret, counter, 6), "ascii");
    if (timingSafeEqual(expected, supplied)) return true;
  }
  return false;
}

/** URI for standard authenticator apps. The caller must show it only during enrollment. */
export function buildTotpProvisioningUri(
  base32Secret: string,
  accountName: string,
  issuer = "DuskVorn"
): string {
  if (!decodeBase32(base32Secret)) throw new Error("Invalid TOTP secret");
  const label = encodeURIComponent(`${issuer}:${accountName}`);
  const params = new URLSearchParams({
    secret: base32Secret,
    issuer,
    algorithm: "SHA1",
    digits: String(DEFAULT_DIGITS),
    period: String(STEP_SECONDS),
  });
  return `otpauth://totp/${label}?${params.toString()}`;
}
