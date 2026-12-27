export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { verifyStripeSignature } from "@/lib/stripe-connect";

type StripeEvent = { id: string; type: string; data: { object: Record<string, any> } };

export async function POST(req: NextRequest) {
  const raw = await req.text();
  if (!verifyStripeSignature(raw, req.headers.get("stripe-signature"))) {
    return NextResponse.json({ error: "Invalid Stripe webhook signature." }, { status: 400 });
  }
  let event: StripeEvent;
  try {
    event = JSON.parse(raw) as StripeEvent;
    if (!event.id || !event.type || !event.data?.object) throw new Error("Missing event fields");
  } catch {
    return NextResponse.json({ error: "Invalid webhook payload." }, { status: 400 });
  }

  try {
    await prisma.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });
      const obj = event.data.object;
      const paymentId = obj?.metadata?.marketplace_payment_id ?? obj?.client_reference_id;

      if (event.type === "account.updated") {
        const transfers = obj.capabilities?.transfers;
        const transferStatus = transfers === "active" ? "ACTIVE"
          : transfers === "pending" ? "PENDING" : transfers ? "RESTRICTED" : "PENDING";
        await tx.stripeConnectedAccount.updateMany({
          where: { stripeAccountId: obj.id },
          data: {
            onboardingStatus: obj.details_submitted ? "ACTIVE" : "PENDING",
            detailsSubmitted: Boolean(obj.details_submitted),
            payoutsEnabled: Boolean(obj.payouts_enabled),
            transfersCapability: transferStatus,
            requirementsDue: obj.requirements?.currently_due ?? [],
            lastSyncedAt: new Date(),
          },
        });
      }

      if (typeof paymentId === "string" && [
        "checkout.session.completed", "checkout.session.async_payment_succeeded",
        "payment_intent.succeeded", "payment_intent.payment_failed",
        "checkout.session.expired", "charge.refunded", "charge.dispute.created",
      ].includes(event.type)) {
        const payment = await tx.marketplacePayment.findUnique({ where: { id: paymentId } });
        if (payment) {
          if ((event.type === "checkout.session.completed" && obj.payment_status === "paid") ||
              event.type === "checkout.session.async_payment_succeeded" ||
              event.type === "payment_intent.succeeded") {
            const pi = typeof obj.payment_intent === "string" ? obj.payment_intent
              : typeof obj.id === "string" && obj.id.startsWith("pi_") ? obj.id
              : obj.payment_intent?.id;
            const charge = typeof obj.latest_charge === "string" ? obj.latest_charge : obj.latest_charge?.id;
            await tx.marketplacePayment.update({
              where: { id: payment.id },
              data: {
                status: payment.status === "RELEASED" ? "RELEASED" : "PAID",
                stripePaymentIntentId: pi ?? payment.stripePaymentIntentId,
                stripeChargeId: charge ?? payment.stripeChargeId,
                paidAt: payment.paidAt ?? new Date(),
              },
            });
            if (payment.bookingId) await tx.marketplaceBooking.update({
              where: { id: payment.bookingId },
              data: { paymentStatus: "PAID", paidAt: payment.paidAt ?? new Date(), paymentProvider: "STRIPE" },
            });
          } else if (event.type === "payment_intent.payment_failed" && payment.status === "CHECKOUT_PENDING") {
            await tx.marketplacePayment.update({ where: { id: payment.id }, data: { status: "FAILED" } });
          } else if (event.type === "checkout.session.expired" && payment.status === "CHECKOUT_PENDING") {
            await tx.marketplacePayment.update({ where: { id: payment.id }, data: { status: "EXPIRED" } });
          } else if (event.type === "charge.refunded") {
            const refunded = Math.min(payment.amountMinor, Number(obj.amount_refunded) || 0);
            await tx.marketplacePayment.update({
              where: { id: payment.id },
              data: {
                refundedMinor: refunded,
                status: refunded >= payment.amountMinor ? "REFUNDED" : "PARTIALLY_REFUNDED",
                refundedAt: new Date(),
              },
            });
          } else if (event.type === "charge.dispute.created") {
            await tx.marketplacePayment.update({ where: { id: payment.id }, data: { status: "DISPUTED" } });
          }
        }
      }
    });
    return NextResponse.json({ received: true });
  } catch (error) {
    const duplicate = await prisma.stripeWebhookEvent.findUnique({ where: { id: event.id } }).catch(() => null);
    if (duplicate) return NextResponse.json({ received: true, duplicate: true });
    console.error("Stripe webhook processing failed:", error);
    return NextResponse.json({ error: "Webhook processing failed; Stripe may retry." }, { status: 500 });
  }
}
