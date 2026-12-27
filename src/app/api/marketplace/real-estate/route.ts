export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/db";
import { jsonWithDecimals } from "@/lib/serialize-decimal";

// GET /api/marketplace/real-estate - active sale/rent listings with property filters.
// POST /api/marketplace/real-estate - indicative mortgage payment calculator.
export async function GET(req: NextRequest) {
  const p = req.nextUrl.searchParams;
  const transactionType = p.get("transactionType")?.toUpperCase();
  const propertyType = p.get("propertyType")?.trim();
  if (transactionType && !["SALE", "RENT"].includes(transactionType)) {
    return NextResponse.json({ error: "transactionType must be SALE or RENT." }, { status: 400 });
  }
  const numeric = (key: string, min: number, max: number) => {
    const raw = p.get(key);
    if (!raw) return undefined;
    const n = Number(raw);
    return Number.isFinite(n) && n >= min && n <= max ? n : undefined;
  };
  const minArea = numeric("minAreaSqm", 0, 1_000_000);
  const maxArea = numeric("maxAreaSqm", 0, 1_000_000);
  const minRooms = numeric("minRooms", 0, 100);
  const maxRooms = numeric("maxRooms", 0, 100);
  const minPrice = numeric("minPrice", 0, 1_000_000_000);
  const maxPrice = numeric("maxPrice", 0, 1_000_000_000);
  if ((minArea !== undefined && maxArea !== undefined && minArea > maxArea) ||
      (minRooms !== undefined && maxRooms !== undefined && minRooms > maxRooms) ||
      (minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice)) {
    return NextResponse.json({ error: "Minimum values cannot exceed maximum values." }, { status: 400 });
  }

  try {
    const listings = await prisma.realEstateListingDetails.findMany({
      where: {
        ...(transactionType ? { transactionType } : {}),
        ...(propertyType ? { propertyType: { equals: propertyType.slice(0, 60), mode: "insensitive" } } : {}),
        ...(minArea !== undefined || maxArea !== undefined ? { livingAreaSqm: { ...(minArea !== undefined ? { gte: minArea } : {}), ...(maxArea !== undefined ? { lte: maxArea } : {}) } } : {}),
        ...(minRooms !== undefined || maxRooms !== undefined ? { roomCount: { ...(minRooms !== undefined ? { gte: minRooms } : {}), ...(maxRooms !== undefined ? { lte: maxRooms } : {}) } } : {}),
        listing: {
          status: "ACTIVE",
          ...(minPrice !== undefined || maxPrice !== undefined ? { price: { ...(minPrice !== undefined ? { gte: minPrice } : {}), ...(maxPrice !== undefined ? { lte: maxPrice } : {}) } } : {}),
        },
      },
      take: Math.min(Math.max(Number(p.get("limit")) || 24, 1), 50),
      orderBy: { listing: { createdAt: "desc" } },
      include: {
        listing: { select: { id: true, title: true, description: true, price: true, currency: true, priceOnRequest: true, location: true, imageUrls: true, createdAt: true, seller: { select: { id: true, username: true, name: true, avatarUrl: true, badgeType: true } } } },
      },
    });
    return jsonWithDecimals({ listings });
  } catch (error) {
    console.error("Real-estate search failed:", error);
    return NextResponse.json({ error: "Unable to load property listings." }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const principal = Number(body?.principal);
    const annualRatePercent = Number(body?.annualRatePercent);
    const years = Number(body?.years);
    if (!Number.isFinite(principal) || principal <= 0 || principal > 1_000_000_000 ||
        !Number.isFinite(annualRatePercent) || annualRatePercent < 0 || annualRatePercent > 50 ||
        !Number.isInteger(years) || years < 1 || years > 50) {
      return NextResponse.json({ error: "Provide a valid loan amount, annual rate (0–50%) and term (1–50 years)." }, { status: 400 });
    }
    const months = years * 12;
    const monthlyRate = annualRatePercent / 100 / 12;
    const monthlyPayment = monthlyRate === 0
      ? principal / months
      : principal * monthlyRate / (1 - Math.pow(1 + monthlyRate, -months));
    return NextResponse.json({
      principal, annualRatePercent, years, monthlyPayment: Number(monthlyPayment.toFixed(2)),
      totalPayments: Number((monthlyPayment * months).toFixed(2)),
      totalInterest: Number((monthlyPayment * months - principal).toFixed(2)),
      disclaimer: "Indicative calculation only. Excludes taxes, insurance, fees and lender-specific affordability rules; it is not a mortgage offer or approval.",
    });
  } catch {
    return NextResponse.json({ error: "Invalid calculator request." }, { status: 400 });
  }
}
