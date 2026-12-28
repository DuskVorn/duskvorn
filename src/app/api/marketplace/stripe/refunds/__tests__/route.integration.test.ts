import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { randomUUID } from "crypto";

const { requireAdmin, stripeRequest } = vi.hoisted(() => ({
  requireAdmin: vi.fn(),
  stripeRequest: vi.fn(),
}));

vi.mock("@/lib/auth-guards", () => ({ requireAdmin }));
vi.mock("@/lib/stripe-connect", () => ({ stripeRequest }));

import { prisma } from "@/lib/db";
import { POST } from "../route";

const hasRealDatabaseUrl = !!process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("...");
const key = () => `refund-test-${randomUUID()}`;

function call(paymentId: string, idempotencyKey: string, amountMinor?: number) {
  return POST(new NextRequest("https://www.duskvorn.com/api/marketplace/stripe/refunds", {
    method: "POST",
    headers: { "content-type": "application/json", "idempotency-key": idempotencyKey },
    body: JSON.stringify({ paymentId, ...(amountMinor === undefined ? {} : { amountMinor }) }),
  }));
}

describe.skipIf(!hasRealDatabaseUrl)("Marketplace Stripe refunds (Postgres idempotency integration)", () => {
  const suffix = randomUUID().replace(/-/g, "").slice(0, 10);
  const userIds: string[] = [];
  const listingIds: string[] = [];
  const paymentIds: string[] = [];

  async function createPayment(amountMinor = 10_000) {
    const buyer = await prisma.user.create({
      data: { email: `buyer-${suffix}-${userIds.length}@refundtest.example`, username: `buyer${suffix}${userIds.length}`.slice(0, 30), password: "x" },
    });
    userIds.push(buyer.id);
    const seller = await prisma.user.create({
      data: { email: `seller-${suffix}-${userIds.length}@refundtest.example`, username: `seller${suffix}${userIds.length}`.slice(0, 30), password: "x" },
    });
    userIds.push(seller.id);
    const listing = await prisma.listing.create({
      data: { sellerId: seller.id, category: "OTHER_LUXURY", title: "Refund test listing", description: "Integration fixture", price: amountMinor / 100, currency: "USD", status: "ACTIVE" },
    });
    listingIds.push(listing.id);
    const payment = await prisma.marketplacePayment.create({
      data: {
        listingId: listing.id, buyerId: buyer.id, sellerId: seller.id,
        status: "PAID", currency: "usd", amountMinor,
        commissionMinor: 500, sellerNetMinor: amountMinor - 500,
        stripeChargeId: `ch_test_${randomUUID().replace(/-/g, "")}`,
        idempotencyKey: `checkout-${randomUUID()}`,
      },
    });
    paymentIds.push(payment.id);
    return payment;
  }

  beforeAll(() => {
    requireAdmin.mockResolvedValue({ ok: true, userId: "refund-test-admin" });
    stripeRequest.mockImplementation(async (_path: string, params: URLSearchParams, providerKey: string) => ({
      id: `re_${providerKey.slice(-20)}`,
      status: "succeeded",
      amount: Number(params.get("amount")),
    }));
  });

  afterAll(async () => {
    await prisma.marketplaceRefund.deleteMany({ where: { paymentId: { in: paymentIds } } });
    await prisma.marketplacePayment.deleteMany({ where: { id: { in: paymentIds } } });
    await prisma.listing.deleteMany({ where: { id: { in: listingIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("requires an idempotency key", async () => {
    const payment = await createPayment();
    const response = await POST(new NextRequest("https://www.duskvorn.com/api/marketplace/stripe/refunds", {
      method: "POST", body: JSON.stringify({ paymentId: payment.id }),
    }));
    expect(response.status).toBe(400);
    expect(stripeRequest).not.toHaveBeenCalled();
  });

  it("returns the same refund for a repeated request key without double accounting", async () => {
    const payment = await createPayment();
    const requestKey = key();
    const first = await call(payment.id, requestKey, 2_500);
    const replay = await call(payment.id, requestKey, 2_500);
    expect(first.status).toBe(200);
    expect(replay.status).toBe(200);
    expect((await replay.json()).duplicate).toBe(true);
    expect(stripeRequest).toHaveBeenCalledTimes(1);
    const finalPayment = await prisma.marketplacePayment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(finalPayment.refundedMinor).toBe(2_500);
    expect(await prisma.marketplaceRefund.count({ where: { paymentId: payment.id } })).toBe(1);
  });

  it("serializes concurrent partial refunds and never reserves more than the captured amount", async () => {
    const payment = await createPayment();
    const [a, b] = await Promise.all([
      call(payment.id, key(), 7_000),
      call(payment.id, key(), 7_000),
    ]);
    expect([a.status, b.status].sort()).toEqual([200, 409]);
    const finalPayment = await prisma.marketplacePayment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(finalPayment.refundedMinor).toBe(7_000);
    const ledger = await prisma.marketplaceRefund.aggregate({
      where: { paymentId: payment.id, status: { in: ["PENDING", "SUCCEEDED"] } },
      _sum: { amountMinor: true },
    });
    expect(ledger._sum.amountMinor).toBeLessThanOrEqual(payment.amountMinor);
  });

  it("retries an ambiguous Stripe failure with the same provider idempotency key", async () => {
    const payment = await createPayment();
    const requestKey = key();
    stripeRequest.mockRejectedValueOnce(new Error("simulated network timeout"));
    const first = await call(payment.id, requestKey, 1_500);
    expect(first.status).toBe(202);
    const second = await call(payment.id, requestKey, 1_500);
    expect(second.status).toBe(200);
    const calls = stripeRequest.mock.calls.filter((args: unknown[]) => args[0] === "/refunds");
    expect(calls[calls.length - 1][2]).toBe(calls[calls.length - 2][2]);
    const finalPayment = await prisma.marketplacePayment.findUniqueOrThrow({ where: { id: payment.id } });
    expect(finalPayment.refundedMinor).toBe(1_500);
  });

  it("rejects reuse of one request key with a different amount", async () => {
    const payment = await createPayment();
    const requestKey = key();
    expect((await call(payment.id, requestKey, 1_000)).status).toBe(200);
    expect((await call(payment.id, requestKey, 2_000)).status).toBe(409);
  });
});
