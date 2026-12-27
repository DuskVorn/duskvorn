export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { stripeV2Retrieve, verifyStripeSignature } from "@/lib/stripe-connect";

type StripeEvent = { id: string; type: string; data: { object: Record<string, any> } };
type StripeV2Account = { id: string; configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string } } } } }; requirements?: Record<string, unknown> };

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
    const obj = event.data.object;
    const isV2AccountEvent = event.type.startsWith("v2.core.account.");
    const v2Account = isV2AccountEvent && typeof obj.id === "string"
      ? await stripeV2Retrieve<StripeV2Account>("/core/accounts/" + encodeURIComponent(obj.id) + "?include[]=configuration.recipient&include[]=requirements")
      : null;
    await prisma.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });
      const paymentId = obj?.metadata?.marketplace_payment_id ?? obj?.client_reference_id;

      if (event.type === "account.updated" || (isV2AccountEvent && v2Account)) {
        const transfers = v2Account
          ? v2Account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status
          : obj.capabilities?.transfers;
        const transferStatus = transfers === "active" ? "ACTIVE"
          : transfers === "pending" ? "PENDING"
          : transfers === "inactive" ? "RESTRICTED"
          : transfers ? "RESTRICTED" : "PENDING";
        const isReady = transferStatus === "ACTIVE";
        await tx.stripeConnectedAccount.updateMany({
          where: { stripeAccountId: v2Account?.id ?? obj.id },
          data: {
            onboardingStatus: isReady ? "ACTIVE" : "PENDING",
            detailsSubmitted: isReady,
            payoutsEnabled: isReady,
            transfersCapability: transferStatus,
            requirementsDue: v2Account?.requirements ?? obj.requirements?.currently_due ?? [],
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
