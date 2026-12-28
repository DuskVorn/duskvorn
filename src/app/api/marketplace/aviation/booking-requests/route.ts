export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getVerifiedToken } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";

// Creates a REQUEST only. It is never represented as an operator-confirmed flight.
export async function POST(req: NextRequest) {
  const token = await getVerifiedToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const idempotencyKey = req.headers.get("idempotency-key")?.trim();
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "A 16–128 character Idempotency-Key header is required." }, { status: 400 });
  }

  try {
    const body = await req.json();
    const listingId = typeof body?.listingId === "string" ? body.listingId : "";
    const start = new Date(body?.requestedStartAt);
    const end = new Date(body?.requestedEndAt);
    const passengers = Number(body?.passengerCount);
    const origin = typeof body?.originAirportIata === "string" ? body.originAirportIata.trim().toUpperCase() : "";
    const destination = typeof body?.destinationAirportIata === "string" ? body.destinationAirportIata.trim().toUpperCase() : "";

    if (!listingId || !Number.isFinite(start.getTime()) || !Number.isFinite(end.getTime()) ||
        start <= new Date() || end <= start || !Number.isInteger(passengers) || passengers < 1 ||
        !/^[A-Z]{3}$/.test(origin) || !/^[A-Z]{3}$/.test(destination) || origin === destination) {
      return NextResponse.json({ error: "Provide a future flight window, passenger count and valid origin/destination IATA codes." }, { status: 400 });
    }

    const existing = await prisma.marketplaceBooking.findUnique({ where: { idempotencyKey } });
    if (existing) {
      if (existing.requesterId !== token.id) return NextResponse.json({ error: "Idempotency key conflict." }, { status: 409 });
      return NextResponse.json({ booking: existing, replayed: true }, { status: 200 });
    }

    const listing = await prisma.listing.findFirst({
      where: { id: listingId, status: "ACTIVE" },
      include: { aircraftDetails: true },
    });
    if (!listing || !listing.aircraftDetails || listing.aircraftDetails.offerType.toUpperCase() !== "CHARTER") {
      return NextResponse.json({ error: "An active private-flight charter listing is required." }, { status: 404 });
    }
    if (listing.sellerId === token.id) return NextResponse.json({ error: "You cannot request your own charter listing." }, { status: 400 });
    if (listing.aircraftDetails.passengerCapacity && passengers > listing.aircraftDetails.passengerCapacity) {
      return NextResponse.json({ error: "Passenger count exceeds the aircraft's listed capacity." }, { status: 400 });
    }

    const result = await prisma.$transaction(async (tx) => {
      const booking = await tx.marketplaceBooking.create({
        data: {
          listingId, requesterId: token.id as string, idempotencyKey,
          status: "REQUESTED", paymentStatus: "NOT_STARTED",
          requestedStartAt: start, requestedEndAt: end,
          originAirportIata: origin, destinationAirportIata: destination,
          passengerCount: passengers,
          customerNotes: typeof body.customerNotes === "string" ? body.customerNotes.trim().slice(0, 2000) : null,
        },
      });
      await tx.marketplaceBookingEvent.create({
        data: { bookingId: booking.id, actorId: token.id as string, eventType: "REQUEST_CREATED", toStatus: "REQUESTED",
          metadata: { originAirportIata: origin, destinationAirportIata: destination, passengerCount: passengers } },
      });
      return booking;
    });

    return NextResponse.json({
      booking: result,
      message: "Request submitted. This is not a confirmed reservation; the operator must review and confirm availability.",
      confirmationStatus: "AWAITING_OPERATOR",
    }, { status: 201 });
  } catch (error) {
    // Two requests with the same idempotency key can both pass the initial
    // lookup before either transaction commits. Resolve the unique-key race
    // by returning the winning request to its owner instead of a false 500.
    if (typeof error === "object" && error !== null && "code" in error && error.code === "P2002") {
      const existing = await prisma.marketplaceBooking.findUnique({ where: { idempotencyKey } });
      if (existing) {
        if (existing.requesterId !== token.id) {
          return NextResponse.json({ error: "Idempotency key conflict." }, { status: 409 });
        }
        return NextResponse.json({ booking: existing, replayed: true }, { status: 200 });
      }
    }
    console.error("Private aviation booking request failed:", error);
    return NextResponse.json({ error: "Unable to submit the flight request." }, { status: 500 });
  }
}
