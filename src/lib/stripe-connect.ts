import { createHmac, timingSafeEqual } from "node:crypto";

const STRIPE_API = "https://api.stripe.com/v1";
const STRIPE_V2_API = "https://api.stripe.com/v2";
export const STRIPE_V2_VERSION = "2026-12-16.endive";

function secret() {
  const value = process.env.STRIPE_SECRET_KEY;
  if (!value) throw new Error("STRIPE_SECRET_KEY is not configured");
  if (!/^sk_(test|live)_/.test(value)) throw new Error("Invalid Stripe secret key format");
  if (value.startsWith("sk_live_") && process.env.STRIPE_LIVE_PAYMENTS_ENABLED !== "true") {
    throw new Error("Live Stripe payments are disabled until explicitly approved");
  }
  return value;
}

export async function stripeRequest<T>(path: string, params: URLSearchParams, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret()}`,
    "Content-Type": "application/x-www-form-urlencoded",
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: "POST", headers, body: params,
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data?.error?.message === "string" ? data.error.message : "Stripe request failed";
    throw new Error(`Stripe API ${response.status}: ${message}`);
  }
  return data as T;
}

export function verifyStripeSignature(payload: string, signature: string | null): boolean {
  const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!webhookSecret || !signature) return false;
  const pieces = signature.split(",").map((part) => part.split("=", 2));
  const timestamp = pieces.find(([key]) => key === "t")?.[1];
  const signatures = pieces.filter(([key]) => key === "v1").map(([, value]) => value);
  if (!timestamp || !/^\d+$/.test(timestamp) || signatures.length === 0) return false;
  if (Math.abs(Date.now() / 1000 - Number(timestamp)) > 300) return false;
  const expected = createHmac("sha256", webhookSecret).update(`${timestamp}.${payload}`).digest("hex");
  return signatures.some((candidate) => {
    if (!/^[a-f0-9]{64}$/i.test(candidate)) return false;
    const a = Buffer.from(expected, "hex");
    const b = Buffer.from(candidate, "hex");
    return a.length === b.length && timingSafeEqual(a, b);
  });
}

export function platformCommission(amountMinor: number): number {
  const bps = Number(process.env.MARKETPLACE_COMMISSION_BPS ?? "500");
  if (!Number.isInteger(bps) || bps < 0 || bps > 3000) throw new Error("MARKETPLACE_COMMISSION_BPS must be an integer between 0 and 3000");
  return Math.floor((amountMinor * bps) / 10_000);
}


export async function stripeV2Request<T>(path: string, body: Record<string, unknown>, idempotencyKey?: string): Promise<T> {
  const headers: Record<string, string> = {
    Authorization: `Bearer ${secret()}`,
    "Content-Type": "application/json",
    "Stripe-Version": STRIPE_V2_VERSION,
  };
  if (idempotencyKey) headers["Idempotency-Key"] = idempotencyKey;
  const response = await fetch(`${STRIPE_V2_API}${path}`, {
    method: "POST", headers, body: JSON.stringify(body), cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data?.error?.message === "string" ? data.error.message : "Stripe request failed";
    throw new Error(`Stripe API ${response.status}: ${message}`);
  }
  return data as T;
}

export async function stripeV2Retrieve<T>(path: string): Promise<T> {
  const response = await fetch(`${STRIPE_V2_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret()}`, "Stripe-Version": STRIPE_V2_VERSION },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data?.error?.message === "string" ? data.error.message : "Stripe request failed";
    throw new Error(`Stripe API ${response.status}: ${message}`);
  }
  return data as T;
}

export async function stripeRetrieve<T>(path: string): Promise<T> {
  const response = await fetch(`${STRIPE_API}${path}`, {
    method: "GET",
    headers: { Authorization: `Bearer ${secret()}` },
    cache: "no-store",
  });
  const data = await response.json();
  if (!response.ok) {
    const message = typeof data?.error?.message === "string" ? data.error.message : "Stripe request failed";
    throw new Error(`Stripe API ${response.status}: ${message}`);
  }
  return data as T;
}


const ZERO_DECIMAL_CURRENCIES = new Set([
  "bif", "clp", "djf", "gnf", "jpy", "kmf", "krw", "mga",
  "pyg", "rwf", "ugx", "vnd", "vuv", "xaf", "xof", "xpf",
]);

// Stripe treats these currencies as three-decimal currencies. Treating them
// as two-decimal currencies silently charges 1/10 or 10x the intended amount.
const THREE_DECIMAL_CURRENCIES = new Set(["bhd", "jod", "kwd", "omr", "tnd"]);

export function currencyMinorMultiplier(currency: string): number | null {
  const normalized = currency.toLowerCase();
  if (!/^[a-z]{3}$/.test(normalized)) return null;
  if (ZERO_DECIMAL_CURRENCIES.has(normalized)) return 1;
  return THREE_DECIMAL_CURRENCIES.has(normalized) ? 1000 : 100;
}
