export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonWithDecimals } from "@/lib/serialize-decimal";

// Diamond search never upgrades a seller-supplied certificate to VERIFIED.
// Only a trusted provider verification workflow may change certificateStatus.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const originType = p.get("originType")?.toUpperCase();
  const shape = p.get("shape")?.trim();
  const minCarat = p.get("minCarat") ? Number(p.get("minCarat")) : undefined;
  const maxCarat = p.get("maxCarat") ? Number(p.get("maxCarat")) : undefined;
  if ((originType && !["NATURAL", "LAB_GROWN"].includes(originType)) ||
      (minCarat !== undefined && (!Number.isFinite(minCarat) || minCarat < 0)) ||
      (maxCarat !== undefined && (!Number.isFinite(maxCarat) || maxCarat < 0)) ||
      (minCarat !== undefined && maxCarat !== undefined && minCarat > maxCarat)) {
    return NextResponse.json({ error: "Invalid diamond search filters." }, { status: 400 });
  }
  try {
    const diamonds = await prisma.diamondListingDetails.findMany({
      where: {
        ...(originType ? { originType } : {}),
        ...(shape ? { shape: { equals: shape.slice(0, 40), mode: "insensitive" } } : {}),
        ...(minCarat !== undefined || maxCarat !== undefined ? { carat: { ...(minCarat !== undefined ? { gte: minCarat } : {}), ...(maxCarat !== undefined ? { lte: maxCarat } : {}) } } : {}),
        ...(p.get("color") ? { colorGrade: p.get("color")!.slice(0, 8) } : {}),
        ...(p.get("clarity") ? { clarityGrade: p.get("clarity")!.slice(0, 8) } : {}),
        ...(p.get("certificateIssuer") ? { certificateIssuer: { equals: p.get("certificateIssuer")!.slice(0, 40), mode: "insensitive" } } : {}),
        ...(p.get("verifiedOnly") === "true" ? { certificateStatus: "VERIFIED" } : {}),
        listing: { status: "ACTIVE" },
      },
      take: Math.min(Math.max(Number(p.get("limit")) || 24, 1), 50),
      orderBy: { listing: { createdAt: "desc" } },
      include: {
        listing: { select: { id: true, title: true, description: true, price: true, currency: true, priceOnRequest: true, location: true, imageUrls: true, createdAt: true, seller: { select: { id: true, username: true, name: true, avatarUrl: true, badgeType: true } } } },
      },
    });
    return jsonWithDecimals({
      diamonds: diamonds.map((diamond) => ({
        ...diamond,
        certificateEvidenceUrl: null,
        certificateVerification: diamond.certificateStatus === "VERIFIED"
          ? "PROVIDER_VERIFIED"
          : "NOT_VERIFIED_BY_DUSKVORN",
      })),
    });
  } catch (error) {
    console.error("Diamond search failed:", error);
    return NextResponse.json({ error: "Unable to load diamond listings." }, { status: 500 });
  }
}
