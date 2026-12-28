export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { currencyMinorMultiplier, platformCommission, stripeRequest, stripeRetrieve } from "@/lib/stripe-connect";

type StripeSession = { id: string; url: string | null };

export async function POST(req: NextRequest) {
  const auth = await requireActiveUser();
  if (!auth.ok) return auth.response;
  const idempotencyKey = req.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "A 16–128 character Idempotency-Key header is required." }, { status: 400 });
  }
  try {
    const body = await req.json();
    const bookingId = typeof body?.bookingId === "string" ? body.bookingId : null;
    const requestedListingId = typeof body?.listingId === "string" ? body.listingId : null;
    if (!bookingId && !requestedListingId) return NextResponse.json({ error: "listingId or bookingId is required." }, { status: 400 });

    let listing;
    let grossAmount: number;
    let currency: string;
    if (bookingId) {
      const booking = await prisma.marketplaceBooking.findFirst({
        where: { id: bookingId, requesterId: auth.userId },
        include: { listing: { include: { seller: { select: { id: true, stripeConnectedAccount: true } } } } },
      });
      if (!booking || !booking.operatorConfirmedAt || !booking.quotedAmount || !booking.currency ||
          (booking.quoteExpiresAt && booking.quoteExpiresAt <= new Date()) || booking.status !== "CONFIRMED") {
        return NextResponse.json({ error: "A valid, unexpired operator-confirmed aviation quote is required before payment." }, { status: 409 });
      }
      listing = booking.listing;
      grossAmount = Number(booking.quotedAmount);
      currency = booking.currency.toLowerCase();
    } else {
      listing = await prisma.listing.findFirst({
        where: { id: requestedListingId!, status: "ACTIVE" },
        include: { seller: { select: { id: true, stripeConnectedAccount: true } } },
      });
      if (!listing || listing.price === null || listing.priceOnRequest) {
        return NextResponse.json({ error: "This listing is not available for online checkout." }, { status: 404 });
      }
      grossAmount = Number(listing.price);
      currency = listing.currency.toLowerCase();
    }
    if (listing.status !== "ACTIVE") return NextResponse.json({ error: "This listing is no longer active." }, { status: 409 });
    if (listing.sellerId === auth.userId) return NextResponse.json({ error: "You cannot purchase your own listing." }, { status: 400 });
    const connected = listing.seller.stripeConnectedAccount;
    if (!connected || connected.onboardingStatus !== "ACTIVE" || connected.transfersCapability !== "ACTIVE" || !connected.payoutsEnabled) {
      return NextResponse.json({ error: "The seller has not completed Stripe verification and payout activation." }, { status: 409 });
    }

    const multiplier = currencyMinorMultiplier(currency);
    const amountMinor = multiplier ? Math.round(grossAmount * multiplier) : 0;
    const minimumAmount = multiplier === 1 ? 1 : 50;
    if (!multiplier || !Number.isSafeInteger(amountMinor) || amountMinor < minimumAmount) {
      return NextResponse.json({ error: "Listing amount or currency is not valid for Stripe Checkout." }, { status: 400 });
    }
    const commissionMinor = platformCommission(amountMinor);
    const sellerNetMinor = amountMinor - commissionMinor;
    if (sellerNetMinor <= 0) return NextResponse.json({ error: "The seller net amount must be positive." }, { status: 400 });

    const prior = await prisma.marketplacePayment.findUnique({ where: { idempotencyKey } });
    if (prior) {
      if (prior.buyerId !== auth.userId || (bookingId ? prior.bookingId !== bookingId : prior.listingId !== listing.id)) {
        return NextResponse.json({ error: "Idempotency key conflict." }, { status: 409 });
      }
      if (prior.stripeCheckoutSessionId) {
        const existingSession = await stripeRetrieve<StripeSession>(
          `/checkout/sessions/${encodeURIComponent(prior.stripeCheckoutSessionId)}`
        );
        if (!existingSession.url) {
          return NextResponse.json({ error: "This checkout session is no longer available. Start a new checkout with a new idempotency key." }, { status: 409 });
        }
        return NextResponse.json({
          paymentId: prior.id, status: prior.status,
          checkoutSessionId: prior.stripeCheckoutSessionId, checkoutUrl: existingSession.url,
        }, { status: 200 });
      }
    }

    let payment = prior;
    if (!payment) {
      try {
        payment = await prisma.marketplacePayment.create({
          data: {
            listingId: listing.id, buyerId: auth.userId, sellerId: listing.sellerId, bookingId,
            currency, amountMinor, commissionMinor, sellerNetMinor, idempotencyKey, status: "CHECKOUT_PENDING",
          },
        });
      } catch (error) {
        // Concurrent retries can both miss the initial idempotency lookup.
        // The unique key chooses one canonical payment row; the loser reuses it.
        if (!(typeof error === "object" && error !== null && "code" in error && error.code === "P2002")) {
          throw error;
        }
        payment = await prisma.marketplacePayment.findUnique({ where: { idempotencyKey } });
        if (!payment) throw error;
        if (payment.buyerId !== auth.userId ||
            (bookingId ? payment.bookingId !== bookingId : payment.listingId !== listing.id)) {
          return NextResponse.json({ error: "Idempotency key conflict." }, { status: 409 });
        }
        if (payment.stripeCheckoutSessionId) {
          const existingSession = await stripeRetrieve<StripeSession>(
            `/checkout/sessions/${encodeURIComponent(payment.stripeCheckoutSessionId)}`
          );
          if (!existingSession.url) {
            return NextResponse.json({ error: "This checkout session is no longer available. Start a new checkout with a new idempotency key." }, { status: 409 });
          }
          return NextResponse.json({
            paymentId: payment.id, status: payment.status,
            checkoutSessionId: payment.stripeCheckoutSessionId, checkoutUrl: existingSession.url,
          }, { status: 200 });
        }
      }
    }
    const appUrl = process.env.APP_URL;
    if (!appUrl || !/^https:\/\//.test(appUrl)) throw new Error("APP_URL must be a configured HTTPS origin");
    const form = new URLSearchParams();
    form.set("mode", "payment");
    form.set("success_url", `${appUrl}/marketplace/payment/success?session_id={CHECKOUT_SESSION_ID}`);
    form.set("cancel_url", `${appUrl}/marketplace/payment/cancel?payment_id=${payment.id}`);
    form.set("client_reference_id", payment.id);
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", currency);
    form.set("line_items[0][price_data][unit_amount]", String(amountMinor));
    form.set("line_items[0][price_data][product_data][name]", listing.title.slice(0, 200));
    form.set("payment_intent_data[transfer_group]", `DUSKVORN_${payment.id}`);
    form.set("payment_intent_data[metadata][marketplace_payment_id]", payment.id);
    form.set("metadata[marketplace_payment_id]", payment.id);
    const session = await stripeRequest<StripeSession>("/checkout/sessions", form, `checkout-${payment.id}`);
    await prisma.marketplacePayment.update({
      where: { id: payment.id },
      data: { stripeCheckoutSessionId: session.id },
    });
    if (!session.url) throw new Error("Stripe did not return a Checkout URL");
    return NextResponse.json({ paymentId: payment.id, checkoutUrl: session.url, status: "CHECKOUT_PENDING" }, { status: 201 });
  } catch (error) {
    console.error("Marketplace Stripe checkout failed:", error);
    return NextResponse.json({ error: "Unable to create secure checkout." }, { status: 502 });
  }
}
