export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { Prisma } from "@prisma/client";
// ⚠️ SECURITY: getVerifiedToken is a drop-in for getToken() that overlays the
// database's current role/isAdmin/plan/banned onto the decoded JWT and
// returns null for a banned or deleted account - see src/lib/auth-guards.ts.
import { getVerifiedToken as getToken } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { jsonWithDecimals } from "@/lib/serialize-decimal";
import { checkImagesPerListing, getUserPlan } from "@/lib/limits";
import { isSessionAdmin } from "@/lib/admin";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { deleteUploadsIfUnreferenced } from "@/lib/upload-ownership";
import { validateTrustedUploadUrls } from "@/lib/media-url";

const CATEGORIES = [
  "LUXURY_CARS",
  "YACHTS_BOATS",
  "PRIVATE_AIRCRAFT",
  "LUXURY_HOTELS_RESORTS",
  "LUXURY_REAL_ESTATE",
  "WATCHES_JEWELRY",
  "DIAMONDS",
  "OTHER_LUXURY",
] as const;

const SELLER_SELECT = {
  id: true,
  username: true,
  name: true,
  avatarUrl: true,
  badgeType: true,
  bio: true,
  createdAt: true,
} as const;

// ─── GET: listing detail. Public only sees ACTIVE listings; the ─────
// seller (and staff) can always see their own regardless of status.
export async function GET(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;

  try {
    const listing = await prisma.listing.findUnique({
      where: { id },
      include: {
        seller: { select: SELLER_SELECT },
        automotiveDetails: true,
        realEstateDetails: true,
        diamondDetails: true,
        aircraftDetails: true,
        _count: { select: { favorites: true } },
      },
    });

    if (!listing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const session = await getServerSession(authOptions);
    const isOwner = session?.user?.id === listing.sellerId;
    const isStaff = isOwner ? false : await isSessionAdmin(session);

    if (listing.status !== "ACTIVE" && !isOwner && !isStaff) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    // Best-effort view counter - only for genuinely public views, and
    // never blocks the response if it fails.
    if (listing.status === "ACTIVE" && !isOwner) {
      prisma.listing
        .update({ where: { id }, data: { views: { increment: 1 } } })
        .catch((err) => console.error("Listing view-count increment failed:", err));
    }

    let favorited = false;
    if (session?.user?.id) {
      const fav = await prisma.listingFavorite.findUnique({
        where: { userId_listingId: { userId: session.user.id, listingId: id } },
      });
      favorited = !!fav;
    }

    return jsonWithDecimals({ ...listing, favorited });
  } catch (error) {
    console.error("Error fetching listing:", error);
    return NextResponse.json({ error: "Failed to fetch listing" }, { status: 500 });
  }
}

// ─── PUT: seller edits their own listing ─────────────────────────────
export async function PUT(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const existing = await prisma.listing.findUnique({ where: { id } });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }
    if (existing.sellerId !== token.id) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }
    if (existing.status === "SOLD" || existing.status === "REMOVED") {
      return NextResponse.json(
        { error: "This listing can no longer be edited." },
        { status: 400 }
      );
    }

    const body = await req.json();
    const {
      category,
      title,
      description,
      price,
      currency,
      priceOnRequest,
      location,
      imageUrls,
      videoUrl,
      domainDetails,
    } = body;

    if (category !== undefined && !(CATEGORIES as readonly string[]).includes(category)) {
      return NextResponse.json({ error: "Invalid category." }, { status: 400 });
    }
    if (title !== undefined && (!title.trim() || title.trim().length > 150)) {
      return NextResponse.json({ error: "Title is required (max 150 characters)." }, { status: 400 });
    }
    if (description !== undefined && (!description.trim() || description.trim().length > 5000)) {
      return NextResponse.json(
        { error: "Description is required (max 5000 characters)." },
        { status: 400 }
      );
    }

    const wantsPriceOnRequest = priceOnRequest === true;
    let numericPrice: number | null | undefined = undefined;
    if (priceOnRequest !== undefined || price !== undefined) {
      if (wantsPriceOnRequest) {
        numericPrice = null;
      } else {
        numericPrice = Number(price);
        if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
          return NextResponse.json(
            { error: "Provide a valid price, or mark this listing as Price on Request." },
            { status: 400 }
          );
        }
      }
    }

    let cleanImageUrls: string[] | undefined;
    if (imageUrls !== undefined) {
      cleanImageUrls = Array.isArray(imageUrls)
        ? imageUrls.filter((u): u is string => typeof u === "string" && u.length > 0).slice(0, 30)
        : [];
      if (cleanImageUrls.length === 0) {
        return NextResponse.json({ error: "At least one photo is required." }, { status: 400 });
      }
      const plan = getUserPlan({ plan: token.plan as string | undefined });
      const imagesCheck = checkImagesPerListing(cleanImageUrls.length, plan);
      if (!imagesCheck.allowed) {
        return NextResponse.json({ error: imagesCheck.message }, { status: 400 });
      }
    }

    // ⚠️ SECURITY: any NEW photo or video must come from DuskVorn's own
    // upload storage; values already stored on this listing (which the
    // edit form re-sends) are accepted unchanged. See src/lib/media-url.ts.
    const cleanVideoUrl =
      videoUrl !== undefined ? (typeof videoUrl === "string" && videoUrl ? videoUrl : null) : undefined;
    const mediaCheck = validateTrustedUploadUrls(
      [...(cleanImageUrls ?? []), ...(cleanVideoUrl ? [cleanVideoUrl] : [])],
      { allowExisting: [...existing.imageUrls, existing.videoUrl] }
    );
    if (!mediaCheck.ok) {
      return NextResponse.json({ error: mediaCheck.error }, { status: 400 });
    }

    // Specialist details are persisted through the same typed one-to-one
    // relations used by POST. Previously PUT silently ignored domainDetails,
    // so editing a specialist listing could appear successful while dropping
    // the seller's changes.
    const effectiveCategory = category ?? existing.category;
    const details = domainDetails && typeof domainDetails === "object" && !Array.isArray(domainDetails)
      ? domainDetails as Record<string, unknown>
      : null;
    let domainUpdate: Prisma.ListingUpdateInput = {};
    if (details) {
      const textField = (key: string, max = 160): string | null => {
        const value = details[key];
        return typeof value === "string" && value.trim() ? value.trim().slice(0, max) : null;
      };
      const numberField = (key: string): number | null => {
        const value = details[key];
        if (value === undefined || value === null || value === "") return null;
        const parsed = Number(value);
        return Number.isFinite(parsed) ? parsed : null;
      };
      const requiredText = (key: string, label: string, max = 160): string => {
        const value = textField(key, max);
        if (!value) throw new Error(`DOMAIN_FIELD_REQUIRED:${label}`);
        return value;
      };
      const requiredNumber = (key: string, label: string, min = 0): number => {
        const value = numberField(key);
        if (value === null || value < min) throw new Error(`DOMAIN_FIELD_REQUIRED:${label}`);
        return value;
      };
      try {
        if (effectiveCategory === "LUXURY_CARS") {
          const data = {
            makeName: requiredText("makeName", "vehicle make"), modelName: requiredText("modelName", "vehicle model"),
            variantName: textField("variantName"), registrationYear: numberField("registrationYear"), mileageKm: numberField("mileageKm"),
            condition: textField("condition"), fuelType: textField("fuelType"), transmission: textField("transmission"),
            drivetrain: textField("drivetrain"), bodyType: textField("bodyType"), engineDisplacementCc: numberField("engineDisplacementCc"),
            powerKw: numberField("powerKw"), consumptionL100Km: numberField("consumptionL100Km"), co2GKm: numberField("co2GKm"),
            batteryKwh: numberField("batteryKwh"), electricRangeKm: numberField("electricRangeKm"), chargingPowerKw: numberField("chargingPowerKw"),
            leasingAvailable: details.leasingAvailable === true, financingAvailable: details.financingAvailable === true, sellerType: textField("sellerType"),
          };
          domainUpdate = { automotiveDetails: { upsert: { create: data, update: data } } };
        } else if (effectiveCategory === "LUXURY_REAL_ESTATE") {
          const transactionType = requiredText("transactionType", "transaction type");
          if (!["SALE", "RENT"].includes(transactionType)) throw new Error("DOMAIN_FIELD_REQUIRED:transaction type");
          const data = {
            transactionType, propertyType: requiredText("propertyType", "property type"),
            livingAreaSqm: numberField("livingAreaSqm"), plotAreaSqm: numberField("plotAreaSqm"), roomCount: numberField("roomCount"),
            bedroomCount: numberField("bedroomCount"), bathroomCount: numberField("bathroomCount"), constructionYear: numberField("constructionYear"),
            condition: textField("condition"), floor: numberField("floor"), totalFloors: numberField("totalFloors"), parkingSpaces: numberField("parkingSpaces"),
            heatingType: textField("heatingType"), energyRating: textField("energyRating"), monthlyCharges: numberField("monthlyCharges"),
            depositAmount: numberField("depositAmount"), availableFrom: textField("availableFrom") ? new Date(textField("availableFrom")!) : null,
            latitude: numberField("latitude"), longitude: numberField("longitude"),
            floorPlanUrls: Array.isArray(details.floorPlanUrls) ? details.floorPlanUrls.filter((v): v is string => typeof v === "string").slice(0, 10) : [],
            virtualTourUrl: textField("virtualTourUrl", 1000),
          };
          domainUpdate = { realEstateDetails: { upsert: { create: data, update: data } } };
        } else if (effectiveCategory === "DIAMONDS") {
          const data = {
            originType: requiredText("originType", "diamond origin"), shape: requiredText("shape", "diamond shape"),
            carat: requiredNumber("carat", "carat weight", 0.001), colorGrade: textField("colorGrade", 20),
            clarityGrade: textField("clarityGrade", 20), cutGrade: textField("cutGrade", 40), polishGrade: textField("polishGrade", 40),
            symmetryGrade: textField("symmetryGrade", 40), fluorescence: textField("fluorescence", 40), lengthMm: numberField("lengthMm"),
            widthMm: numberField("widthMm"), depthMm: numberField("depthMm"), treatmentDisclosure: textField("treatmentDisclosure", 2000),
            certificateIssuer: textField("certificateIssuer", 80), certificateNumber: textField("certificateNumber", 120),
            certificateReportDate: textField("certificateReportDate") ? new Date(textField("certificateReportDate")!) : null,
            certificateStatus: "UNVERIFIED",
          };
          domainUpdate = { diamondDetails: { upsert: { create: data, update: data } } };
        } else if (effectiveCategory === "PRIVATE_AIRCRAFT") {
          const offerType = requiredText("offerType", "aviation offer type");
          if (!["SALE", "CHARTER", "EMPTY_LEG"].includes(offerType)) throw new Error("DOMAIN_FIELD_REQUIRED:aviation offer type");
          const data = {
            offerType, manufacturer: requiredText("manufacturer", "aircraft manufacturer"), model: requiredText("model", "aircraft model"),
            modelYear: numberField("modelYear"), passengerCapacity: numberField("passengerCapacity"), rangeNm: numberField("rangeNm"),
            cruiseSpeedKnots: numberField("cruiseSpeedKnots"), baggageCapacityCuFt: numberField("baggageCapacityCuFt"),
            cabinConfiguration: textField("cabinConfiguration", 2000), baseAirportIata: textField("baseAirportIata", 3)?.toUpperCase() ?? null,
            operatingRegion: textField("operatingRegion"), operatorName: textField("operatorName"), availabilityNotes: textField("availabilityNotes", 2000),
            verificationStatus: "UNVERIFIED",
          };
          domainUpdate = { aircraftDetails: { upsert: { create: data, update: data } } };
        } else if (Object.keys(details).length) {
          throw new Error("DOMAIN_FIELD_REQUIRED:domain details do not match category");
        }
      } catch (error) {
        const message = error instanceof Error ? error.message : "";
        if (message.startsWith("DOMAIN_FIELD_REQUIRED:")) {
          return NextResponse.json({ error: `Missing or invalid ${message.slice("DOMAIN_FIELD_REQUIRED:".length)}.` }, { status: 400 });
        }
        throw error;
      }
    }

    // Any substantive edit to a live listing sends it back through
    // moderation - otherwise an approved listing could be swapped for
    // something completely different (bait-and-switch) without ever
    // being re-reviewed. Edits to a listing still pending/rejected
    // just update in place.
    const substantiveChange =
      title !== undefined ||
      description !== undefined ||
      category !== undefined ||
      numericPrice !== undefined ||
      cleanImageUrls !== undefined ||
      videoUrl !== undefined ||
      (details !== null && Object.keys(details).length > 0);

    const updated = await prisma.listing.update({
      where: { id },
      data: {
        ...(category !== undefined ? { category } : {}),
        ...(title !== undefined ? { title: title.trim() } : {}),
        ...(description !== undefined ? { description: description.trim() } : {}),
        ...(numericPrice !== undefined ? { price: numericPrice, priceOnRequest: wantsPriceOnRequest } : {}),
        ...(currency !== undefined && typeof currency === "string" && currency.length === 3
          ? { currency: currency.toUpperCase() }
          : {}),
        ...(location !== undefined ? { location: location?.trim() || null } : {}),
        ...(cleanImageUrls !== undefined ? { imageUrls: cleanImageUrls } : {}),
        ...(cleanVideoUrl !== undefined ? { videoUrl: cleanVideoUrl } : {}),
        ...domainUpdate,
        ...(existing.status === "ACTIVE" && substantiveChange
          ? { status: "PENDING_REVIEW", rejectionReason: null, reviewedBy: null, reviewedAt: null }
          : {}),
      },
    });

    return jsonWithDecimals({ listing: updated });
  } catch (error) {
    console.error("Error updating listing:", error);
    return NextResponse.json({ error: "Failed to update listing" }, { status: 500 });
  }
}

// ─── DELETE: seller removes their own listing, or staff removes any ──
export async function DELETE(
  req: NextRequest,
  { params }: { params: Promise<{ id: string }> }
) {
  const { id } = await params;
  const session = await getServerSession(authOptions);
  if (!session?.user) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  try {
    const existing = await prisma.listing.findUnique({
      where: { id },
      select: { sellerId: true, imageUrls: true, videoUrl: true },
    });
    if (!existing) {
      return NextResponse.json({ error: "Listing not found" }, { status: 404 });
    }

    const isOwner = existing.sellerId === session.user.id;
    if (!isOwner && !(await isSessionAdmin(session))) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 403 });
    }

    await prisma.listing.delete({ where: { id } });

    // ⚠️ SECURITY: storage files are only deleted when NOTHING in the
    // database still references them - never blind-deleted, so a
    // listing that (before this hardening) pointed at someone else's
    // file cannot destroy it. See src/lib/upload-ownership.ts.
    await deleteUploadsIfUnreferenced([...existing.imageUrls, existing.videoUrl]);

    return NextResponse.json({ success: true });
  } catch (error) {
    console.error("Error deleting listing:", error);
    return NextResponse.json({ error: "Failed to delete listing" }, { status: 500 });
  }
}
