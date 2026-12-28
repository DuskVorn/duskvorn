export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { stripeRetrieve, stripeV2Retrieve, verifyStripeSignature } from "@/lib/stripe-connect";
import { applyVerifiedPayment } from "@/lib/subscriptions";
import { invalidateUserAuthState } from "@/lib/auth-state";
import { getPlanPrice } from "@/lib/subscriptions";

type StripeEvent = { id: string; type: string; data: { object: Record<string, any> } };
type StripeV2Account = { id: string; configuration?: { recipient?: { capabilities?: { stripe_balance?: { stripe_transfers?: { status?: string } } } } }; requirements?: Record<string, unknown> };
type StripeRecurringSubscription = { id: string; customer: string; status: string; metadata?: Record<string, string>; cancel_at_period_end?: boolean };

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

  let subscriptionUserId: string | null = null;
  try {
    const obj = event.data.object;
    const isV2AccountEvent = event.type.startsWith("v2.core.account.");
    const v2Account = isV2AccountEvent && typeof obj.id === "string"
      ? await stripeV2Retrieve<StripeV2Account>("/core/accounts/" + encodeURIComponent(obj.id) + "?include[]=configuration.recipient&include[]=requirements")
      : null;
    const invoiceSubscriptionId = event.type === "invoice.paid"
      ? (typeof obj.subscription === "string" ? obj.subscription
        : typeof obj.parent?.subscription_details?.subscription === "string" ? obj.parent.subscription_details.subscription
        : null)
      : null;
    const recurringSubscription = invoiceSubscriptionId
      ? await stripeRetrieve<StripeRecurringSubscription>("/subscriptions/" + encodeURIComponent(invoiceSubscriptionId))
      : null;
    await prisma.$transaction(async (tx) => {
      await tx.stripeWebhookEvent.create({ data: { id: event.id, type: event.type } });
      const paymentId = obj?.metadata?.marketplace_payment_id ?? obj?.client_reference_id;
      const isDisputeEvent = event.type.startsWith("charge.dispute.");
      const disputePayment = isDisputeEvent && !paymentId
        ? await tx.marketplacePayment.findFirst({
            where: {
              OR: [
                ...(typeof obj.payment_intent === "string" ? [{ stripePaymentIntentId: obj.payment_intent }] : []),
                ...(typeof obj.charge === "string" ? [{ stripeChargeId: obj.charge }] : []),
              ],
            },
            select: { id: true },
          })
        : null;
      const resolvedPaymentId = typeof paymentId === "string" ? paymentId : disputePayment?.id;

      // A paid recurring invoice is the sole source of truth for subscription
      // entitlement. Checkout redirects never grant or renew a paid plan.
      if (event.type === "invoice.paid" && recurringSubscription && typeof obj.id === "string") {
        const metadata = recurringSubscription.metadata ?? {};
        const userId = metadata.duskvorn_user_id;
        const plan = metadata.plan;
        const interval = metadata.billing_interval;
        const amountMinor = Number(metadata.amount_minor);
        const paidMinor = Number(obj.amount_paid);
        const currency = typeof obj.currency === "string" ? obj.currency.toLowerCase() : "";
        const expectedCurrency = typeof metadata.currency === "string" ? metadata.currency.toLowerCase() : "";
        if (!userId || !["pro", "business", "enterprise"].includes(plan) ||
            !["monthly", "yearly"].includes(interval) ||
            !Number.isSafeInteger(amountMinor) || amountMinor !== paidMinor ||
            currency !== expectedCurrency || currency !== "usd" ||
            Math.round(getPlanPrice(plan, interval as "monthly" | "yearly") * 100) !== paidMinor ||
            typeof obj.customer !== "string" || obj.customer !== recurringSubscription.customer) {
          throw new Error("Recurring Stripe invoice does not match the authorized DuskVorn plan and amount.");
        }
        const customer = await tx.stripeCustomer.findUnique({ where: { userId }, select: { stripeCustomerId: true } });
        if (!customer || customer.stripeCustomerId !== recurringSubscription.customer) {
          throw new Error("Recurring Stripe invoice customer does not match the DuskVorn account.");
        }
        const settlement = await applyVerifiedPayment(tx, {
          userId,
          plan: plan as "pro" | "business" | "enterprise",
          billingInterval: interval === "yearly" ? "YEARLY" : "MONTHLY",
          amount: (paidMinor / 100).toFixed(2),
          currency: "USD",
          paymentMethod: "stripe",
          source: { type: "stripe_invoice", invoiceId: obj.id },
          stripeSubscriptionId: recurringSubscription.id,
          autoRenew: recurringSubscription.status === "active" && recurringSubscription.cancel_at_period_end !== true,
        });
        if (!settlement.duplicate) subscriptionUserId = userId;
      }

      if ((event.type === "customer.subscription.updated" || event.type === "customer.subscription.deleted") &&
          typeof obj.id === "string") {
        const activeAutoRenew = event.type !== "customer.subscription.deleted" &&
          obj.status === "active" && obj.cancel_at_period_end !== true;
        await tx.subscription.updateMany({
          where: { stripeSubscriptionId: obj.id },
          data: { autoRenew: activeAutoRenew },
        });
      }

      // Legacy one-time checkout support remains for any already-created sessions;
      // The existing Subscription lifecycle remains the sole entitlement authority.
      if (
        (event.type === "checkout.session.completed" && obj.payment_status === "paid" ||
          event.type === "checkout.session.async_payment_succeeded") &&
        obj.mode === "payment" &&
        obj.metadata?.purpose === "subscription" &&
        typeof obj.id === "string" &&
        typeof obj.metadata?.duskvorn_user_id === "string" &&
        ["pro", "business", "enterprise"].includes(obj.metadata?.plan) &&
        ["monthly", "yearly"].includes(obj.metadata?.billing_interval)
      ) {
        const userId = obj.metadata.duskvorn_user_id as string;
        const plan = obj.metadata.plan as "pro" | "business" | "enterprise";
        const billingInterval = obj.metadata.billing_interval === "yearly" ? "YEARLY" : "MONTHLY";
        const amountMinor = Number(obj.metadata.amount_minor);
        const paidMinor = Number(obj.amount_total);
        const currency = typeof obj.currency === "string" ? obj.currency.toLowerCase() : "";
        const expectedCurrency = typeof obj.metadata.currency === "string" ? obj.metadata.currency.toLowerCase() : "";
        if (!Number.isSafeInteger(amountMinor) || amountMinor <= 0 ||
            paidMinor !== amountMinor || currency !== expectedCurrency || currency !== "usd") {
          throw new Error("Stripe subscription amount or currency does not match the server checkout record.");
        }
        const settlement = await applyVerifiedPayment(tx, {
          userId,
          plan,
          billingInterval,
          amount: (paidMinor / 100).toFixed(2),
          currency: "USD",
          paymentMethod: "stripe",
          source: { type: "stripe_checkout", sessionId: obj.id },
        });
        if (!settlement.duplicate) subscriptionUserId = userId;
      }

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

      if (typeof resolvedPaymentId === "string" && [
        "checkout.session.completed", "checkout.session.async_payment_succeeded",
        "payment_intent.succeeded", "payment_intent.payment_failed",
        "checkout.session.expired", "charge.refunded", "charge.dispute.created",
        "charge.dispute.updated", "charge.dispute.closed",
      ].includes(event.type)) {
        const payment = await tx.marketplacePayment.findUnique({ where: { id: resolvedPaymentId } });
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
          } else if (event.type === "charge.dispute.created" || event.type === "charge.dispute.updated") {
            // Keep the payment blocked while Stripe reports an active dispute.
            await tx.marketplacePayment.update({
              where: { id: payment.id },
              data: { status: "DISPUTED" },
            });
          } else if (event.type === "charge.dispute.closed") {
            // Stripe's final outcome is authoritative for the local payment state.
            const won = obj.status === "won";
            const lost = obj.status === "lost";
            if (won || lost) {
              await tx.marketplacePayment.update({
                where: { id: payment.id },
                data: {
                  // A lost dispute is a chargeback, not a refund. Keep it
                  // distinct in the payment ledger and never fabricate a refund total.
                  status: lost ? "DISPUTE_LOST" : (payment.stripeTransferId ? "RELEASED" : "PAID"),
                },
              });
            }
          }
        }
      }
    });
    if (subscriptionUserId) invalidateUserAuthState(subscriptionUserId);
    return NextResponse.json({ received: true });
  } catch (error) {
    const duplicate = await prisma.stripeWebhookEvent.findUnique({ where: { id: event.id } }).catch(() => null);
    if (duplicate) return NextResponse.json({ received: true, duplicate: true });
    console.error("Stripe webhook processing failed:", error);
    return NextResponse.json({ error: "Webhook processing failed; Stripe may retry." }, { status: 500 });
  }
}
