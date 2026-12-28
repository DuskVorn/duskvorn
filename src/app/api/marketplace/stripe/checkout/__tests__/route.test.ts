import { beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";

const mocks = vi.hoisted(() => ({
  requireActiveUser: vi.fn(),
  listingFindFirst: vi.fn(),
  bookingFindFirst: vi.fn(),
  paymentFindUnique: vi.fn(),
  paymentCreate: vi.fn(),
  paymentUpdate: vi.fn(),
  stripeRequest: vi.fn(),
  stripeRetrieve: vi.fn(),
}));

vi.mock("@/lib/auth-guards", () => ({ requireActiveUser: mocks.requireActiveUser }));
vi.mock("@/lib/db", () => ({
  prisma: {
    listing: { findFirst: mocks.listingFindFirst },
    marketplaceBooking: { findFirst: mocks.bookingFindFirst },
    marketplacePayment: {
      findUnique: mocks.paymentFindUnique,
      create: mocks.paymentCreate,
      update: mocks.paymentUpdate,
    },
  },
}));
vi.mock("@/lib/stripe-connect", () => ({
  currencyMinorMultiplier: (currency: string) => currency === "chf" ? 100 : null,
  platformCommission: (amountMinor: number) => Math.floor(amountMinor * 0.05),
  stripeRequest: mocks.stripeRequest,
  stripeRetrieve: mocks.stripeRetrieve,
}));

import { POST } from "../route";

const checkoutUrl = "https://checkout.stripe.com/c/pay/cs_test_123";
const payment = {
  id: "payment-1",
  buyerId: "buyer-1",
  listingId: "listing-1",
  bookingId: null,
  status: "CHECKOUT_PENDING",
  stripeCheckoutSessionId: null,
};

function request(body: unknown, idempotencyKey = "marketplace-checkout-key-0001") {
  return new NextRequest("https://duskvorn.com/api/marketplace/stripe/checkout", {
    method: "POST",
    headers: { "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
    body: JSON.stringify(body),
  });
}

function activeListing() {
  return {
    id: "listing-1",
    title: "Premium vehicle",
    status: "ACTIVE",
    sellerId: "seller-1",
    price: 100,
    currency: "CHF",
    priceOnRequest: false,
    seller: {
      id: "seller-1",
      stripeConnectedAccount: {
        onboardingStatus: "ACTIVE",
        transfersCapability: "ACTIVE",
        payoutsEnabled: true,
        stripeAccountId: "acct_test_123",
      },
    },
  };
}

describe("POST /api/marketplace/stripe/checkout", () => {
  const originalAppUrl = process.env.APP_URL;

  beforeEach(() => {
    vi.clearAllMocks();
    process.env.APP_URL = "https://duskvorn.com";
    mocks.requireActiveUser.mockResolvedValue({ ok: true, userId: "buyer-1" });
    mocks.listingFindFirst.mockResolvedValue(activeListing());
    mocks.paymentFindUnique.mockResolvedValue(null);
    mocks.paymentCreate.mockResolvedValue(payment);
    mocks.paymentUpdate.mockResolvedValue({ ...payment, stripeCheckoutSessionId: "cs_test_123" });
    mocks.stripeRequest.mockResolvedValue({ id: "cs_test_123", url: checkoutUrl });
    mocks.stripeRetrieve.mockResolvedValue({ id: "cs_test_123", url: checkoutUrl });
  });

  afterEach(() => {
    if (originalAppUrl === undefined) delete process.env.APP_URL;
    else process.env.APP_URL = originalAppUrl;
  });

  it("creates a server-priced Checkout Session and persists its session ID", async () => {
    const response = await POST(request({ listingId: "listing-1" }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.checkoutUrl).toBe(checkoutUrl);
    expect(body.paymentId).toBe(payment.id);
    expect(mocks.paymentCreate).toHaveBeenCalledWith({
      data: expect.objectContaining({
        listingId: "listing-1",
        buyerId: "buyer-1",
        sellerId: "seller-1",
        currency: "chf",
        amountMinor: 10_000,
        commissionMinor: 500,
        sellerNetMinor: 9_500,
        idempotencyKey: "marketplace-checkout-key-0001",
        status: "CHECKOUT_PENDING",
      }),
    });
    expect(mocks.stripeRequest).toHaveBeenCalledWith(
      "/checkout/sessions",
      expect.any(URLSearchParams),
      `checkout-${payment.id}`
    );
    expect(mocks.paymentUpdate).toHaveBeenCalledWith({
      where: { id: payment.id },
      data: { stripeCheckoutSessionId: "cs_test_123" },
    });
  });

  it("reuses the canonical payment row after a concurrent idempotency-key insert race", async () => {
    const uniqueConflict = Object.assign(new Error("unique key conflict"), { code: "P2002" });
    mocks.paymentCreate.mockRejectedValue(uniqueConflict);
    mocks.paymentFindUnique
      .mockResolvedValueOnce(null)
      .mockResolvedValueOnce(payment);

    const response = await POST(request({ listingId: "listing-1" }));
    const body = await response.json();

    expect(response.status).toBe(201);
    expect(body.paymentId).toBe(payment.id);
    expect(mocks.paymentFindUnique).toHaveBeenCalledTimes(2);
    expect(mocks.stripeRequest).toHaveBeenCalledTimes(1);
  });

  it("returns the existing Checkout URL for an idempotent replay", async () => {
    mocks.paymentFindUnique.mockResolvedValue({
      ...payment,
      stripeCheckoutSessionId: "cs_test_123",
    });

    const response = await POST(request({ listingId: "listing-1" }));
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.checkoutUrl).toBe(checkoutUrl);
    expect(mocks.stripeRetrieve).toHaveBeenCalledWith("/checkout/sessions/cs_test_123");
    expect(mocks.paymentCreate).not.toHaveBeenCalled();
    expect(mocks.stripeRequest).not.toHaveBeenCalled();
  });

  it("rejects checkout when the seller has not activated Stripe transfers", async () => {
    mocks.listingFindFirst.mockResolvedValue({
      ...activeListing(),
      seller: { id: "seller-1", stripeConnectedAccount: null },
    });

    const response = await POST(request({ listingId: "listing-1" }));

    expect(response.status).toBe(409);
    expect(mocks.paymentCreate).not.toHaveBeenCalled();
    expect(mocks.stripeRequest).not.toHaveBeenCalled();
  });

  it("rejects a buyer attempting to purchase their own listing", async () => {
    mocks.listingFindFirst.mockResolvedValue({ ...activeListing(), sellerId: "buyer-1" });

    const response = await POST(request({ listingId: "listing-1" }));

    expect(response.status).toBe(400);
    expect(mocks.paymentCreate).not.toHaveBeenCalled();
    expect(mocks.stripeRequest).not.toHaveBeenCalled();
  });

  it("requires an idempotency key before any payment work", async () => {
    const response = await POST(request({ listingId: "listing-1" }, ""));

    expect(response.status).toBe(400);
    expect(mocks.listingFindFirst).not.toHaveBeenCalled();
    expect(mocks.paymentCreate).not.toHaveBeenCalled();
  });
});
