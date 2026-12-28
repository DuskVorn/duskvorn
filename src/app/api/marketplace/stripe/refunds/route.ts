export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeRefund = { id: string; status: string; amount: number };

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const requestKey = req.headers.get("idempotency-key")?.trim();
  if (!requestKey || requestKey.length < 16 || requestKey.length > 128) {
    return NextResponse.json({ error: "A 16–128 character Idempotency-Key header is required." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId : "";
    const amountMinor = body?.amountMinor === undefined ? undefined : Number(body.amountMinor);
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 250) : "Marketplace refund";
    if (!paymentId || (amountMinor !== undefined && (!Number.isSafeInteger(amountMinor) || amountMinor < 1))) {
      return NextResponse.json({ error: "Provide paymentId and an optional positive integer amountMinor." }, { status: 400 });
    }

    // Serialize reservations per payment. Pending refunds reserve capacity too,
    // so concurrent admins cannot over-refund while Stripe is processing.
    const reservation = await prisma.$transaction(async (tx) => {
      await tx.$queryRaw`SELECT "id" FROM "MarketplacePayment" WHERE "id" = ${paymentId} FOR UPDATE`;
      const payment = await tx.marketplacePayment.findUnique({ where: { id: paymentId } });
      if (!payment || !payment.stripeChargeId ||
          !["PAID", "RELEASED", "PARTIALLY_REFUNDED"].includes(payment.status)) {
        return { error: "This payment is not refundable." as const, status: 409 };
      }

      const existing = await tx.marketplaceRefund.findUnique({
        where: { paymentId_idempotencyKey: { paymentId, idempotencyKey: requestKey } },
      });
      if (existing) {
        if (amountMinor !== undefined && amountMinor !== existing.amountMinor) {
          return { error: "Idempotency key was already used with a different refund amount." as const, status: 409 };
        }
        return { payment, refund: existing, replay: true as const };
      }

      const pending = await tx.marketplaceRefund.aggregate({
        where: { paymentId, status: "PENDING" },
        _sum: { amountMinor: true },
      });
      const reservedMinor = payment.refundedMinor + (pending._sum.amountMinor ?? 0);
      const refundAmount = amountMinor ?? payment.amountMinor - reservedMinor;
      if (!Number.isSafeInteger(refundAmount) || refundAmount < 1 || refundAmount > payment.amountMinor - reservedMinor) {
        return { error: "Refund exceeds the remaining refundable amount." as const, status: 409 };
      }

      const refund = await tx.marketplaceRefund.create({
        data: { paymentId, idempotencyKey: requestKey, amountMinor: refundAmount, reason, status: "PENDING" },
      });
      return { payment, refund, replay: false as const };
    }, { isolationLevel: "Serializable" });

    if ("error" in reservation) {
      return NextResponse.json({ error: reservation.error }, { status: reservation.status });
    }
    const { payment, refund } = reservation;
    if (refund.status === "SUCCEEDED") {
      return NextResponse.json({
        paymentId, refundId: refund.stripeRefundId, amountMinor: refund.amountMinor, status: "succeeded", duplicate: true,
      });
    }

    const form = new URLSearchParams();
    form.set("charge", payment.stripeChargeId!);
    form.set("amount", String(refund.amountMinor));
    form.set("reason", "requested_by_customer");
    form.set("metadata[marketplace_payment_id]", payment.id);
    form.set("metadata[marketplace_refund_id]", refund.id);
    if (refund.reason) form.set("metadata[admin_reason]", refund.reason);
    if (payment.stripeTransferId) form.set("reverse_transfer", "true");

    // A stable provider key lets a retry recover the same Stripe refund after
    // a timeout or process crash. Never mark ambiguous network failures FAILED.
    const stripeRefund = await stripeRequest<StripeRefund>(
      "/refunds", form, `marketplace-refund-${refund.id}`,
    );

    if (stripeRefund.status === "succeeded") {
      await prisma.$transaction(async (tx) => {
        await tx.$queryRaw`SELECT "id" FROM "MarketplacePayment" WHERE "id" = ${payment.id} FOR UPDATE`;
        const current = await tx.marketplacePayment.findUniqueOrThrow({ where: { id: payment.id } });
        const changed = await tx.marketplaceRefund.updateMany({
          where: { id: refund.id, status: "PENDING" },
          data: { status: "SUCCEEDED", stripeRefundId: stripeRefund.id, succeededAt: new Date(), lastError: null },
        });
        if (changed.count === 1) {
          const ledger = await tx.marketplaceRefund.aggregate({
            where: { paymentId: payment.id, status: "SUCCEEDED" },
            _sum: { amountMinor: true },
          });
          // charge.refunded may have arrived first and already set the absolute
          // provider total. Never add the same refund twice.
          const totalRefunded = Math.max(current.refundedMinor, ledger._sum.amountMinor ?? 0);
          await tx.marketplacePayment.update({
            where: { id: payment.id },
            data: {
              refundedMinor: totalRefunded,
              stripeRefundId: stripeRefund.id,
              refundedAt: new Date(),
              status: totalRefunded >= current.amountMinor ? "REFUNDED" : "PARTIALLY_REFUNDED",
            },
          });
        }
      }, { isolationLevel: "Serializable" });
    }

    return NextResponse.json({
      paymentId, refundId: stripeRefund.id, amountMinor: stripeRefund.amount, status: stripeRefund.status,
    }, { status: stripeRefund.status === "succeeded" ? 200 : 202 });
  } catch (error) {
    console.error("Marketplace refund failed; pending reservation retained for safe retry:", error);
    return NextResponse.json({
      error: "Refund outcome is not confirmed. Retry with the same Idempotency-Key; do not submit a new refund request.",
    }, { status: 202 });
  }
}
