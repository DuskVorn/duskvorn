export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireAdmin } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeTransfer = { id: string };

export async function POST(req: NextRequest) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const paymentId = typeof body?.paymentId === "string" ? body.paymentId : "";
    if (!paymentId) return NextResponse.json({ error: "paymentId is required." }, { status: 400 });
    const payment = await prisma.marketplacePayment.findUnique({
      where: { id: paymentId },
      include: { seller: { include: { stripeConnectedAccount: true } }, booking: true },
    });
    if (!payment) return NextResponse.json({ error: "Payment not found." }, { status: 404 });
    if (payment.status !== "PAID" || !payment.stripeChargeId) {
      return NextResponse.json({ error: "Only a confirmed, captured payment can be released." }, { status: 409 });
    }
    if (payment.bookingId && !payment.booking?.operatorConfirmedAt) {
      return NextResponse.json({ error: "The aviation operator must confirm the booking before seller funds can be released." }, { status: 409 });
    }
    const connected = payment.seller.stripeConnectedAccount;
    if (!connected || connected.transfersCapability !== "ACTIVE" || !connected.payoutsEnabled) {
      return NextResponse.json({ error: "Seller transfer capability is not active." }, { status: 409 });
    }
    if (payment.stripeTransferId || payment.status === "RELEASED") {
      return NextResponse.json({ error: "Seller funds have already been released." }, { status: 409 });
    }
    const form = new URLSearchParams();
    form.set("amount", String(payment.sellerNetMinor));
    form.set("currency", payment.currency);
    form.set("destination", connected.stripeAccountId);
    form.set("source_transaction", payment.stripeChargeId);
    form.set("transfer_group", `DUSKVORN_${payment.id}`);
    form.set("metadata[marketplace_payment_id]", payment.id);
    const transfer = await stripeRequest<StripeTransfer>("/transfers", form, `seller-transfer-${payment.id}`);
    await prisma.marketplacePayment.update({
      where: { id: payment.id },
      data: { stripeTransferId: transfer.id, status: "RELEASED", releasedAt: new Date() },
    });
    return NextResponse.json({ paymentId, transferId: transfer.id, sellerNetMinor: payment.sellerNetMinor, currency: payment.currency, status: "RELEASED" });
  } catch (error) {
    console.error("Marketplace seller transfer failed:", error);
    return NextResponse.json({ error: "Unable to release seller funds." }, { status: 502 });
  }
}
