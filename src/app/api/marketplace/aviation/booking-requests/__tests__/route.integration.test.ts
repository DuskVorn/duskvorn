import { afterAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { randomUUID } from "crypto";

const { getVerifiedToken } = vi.hoisted(() => ({ getVerifiedToken: vi.fn() }));
vi.mock("@/lib/auth-guards", async (importOriginal) => {
  const actual = await importOriginal<typeof import("@/lib/auth-guards")>();
  return { ...actual, getVerifiedToken };
});

import { prisma } from "@/lib/db";
import { POST } from "../route";

const hasRealDatabaseUrl = !!process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("...");
const futureStart = () => new Date(Date.now() + 24 * 60 * 60 * 1000);
const futureEnd = () => new Date(Date.now() + 26 * 60 * 60 * 1000);

describe.skipIf(!hasRealDatabaseUrl)("POST /api/marketplace/aviation/booking-requests (integration, real Postgres)", () => {
  const userIds: string[] = [];
  const listingIds: string[] = [];

  async function createUser(label: string) {
    const suffix = randomUUID().slice(0, 8);
    const user = await prisma.user.create({
      data: {
        email: `${label}-${suffix}@aviation-booking-test.example`,
        username: `${label}${suffix}`.slice(0, 20),
        password: "x",
      },
    });
    userIds.push(user.id);
    return user;
  }

  async function createCharterListing(sellerId: string) {
    const listing = await prisma.listing.create({
      data: {
        sellerId,
        category: "PRIVATE_AIRCRAFT",
        title: "Integration-test charter aircraft",
        description: "Test-only charter inventory.",
        priceOnRequest: true,
        status: "ACTIVE",
        aircraftDetails: {
          create: {
            offerType: "CHARTER",
            manufacturer: "Test Aircraft",
            model: "T-1",
            passengerCapacity: 8,
          },
        },
      },
    });
    listingIds.push(listing.id);
    return listing;
  }

  function request(listingId: string, key: string) {
    return new NextRequest("https://duskvorn.com/api/marketplace/aviation/booking-requests", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Idempotency-Key": key,
      },
      body: JSON.stringify({
        listingId,
        requestedStartAt: futureStart().toISOString(),
        requestedEndAt: futureEnd().toISOString(),
        passengerCount: 3,
        originAirportIata: "ZRH",
        destinationAirportIata: "LHR",
      }),
    });
  }

  afterAll(async () => {
    await prisma.listing.deleteMany({ where: { id: { in: listingIds } } });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("returns one booking for concurrent requests sharing the same idempotency key", async () => {
    const seller = await createUser("charterseller");
    const requester = await createUser("charterbuyer");
    const listing = await createCharterListing(seller.id);
    const key = `charter-${randomUUID()}`;
    getVerifiedToken.mockResolvedValue({ id: requester.id });

    const responses = await Promise.all([
      POST(request(listing.id, key)),
      POST(request(listing.id, key)),
    ]);
    const statuses = responses.map((response) => response.status).sort((a, b) => a - b);

    expect(statuses).toEqual([200, 201]);
    const bodies = await Promise.all(responses.map((response) => response.json()));
    expect(bodies.some((body) => body.replayed === true)).toBe(true);

    const bookings = await prisma.marketplaceBooking.findMany({ where: { idempotencyKey: key } });
    expect(bookings).toHaveLength(1);
    const events = await prisma.marketplaceBookingEvent.count({ where: { bookingId: bookings[0].id } });
    expect(events).toBe(1);
    expect(bookings[0].status).toBe("REQUESTED");
    expect(bookings[0].paymentStatus).toBe("NOT_STARTED");
  });
});
