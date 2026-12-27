export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonWithDecimals } from "@/lib/serialize-decimal";

// Aircraft inventory: SALE and CHARTER are distinct offer types.
// Availability notes are descriptive only; confirmed availability comes from operators.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const offerType = p.get("offerType")?.toUpperCase();
  const minPassengers = p.get("minPassengers") ? Number(p.get("minPassengers")) : undefined;
  const minRangeNm = p.get("minRangeNm") ? Number(p.get("minRangeNm")) : undefined;
  if ((offerType && !["SALE", "CHARTER"].includes(offerType)) ||
      (minPassengers !== undefined && (!Number.isInteger(minPassengers) || minPassengers < 1 || minPassengers > 1000)) ||
      (minRangeNm !== undefined && (!Number.isInteger(minRangeNm) || minRangeNm < 1 || minRangeNm > 30000))) {
    return NextResponse.json({ error: "Invalid aircraft search filters." }, { status: 400 });
  }
  try {
    const aircraft = await prisma.aircraftListingDetails.findMany({
      where: {
        ...(offerType ? { offerType } : {}),
        ...(minPassengers !== undefined ? { passengerCapacity: { gte: minPassengers } } : {}),
        ...(minRangeNm !== undefined ? { rangeNm: { gte: minRangeNm } } : {}),
        ...(p.get("manufacturer") ? { manufacturer: { contains: p.get("manufacturer")!.slice(0, 60), mode: "insensitive" } } : {}),
        ...(p.get("model") ? { model: { contains: p.get("model")!.slice(0, 60), mode: "insensitive" } } : {}),
        ...(p.get("baseAirportIata") ? { baseAirportIata: p.get("baseAirportIata")!.toUpperCase().slice(0, 3) } : {}),
        listing: { status: "ACTIVE" },
      },
      take: Math.min(Math.max(Number(p.get("limit")) || 24, 1), 50),
      orderBy: { listing: { createdAt: "desc" } },
      include: {
        listing: { select: { id: true, title: true, description: true, price: true, currency: true, priceOnRequest: true, location: true, imageUrls: true, createdAt: true, seller: { select: { id: true, username: true, name: true, avatarUrl: true, badgeType: true } } } },
      },
    });
    return jsonWithDecimals({
      aircraft: aircraft.map((item) => ({
        ...item,
        availability: "OPERATOR_CONFIRMATION_REQUIRED",
        verification: item.verificationStatus === "VERIFIED" ? "VERIFIED" : "NOT_VERIFIED",
      })),
    });
  } catch (error) {
    console.error("Aircraft search failed:", error);
    return NextResponse.json({ error: "Unable to load aircraft listings." }, { status: 500 });
  }
}
