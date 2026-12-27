import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";

const { getServerSession, rateLimit } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  rateLimit: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("@/lib/rate-limit", () => ({ rateLimit }));

import { GET } from "../route";

const suffix = randomUUID().slice(0, 8);
const userIds: string[] = [];
const listingIds: string[] = [];

async function createUser(label: string, isPrivate = false) {
  const user = await prisma.user.create({
    data: {
      email: `${label}-${suffix}@profilemarket.example`,
      username: `${label}${suffix}`.slice(0, 20),
      password: "test-only",
      isPrivate,
    },
  });
  userIds.push(user.id);
  return user;
}

async function createListing(sellerId: string, status: "ACTIVE" | "PENDING_REVIEW" = "ACTIVE", expiresAt: Date | null = null) {
  const listing = await prisma.listing.create({
    data: {
      sellerId,
      category: "LUXURY_CARS",
      title: `Visibility test ${suffix}`,
      description: "Integration test listing",
      price: "125000.00",
      currency: "CHF",
      status,
      expiresAt,
    },
  });
  listingIds.push(listing.id);
  return listing;
}

async function call(username: string) {
  const req = new NextRequest(`https://www.duskvorn.com/api/users/${username}/listings`);
  const response = await GET(req, { params: Promise.resolve({ username }) });
  return { status: response.status, body: await response.json() };
}

describe("GET /api/users/[username]/listings visibility (integration)", () => {
  let seller: Awaited<ReturnType<typeof createUser>>;
  let viewer: Awaited<ReturnType<typeof createUser>>;
  let privateSeller: Awaited<ReturnType<typeof createUser>>;
  let activeListingId: string;

  beforeAll(async () => {
    rateLimit.mockResolvedValue({ success: true });
    seller = await createUser("seller");
    viewer = await createUser("viewer");
    privateSeller = await createUser("private", true);
    const active = await createListing(seller.id);
    activeListingId = active.id;
    await createListing(seller.id, "PENDING_REVIEW");
    await createListing(seller.id, "ACTIVE", new Date(Date.now() - 60_000));
    await createListing(privateSeller.id);
  });

  afterAll(async () => {
    await prisma.listingFavorite.deleteMany({ where: { listingId: { in: listingIds } } });
    await prisma.listing.deleteMany({ where: { id: { in: listingIds } } });
    await prisma.blocked.deleteMany({
      where: {
        OR: [
          { blockerId: { in: userIds } },
          { blockedId: { in: userIds } },
        ],
      },
    });
    await prisma.follow.deleteMany({
      where: {
        OR: [
          { followerId: { in: userIds } },
          { followingId: { in: userIds } },
        ],
      },
    });
    await prisma.user.deleteMany({ where: { id: { in: userIds } } });
  });

  it("returns only active, non-expired listings to a public profile visitor", async () => {
    getServerSession.mockResolvedValue({ user: { id: viewer.id } });
    const { status, body } = await call(seller.username);
    expect(status).toBe(200);
    expect(body.listings.map((item: { id: string }) => item.id)).toEqual([activeListingId]);
    expect(body.listings[0].seller.id).toBe(seller.id);
    expect(body).not.toHaveProperty("rejectionReason");
  });

  it("returns no inventory for an unauthenticated visitor to a private profile", async () => {
    getServerSession.mockResolvedValue(null);
    const { status, body } = await call(privateSeller.username);
    expect(status).toBe(200);
    expect(body.listings).toEqual([]);
    expect(body.nextCursor).toBeNull();
  });

  it("allows the owner and an accepted follower to view a private seller's active inventory", async () => {
    getServerSession.mockResolvedValue({ user: { id: privateSeller.id } });
    const ownerResult = await call(privateSeller.username);
    expect(ownerResult.body.listings).toHaveLength(1);

    await prisma.follow.create({
      data: { followerId: viewer.id, followingId: privateSeller.id },
    });
    getServerSession.mockResolvedValue({ user: { id: viewer.id } });
    const followerResult = await call(privateSeller.username);
    expect(followerResult.body.listings).toHaveLength(1);
  });

  it("hides inventory when either party has blocked the other", async () => {
    await prisma.blocked.create({
      data: { blockerId: seller.id, blockedId: viewer.id },
    });
    getServerSession.mockResolvedValue({ user: { id: viewer.id } });
    const { body } = await call(seller.username);
    expect(body.listings).toEqual([]);
    await prisma.blocked.delete({
      where: { blockerId_blockedId: { blockerId: seller.id, blockedId: viewer.id } },
    });

    await prisma.blocked.create({
      data: { blockerId: viewer.id, blockedId: seller.id },
    });
    const reverseResult = await call(seller.username);
    expect(reverseResult.body.listings).toEqual([]);
  });
});
