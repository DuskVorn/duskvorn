export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyStripeSignature } from "@/lib/stripe-connect";

type StripeEvent = { id: string; type: string; data: { object: any } };

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"))) {
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }
  let event: StripeEvent;
  try { event = JSON.parse(raw) as StripeEvent; }
  catch { return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 }); }

  try {
    const alreadyProcessed = await prisma.stripeWebhookEvent.findUnique({ where: { id: event.id } });
    if (alreadyProcessed) return NextResponse.json({ received: true, duplicate: true });

    const obj = event.data.object;
    const paymentId = obj?.metadata?.marketplace_payment_id ?? obj?.client_reference_id;
    if (typeof paymentId === "string") {
      if (event.type === "checkout.session.completed" && obj.payment_status === "paid") {
        const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
        const payment = await prisma.marketplacePayment.update({
          where: { id: paymentId },
          data: { status: "PAID", stripePaymentIntentId: pi ?? undefined, paidAt: new Date() },
          select: { bookingId: true },
        });
        if (payment.bookingId) await prisma.marketplaceBooking.update({
          where: { id: payment.bookingId }, data: { paymentStatus: "PAID", paidAt: new Date(), paymentProvider: "STRIPE" },
        });
      } else if (event.type === "checkout.session.async_payment_succeeded") {
        const pi = typeof obj.payment_intent === "string" ? obj.payment_intent : obj.payment_intent?.id;
        await prisma.marketplacePayment.updateMany({
          where: { id: paymentId, status: { in: ["CHECKOUT_PENDING", "PAID"] } },
          data: { status: "PAID", stripePaymentIntentId: pi ?? undefined, paidAt: new Date() },
        });
      } else if (event.type === "payment_intent.succeeded") {
        const latestCharge = typeof obj.latest_charge === "string" ? obj.latest_charge : obj.latest_charge?.id;
        const payment = await prisma.marketplacePayment.update({
          where: { id: paymentId },
          data: { status: "PAID", stripePaymentIntentId: obj.id, stripeChargeId: latestCharge ?? undefined, paidAt: new Date() },
          select: { bookingId: true },
        });
        if (payment.bookingId) await prisma.marketplaceBooking.update({
          where: { id: payment.bookingId }, data: { paymentStatus: "PAID", paidAt: new Date(), paymentProvider: "STRIPE" },
        });
      } else if (event.type === "payment_intent.payment_failed") {
        await prisma.marketplacePayment.updateMany({
          where: { id: paymentId, status: "CHECKOUT_PENDING" },
          data: { status: "FAILED" },
        });
      }
    }

    if (event.type === "account.updated") {
      const accountId = obj.id;
      const transfers = obj.capabilities?.transfers;
      const status = transfers === "active" ? "ACTIVE" : transfers === "pending" ? "PENDING" : transfers ? "RESTRICTED" : "PENDING";
      await prisma.stripeConnectedAccount.updateMany({
        where: { stripeAccountId: accountId },
        data: {
          onboardingStatus: obj.details_submitted ? "ACTIVE" : "PENDING",
          detailsSubmitted: Boolean(obj.details_submitted),
          payoutsEnabled: Boolean(obj.payouts_enabled),
          transfersCapability: status,
          requirementsDue: obj.requirements?.currently_due ?? [],
          lastSyncedAt: new Date(),
        },
      });
    }

    await prisma.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });
    return NextResponse.json({ received: true });
  } catch (error) {
    console.error("Stripe webhook processing failed:", error);
    return NextResponse.json({ error: "Webhook processing failed; Stripe may retry." }, { status: 500 });
  }
}
