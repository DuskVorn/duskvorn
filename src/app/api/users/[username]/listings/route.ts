import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";
import { rateLimit } from "@/lib/rate-limit";
import { parseCursorParams, buildPage } from "@/lib/pagination";
import { jsonWithDecimals } from "@/lib/serialize-decimal";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

/**
 * Public seller inventory for a profile's Market tab.
 *
 * Only ACTIVE, non-expired listings are ever returned. Private profiles
 * are visible only to the owner or an accepted follower. A block in
 * either direction hides the inventory. This endpoint intentionally
 * returns the canonical Listing rows; it never creates profile posts
 * or duplicates marketplace data.
 */
export async function GET(
  req: NextRequest,
  props: { params: Promise<{ username: string }> }
) {
  const limitResult = await rateLimit(req, {
    limit: 60,
    window: 60,
    type: "profile-market-listings-get",
  });
  if (!limitResult.success) return limitResult.response;

  try {
    const { username } = await props.params;
    const session = await getServerSession(authOptions);
    const viewerId = session?.user?.id ?? null;

    const seller = await prisma.user.findFirst({
      where: {
        OR: [
          { username: { equals: username, mode: "insensitive" } },
          { customUrl: { equals: username, mode: "insensitive" } },
        ],
        banned: false,
        deletionRequestedAt: null,
      },
      select: { id: true, isPrivate: true },
    });

    if (!seller) {
      return NextResponse.json({ error: "User not found" }, { status: 404 });
    }

    const isOwner = viewerId === seller.id;
    if (viewerId && !isOwner) {
      const [viewerBlocksSeller, sellerBlocksViewer] = await Promise.all([
        prisma.blocked.findUnique({
          where: {
            blockerId_blockedId: {
              blockerId: viewerId,
              blockedId: seller.id,
            },
          },
          select: { blockerId: true },
        }),
        prisma.blocked.findUnique({
          where: {
            blockerId_blockedId: {
              blockerId: seller.id,
              blockedId: viewerId,
            },
          },
          select: { blockerId: true },
        }),
      ]);

      if (viewerBlocksSeller || sellerBlocksViewer) {
        return NextResponse.json({ listings: [], nextCursor: null });
      }
    }

    if (seller.isPrivate && !isOwner) {
      if (!viewerId) {
        return NextResponse.json({ listings: [], nextCursor: null });
      }
      const acceptedFollow = await prisma.follow.findUnique({
        where: {
          followerId_followingId: {
            followerId: viewerId,
            followingId: seller.id,
          },
        },
        select: { followerId: true },
      });
      if (!acceptedFollow) {
        return NextResponse.json({ listings: [], nextCursor: null });
      }
    }

    const { cursor, limit } = parseCursorParams(req, 24);
    const listings = await prisma.listing.findMany({
      // Owners need to see every state of their own inventory (including
      // PENDING_REVIEW, REJECTED and EXPIRED) so a new submission is never
      // silently absent from their profile. Other viewers only see public,
      // approved and non-expired inventory.
      where: isOwner
        ? { sellerId: seller.id }
        : {
            sellerId: seller.id,
            status: "ACTIVE",
            OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
          },
      orderBy: [{ createdAt: "desc" }, { id: "desc" }],
      take: limit + 1,
      ...(cursor ? { cursor: { id: cursor }, skip: 1 } : {}),
      select: {
        id: true,
        category: true,
        title: true,
        price: true,
        currency: true,
        priceOnRequest: true,
        location: true,
        imageUrls: true,
        videoUrl: true,
        views: true,
        status: isOwner,
        rejectionReason: isOwner,
        createdAt: true,
        expiresAt: true,
        seller: {
          select: {
            id: true,
            username: true,
            name: true,
            avatarUrl: true,
            badgeType: true,
          },
        },
        _count: { select: { favorites: true } },
      },
    });

    const page = buildPage(listings, limit);
    return jsonWithDecimals({
      listings: page.items,
      nextCursor: page.nextCursor,
    });
  } catch (error) {
    console.error("Error fetching profile Market listings:", error);
    return NextResponse.json(
      { error: "Failed to fetch profile listings" },
      { status: 500 }
    );
  }
}
