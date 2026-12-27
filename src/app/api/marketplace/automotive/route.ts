export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { getVerifiedToken } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonWithDecimals } from "@/lib/serialize-decimal";
import { Prisma } from "@prisma/client";

const MAX_RESULTS = 50;
const MAX_COMPARE = 4;

function boundedNumber(value: string | null, min: number, max: number): number | undefined {
  if (value === null || value.trim() === "") return undefined;
  const parsed = Number(value);
  return Number.isFinite(parsed) && parsed >= min && parsed <= max ? parsed : undefined;
}

function cleanText(value: string | null, max = 80): string | undefined {
  const clean = value?.trim();
  return clean ? clean.slice(0, max) : undefined;
}

// GET /api/marketplace/automotive
// Supports make/model, year, mileage, fuel, transmission, drivetrain,
// condition, price, location and deterministic comparison of up to four IDs.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const ids = p.getAll("id").flatMap((v) => v.split(",")).map((v) => v.trim()).filter(Boolean);
  if (ids.length > MAX_COMPARE) {
    return NextResponse.json({ error: "Compare up to four vehicles at a time." }, { status: 400 });
  }

  const minYear = boundedNumber(p.get("minYear"), 1886, 2100);
  const maxYear = boundedNumber(p.get("maxYear"), 1886, 2100);
  const minMileage = boundedNumber(p.get("minMileage"), 0, 5_000_000);
  const maxMileage = boundedNumber(p.get("maxMileage"), 0, 5_000_000);
  const minPrice = boundedNumber(p.get("minPrice"), 0, 1_000_000_000);
  const maxPrice = boundedNumber(p.get("maxPrice"), 0, 1_000_000_000);
  const minRange = boundedNumber(p.get("minElectricRangeKm"), 0, 5_000);
  const maxRange = boundedNumber(p.get("maxElectricRangeKm"), 0, 5_000);

  if ((minYear !== undefined && maxYear !== undefined && minYear > maxYear) ||
      (minMileage !== undefined && maxMileage !== undefined && minMileage > maxMileage) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice) ||
      (minRange !== undefined && maxRange !== undefined && minRange > maxRange)) {
    return NextResponse.json({ error: "Minimum filter values cannot exceed maximum values." }, { status: 400 });
  }

  const where: Prisma.AutomotiveListingDetailsWhereInput = {
    listing: {
      status: "ACTIVE",
      ...(ids.length ? { id: { in: ids } } : {}),
      ...(minPrice !== undefined || maxPrice !== undefined
        ? { price: { ...(minPrice !== undefined ? { gte: minPrice } : {}), ...(maxPrice !== undefined ? { lte: maxPrice } : {}) } }
        : {}),
      ...(cleanText(p.get("location")) ? { location: { contains: cleanText(p.get("location")), mode: "insensitive" } } : {}),
    },
    ...(cleanText(p.get("make")) ? { make: { name: { contains: cleanText(p.get("make")), mode: "insensitive" } } } : {}),
    ...(cleanText(p.get("model")) ? { model: { name: { contains: cleanText(p.get("model")), mode: "insensitive" } } } : {}),
    ...(minYear !== undefined || maxYear !== undefined
      ? { registrationYear: { ...(minYear !== undefined ? { gte: minYear } : {}), ...(maxYear !== undefined ? { lte: maxYear } : {}) } }
      : {}),
    ...(minMileage !== undefined || maxMileage !== undefined
      ? { mileageKm: { ...(minMileage !== undefined ? { gte: minMileage } : {}), ...(maxMileage !== undefined ? { lte: maxMileage } : {}) } }
      : {}),
    ...(cleanText(p.get("fuelType")) ? { fuelType: cleanText(p.get("fuelType")) } : {}),
    ...(cleanText(p.get("transmission")) ? { transmission: cleanText(p.get("transmission")) } : {}),
    ...(cleanText(p.get("drivetrain")) ? { drivetrain: cleanText(p.get("drivetrain")) } : {}),
    ...(cleanText(p.get("condition")) ? { condition: cleanText(p.get("condition")) } : {}),
    ...(minRange !== undefined || maxRange !== undefined
      ? { electricRangeKm: { ...(minRange !== undefined ? { gte: minRange } : {}), ...(maxRange !== undefined ? { lte: maxRange } : {}) } }
      : {}),
  };

  try {
    const take = ids.length ? MAX_COMPARE : Math.min(
      Math.max(Number(p.get("limit")) || 24, 1), MAX_RESULTS
    );
    const sort = p.get("sort");
    const orderBy: Prisma.AutomotiveListingDetailsOrderByWithRelationInput = sort === "price_asc" ? { listing: { price: "asc" as const } }
      : sort === "price_desc" ? { listing: { price: "desc" as const } }
      : sort === "mileage_asc" ? { mileageKm: "asc" as const }
      : sort === "year_desc" ? { registrationYear: "desc" as const }
      : { listing: { createdAt: "desc" as const } };

    const vehicles = await prisma.automotiveListingDetails.findMany({
      where,
      orderBy,
      take,
      include: {
        make: true,
        model: true,
        generation: true,
        variant: true,
        listing: {
          select: {
            id: true, title: true, description: true, price: true, currency: true,
            priceOnRequest: true, location: true, imageUrls: true, createdAt: true,
            seller: { select: { id: true, username: true, name: true, avatarUrl: true, badgeType: true } },
          },
        },
      },
    });
    return jsonWithDecimals({ vehicles, comparison: ids.length > 0, limit: take });
  } catch (error) {
    console.error("Automotive marketplace query failed:", error);
    return NextResponse.json({ error: "Unable to load automotive listings." }, { status: 500 });
  }
}

// POST /api/marketplace/automotive - save a user's automotive search criteria.
// Notification delivery is deliberately not claimed until a worker is connected.
export async function POST(req: NextRequest) {
  const token = await getVerifiedToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token?.id) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  try {
    const body = await req.json();
    if (!body || typeof body !== "object" || Array.isArray(body)) {
      return NextResponse.json({ error: "A filter object is required." }, { status: 400 });
    }
    const allowed = ["make", "model", "minYear", "maxYear", "minMileage", "maxMileage",
      "fuelType", "transmission", "drivetrain", "condition", "minPrice", "maxPrice",
      "location", "minElectricRangeKm", "maxElectricRangeKm"];
    const filters: Record<string, string | number> = {};
    for (const key of allowed) {
      const value = body[key];
      if (typeof value === "string" && value.trim()) filters[key] = value.trim().slice(0, 80);
      else if (typeof value === "number" && Number.isFinite(value)) filters[key] = value;
    }
    if (Object.keys(filters).length === 0) {
      return NextResponse.json({ error: "At least one valid filter is required." }, { status: 400 });
    }
    const alert = await prisma.marketplaceSearchAlert.create({
      data: { userId: token.id, domain: "AUTOMOTIVE", filters },
      select: { id: true, domain: true, filters: true, isActive: true, createdAt: true },
    });
    return NextResponse.json({ alert, delivery: "PENDING_NOTIFICATION_WORKER" }, { status: 201 });
  } catch (error) {
    console.error("Unable to save automotive search alert:", error);
    return NextResponse.json({ error: "Unable to save search alert." }, { status: 500 });
  }
}
