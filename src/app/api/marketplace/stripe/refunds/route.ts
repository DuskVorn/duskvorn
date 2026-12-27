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
  try {
    const body = await req.json();
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId : "";
    const amountMinor = body?.amountMinor === undefined ? undefined : Number(body.amountMinor);
    const reason = typeof body?.reason === "string" ? body.reason.slice(0, 250) : "Marketplace refund";
    if (!paymentId || (amountMinor !== undefined && (!Number.isSafeInteger(amountMinor) || amountMinor < 1))) {
      return NextResponse.json({ error: "Provide paymentId and an optional positive integer amountMinor." }, { status: 400 });
    }
    const payment = await prisma.marketplacePayment.findUnique({ where: { id: paymentId } });
    if (!payment || !payment.stripeChargeId || !["PAID", "RELEASED", "PARTIALLY_REFUNDED"].includes(payment.status)) {
      return NextResponse.json({ error: "This payment is not refundable." }, { status: 409 });
    }
    const refundAmount = amountMinor ?? payment.amountMinor - payment.refundedMinor;
    if (refundAmount > payment.amountMinor - payment.refundedMinor) {
      return NextResponse.json({ error: "Refund exceeds the remaining captured amount." }, { status: 400 });
    }
    const form = new URLSearchParams();
    form.set("charge", payment.stripeChargeId);
    form.set("amount", String(refundAmount));
    form.set("reason", "requested_by_customer");
    form.set("metadata[marketplace_payment_id]", payment.id);
    form.set("metadata[admin_reason]", reason);
    if (payment.stripeTransferId) form.set("reverse_transfer", "true");
    const refund = await stripeRequest<StripeRefund>("/refunds", form, `refund-${payment.id}-${payment.refundedMinor + refundAmount}`);
    if (refund.status === "succeeded") {
      const totalRefunded = payment.refundedMinor + refund.amount;
      await prisma.marketplacePayment.update({
        where: { id: payment.id },
        data: {
          refundedMinor: totalRefunded,
          stripeRefundId: refund.id,
          refundedAt: new Date(),
          status: totalRefunded >= payment.amountMinor ? "REFUNDED" : "PARTIALLY_REFUNDED",
        },
      });
    }
    return NextResponse.json({ paymentId, refundId: refund.id, amountMinor: refund.amount, status: refund.status });
  } catch (error) {
    console.error("Marketplace refund failed:", error);
    return NextResponse.json({ error: "Unable to process refund." }, { status: 502 });
  }
}
