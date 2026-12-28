import { afterEach, describe, expect, it, vi } from "vitest";
import { createHmac } from "node:crypto";
import {
  currencyMinorMultiplier,
  platformCommission,
  verifyStripeSignature,
  stripeRequest,
} from "@/lib/stripe-connect";

const originalWebhookSecret = process.env.STRIPE_WEBHOOK_SECRET;
const originalCommission = process.env.MARKETPLACE_COMMISSION_BPS;
const originalStripeSecret = process.env.STRIPE_SECRET_KEY;
const originalLiveEnabled = process.env.STRIPE_LIVE_PAYMENTS_ENABLED;

afterEach(() => {
  if (originalWebhookSecret === undefined) delete process.env.STRIPE_WEBHOOK_SECRET;
  else process.env.STRIPE_WEBHOOK_SECRET = originalWebhookSecret;

  if (originalCommission === undefined) delete process.env.MARKETPLACE_COMMISSION_BPS;
  else process.env.MARKETPLACE_COMMISSION_BPS = originalCommission;
  if (originalStripeSecret === undefined) delete process.env.STRIPE_SECRET_KEY;
  else process.env.STRIPE_SECRET_KEY = originalStripeSecret;
  if (originalLiveEnabled === undefined) delete process.env.STRIPE_LIVE_PAYMENTS_ENABLED;
  else process.env.STRIPE_LIVE_PAYMENTS_ENABLED = originalLiveEnabled;
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe("Stripe currency minor-unit conversion", () => {
  it("uses zero decimal units for zero-decimal currencies", () => {
    expect(currencyMinorMultiplier("JPY")).toBe(1);
    expect(currencyMinorMultiplier("clp")).toBe(1);
  });

  it("uses two decimal units for common currencies", () => {
    expect(currencyMinorMultiplier("CHF")).toBe(100);
    expect(currencyMinorMultiplier("eur")).toBe(100);
    expect(currencyMinorMultiplier("USD")).toBe(100);
  });

  it("uses three decimal units for Stripe three-decimal currencies", () => {
    for (const currency of ["BHD", "JOD", "KWD", "OMR", "TND"]) {
      expect(currencyMinorMultiplier(currency), currency).toBe(1000);
    }
  });

  it("rejects malformed currency codes", () => {
    expect(currencyMinorMultiplier("US")).toBeNull();
    expect(currencyMinorMultiplier("USDD")).toBeNull();
    expect(currencyMinorMultiplier("1$D")).toBeNull();
  });
});

describe("Stripe platform commission", () => {
  it("calculates the default 5 percent fee in integer minor units", () => {
    delete process.env.MARKETPLACE_COMMISSION_BPS;
    expect(platformCommission(10_001)).toBe(500);
  });

  it("uses a configured basis-point rate and rounds down", () => {
    process.env.MARKETPLACE_COMMISSION_BPS = "750";
    expect(platformCommission(999)).toBe(74);
  });

  it("rejects an invalid commission configuration", () => {
    process.env.MARKETPLACE_COMMISSION_BPS = "3001";
    expect(() => platformCommission(1000)).toThrow(/between 0 and 3000/);
  });
});

describe("Stripe webhook signature verification", () => {
  it("accepts a valid timestamped HMAC signature", () => {
    const secret = "whsec_test_only";
    const timestamp = String(Math.floor(Date.now() / 1000));
    const payload = JSON.stringify({ id: "evt_test", type: "checkout.session.completed" });
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");

    expect(verifyStripeSignature(payload, `t=${timestamp},v1=${signature}`)).toBe(true);
  });

  it("rejects a missing secret, missing signature and malformed signature", () => {
    delete process.env.STRIPE_WEBHOOK_SECRET;
    expect(verifyStripeSignature("{}", "t=1,v1=abc")).toBe(false);
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_only";
    expect(verifyStripeSignature("{}", null)).toBe(false);
    expect(verifyStripeSignature("{}", "not-a-signature")).toBe(false);
  });

  it("rejects signatures outside the five-minute tolerance", () => {
    const secret = "whsec_test_only";
    const timestamp = String(Math.floor(Date.now() / 1000) - 600);
    const payload = "{}";
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const signature = createHmac("sha256", secret).update(`${timestamp}.${payload}`).digest("hex");

    expect(verifyStripeSignature(payload, `t=${timestamp},v1=${signature}`)).toBe(false);
  });

  it("rejects a signature for a different payload", () => {
    const secret = "whsec_test_only";
    const timestamp = String(Math.floor(Date.now() / 1000));
    process.env.STRIPE_WEBHOOK_SECRET = secret;
    const signature = createHmac("sha256", secret).update(`${timestamp}.{{}}`).digest("hex");

    expect(verifyStripeSignature("{}", `t=${timestamp},v1=${signature}`)).toBe(false);
  });
});


describe("Stripe live-mode safety gate", () => {
  it("rejects live keys unless live payments are explicitly enabled", async () => {
    process.env.STRIPE_SECRET_KEY = "sk_live_test_placeholder";
    delete process.env.STRIPE_LIVE_PAYMENTS_ENABLED;
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);

    await expect(stripeRequest("/checkout/sessions", new URLSearchParams())).rejects.toThrow(
      /Live Stripe payments are disabled/
    );
    expect(fetchMock).not.toHaveBeenCalled();
  });
});
