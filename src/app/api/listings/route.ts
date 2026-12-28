export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
// ⚠️ SECURITY: getVerifiedToken is a drop-in for getToken() that overlays the
// database's current role/isAdmin/plan/banned onto the decoded JWT and
// returns null for a banned or deleted account - see src/lib/auth-guards.ts.
import { getVerifiedToken as getToken } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { rateLimitByIpAndUser } from "@/lib/rate-limit";
import { jsonWithDecimals } from "@/lib/serialize-decimal";
import { checkImagesPerListing, checkActiveListingsCount, getUserPlan } from "@/lib/limits";
import { parseCursorParams, buildPage } from "@/lib/pagination";
import { validateTrustedUploadUrls } from "@/lib/media-url";
import { Prisma } from "@prisma/client";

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
  isPrivate: true,
} as const;

// ─── GET: public browse - only ACTIVE, non-expired listings ─────────
export async function GET(req: NextRequest) {
  try {
    const { cursor, limit } = parseCursorParams(req);
    const category = req.nextUrl.searchParams.get("category");
    const search = req.nextUrl.searchParams.get("search");
    const location = req.nextUrl.searchParams.get("location");
    const minPrice = req.nextUrl.searchParams.get("minPrice");
    const maxPrice = req.nextUrl.searchParams.get("maxPrice");
    const sort = req.nextUrl.searchParams.get("sort") || "newest";
    const param = (key: string) => req.nextUrl.searchParams.get(key)?.trim() || null;
    const numericParam = (key: string) => {
      const raw = param(key);
      if (!raw) return null;
      const value = Number(raw);
      return Number.isFinite(value) ? value : null;
    };

    const where: Prisma.ListingWhereInput = {
      status: "ACTIVE",
      OR: [{ expiresAt: null }, { expiresAt: { gt: new Date() } }],
    };

    if (category && (CATEGORIES as readonly string[]).includes(category)) {
      where.category = category as (typeof CATEGORIES)[number];
    }
    if (search && search.trim()) {
      where.AND = [
        {
          OR: [
            { title: { contains: search.trim(), mode: "insensitive" } },
            { description: { contains: search.trim(), mode: "insensitive" } },
          ],
        },
      ];
    }
    if (location && location.trim()) {
      where.location = { contains: location.trim(), mode: "insensitive" };
    }
    if (minPrice || maxPrice) {
      where.price = {};
      if (minPrice && Number.isFinite(Number(minPrice))) {
        (where.price as Prisma.DecimalFilter).gte = Number(minPrice);
      }
      if (maxPrice && Number.isFinite(Number(maxPrice))) {
        (where.price as Prisma.DecimalFilter).lte = Number(maxPrice);
      }
    }

    // Domain-specific facets are applied to typed detail columns, never to
    // unstructured title/description text.
    if (category === "LUXURY_CARS") {
      const make = param("make");
      const model = param("model");
      const fuelType = param("fuelType");
      const transmission = param("transmission");
      const minYear = numericParam("minYear");
      const maxYear = numericParam("maxYear");
      const minMileage = numericParam("minMileage");
      const maxMileage = numericParam("maxMileage");
      where.automotiveDetails = { is: {
        ...(make ? { makeName: { contains: make, mode: "insensitive" } } : {}),
        ...(model ? { modelName: { contains: model, mode: "insensitive" } } : {}),
        ...(fuelType ? { fuelType: { equals: fuelType, mode: "insensitive" } } : {}),
        ...(transmission ? { transmission: { equals: transmission, mode: "insensitive" } } : {}),
        ...(minYear !== null || maxYear !== null ? { registrationYear: { ...(minYear !== null ? { gte: minYear } : {}), ...(maxYear !== null ? { lte: maxYear } : {}) } } : {}),
        ...(minMileage !== null || maxMileage !== null ? { mileageKm: { ...(minMileage !== null ? { gte: minMileage } : {}), ...(maxMileage !== null ? { lte: maxMileage } : {}) } } : {}),
      } };
    } else if (category === "LUXURY_REAL_ESTATE") {
      const transactionType = param("transactionType");
      const propertyType = param("propertyType");
      const minRooms = numericParam("minRooms");
      const minLivingArea = numericParam("minLivingArea");
      where.realEstateDetails = { is: {
        ...(transactionType ? { transactionType } : {}),
        ...(propertyType ? { propertyType } : {}),
        ...(minRooms !== null ? { roomCount: { gte: minRooms } } : {}),
        ...(minLivingArea !== null ? { livingAreaSqm: { gte: minLivingArea } } : {}),
      } };
    } else if (category === "DIAMONDS") {
      const shape = param("shape");
      const originType = param("originType");
      const colorGrade = param("colorGrade");
      const clarityGrade = param("clarityGrade");
      const minCarat = numericParam("minCarat");
      const maxCarat = numericParam("maxCarat");
      where.diamondDetails = { is: {
        ...(shape ? { shape } : {}),
        ...(originType ? { originType } : {}),
        ...(colorGrade ? { colorGrade } : {}),
        ...(clarityGrade ? { clarityGrade } : {}),
        ...(minCarat !== null || maxCarat !== null ? { carat: { ...(minCarat !== null ? { gte: minCarat } : {}), ...(maxCarat !== null ? { lte: maxCarat } : {}) } } : {}),
      } };
    } else if (category === "PRIVATE_AIRCRAFT") {
      const offerType = param("offerType");
      const manufacturer = param("manufacturer");
      const minPassengers = numericParam("minPassengers");
      const minRangeNm = numericParam("minRangeNm");
      where.aircraftDetails = { is: {
        ...(offerType ? { offerType } : {}),
        ...(manufacturer ? { manufacturer: { contains: manufacturer, mode: "insensitive" } } : {}),
        ...(minPassengers !== null ? { passengerCapacity: { gte: minPassengers } } : {}),
        ...(minRangeNm !== null ? { rangeNm: { gte: minRangeNm } } : {}),
      } };
    }

    const orderBy: Prisma.ListingOrderByWithRelationInput =
      sort === "priceLow"
        ? { price: "asc" }
        : sort === "priceHigh"
          ? { price: "desc" }
          : { createdAt: "desc" };

    const listings = await prisma.listing.findMany({
      where,
      orderBy,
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
        createdAt: true,
        seller: { select: SELLER_SELECT },
        _count: { select: { favorites: true } },
      },
    });

    const { items, nextCursor } = buildPage(listings, limit);
    return jsonWithDecimals({ listings: items, nextCursor });
  } catch (error) {
    console.error("Error fetching listings:", error);
    return NextResponse.json({ error: "Failed to fetch listings" }, { status: 500 });
  }
}

// ─── POST: create a new listing - always starts PENDING_REVIEW ──────
export async function POST(req: NextRequest) {
  const token = await getToken({ req, secret: process.env.NEXTAUTH_SECRET });
  if (!token) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }

  // Listing creation is low-frequency, deliberate activity (unlike
  // likes/comments) but not free of abuse risk (spam/scam listing
  // farms) - generous enough for a real seller managing several
  // listings, tight enough to block automated flooding. ⚠️ SECURITY:
  // also keyed on the token id, not just IP.
  const limit = await rateLimitByIpAndUser(req, token.id as string, { limit: 10, window: 3600, type: "listing-create" });
  if (!limit.success) return limit.response;

  try {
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

    const details = domainDetails && typeof domainDetails === "object" && !Array.isArray(domainDetails)
      ? domainDetails as Record<string, unknown>
      : {};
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

    // Keep subtype relations separate from the required canonical listing
    // fields. The canonical fields are supplied exactly once in listing.create.
    type SpecialistListingRelations = Pick<
      Prisma.ListingUncheckedCreateInput,
      "automotiveDetails" | "realEstateDetails" | "diamondDetails" | "aircraftDetails"
    >;
    let domainCreate: SpecialistListingRelations = {};
    try {
      if (category === "LUXURY_CARS") {
        domainCreate = { automotiveDetails: { create: {
          makeName: requiredText("makeName", "vehicle make"),
          modelName: requiredText("modelName", "vehicle model"),
          variantName: textField("variantName"),
          registrationYear: numberField("registrationYear"),
          mileageKm: numberField("mileageKm"),
          condition: textField("condition"),
          fuelType: textField("fuelType"),
          transmission: textField("transmission"),
          drivetrain: textField("drivetrain"),
          bodyType: textField("bodyType"),
          engineDisplacementCc: numberField("engineDisplacementCc"),
          powerKw: numberField("powerKw"),
          consumptionL100Km: numberField("consumptionL100Km"),
          co2GKm: numberField("co2GKm"),
          batteryKwh: numberField("batteryKwh"),
          electricRangeKm: numberField("electricRangeKm"),
          chargingPowerKw: numberField("chargingPowerKw"),
          leasingAvailable: details.leasingAvailable === true,
          financingAvailable: details.financingAvailable === true,
          sellerType: textField("sellerType"),
        } } };
      } else if (category === "LUXURY_REAL_ESTATE") {
        const transactionType = requiredText("transactionType", "transaction type");
        if (!["SALE", "RENT"].includes(transactionType)) throw new Error("DOMAIN_FIELD_REQUIRED:transaction type");
        domainCreate = { realEstateDetails: { create: {
          transactionType,
          propertyType: requiredText("propertyType", "property type"),
          livingAreaSqm: numberField("livingAreaSqm"),
          plotAreaSqm: numberField("plotAreaSqm"),
          roomCount: numberField("roomCount"),
          bedroomCount: numberField("bedroomCount"),
          bathroomCount: numberField("bathroomCount"),
          constructionYear: numberField("constructionYear"),
          condition: textField("condition"),
          floor: numberField("floor"),
          totalFloors: numberField("totalFloors"),
          parkingSpaces: numberField("parkingSpaces"),
          heatingType: textField("heatingType"),
          energyRating: textField("energyRating"),
          monthlyCharges: numberField("monthlyCharges"),
          depositAmount: numberField("depositAmount"),
          availableFrom: textField("availableFrom") ? new Date(textField("availableFrom")!) : null,
          latitude: numberField("latitude"),
          longitude: numberField("longitude"),
          floorPlanUrls: Array.isArray(details.floorPlanUrls) ? details.floorPlanUrls.filter((v): v is string => typeof v === "string").slice(0, 10) : [],
          virtualTourUrl: textField("virtualTourUrl", 1000),
        } } };
      } else if (category === "DIAMONDS") {
        domainCreate = { diamondDetails: { create: {
          originType: requiredText("originType", "diamond origin"),
          shape: requiredText("shape", "diamond shape"),
          carat: requiredNumber("carat", "carat weight", 0.001),
          colorGrade: textField("colorGrade", 20),
          clarityGrade: textField("clarityGrade", 20),
          cutGrade: textField("cutGrade", 40),
          polishGrade: textField("polishGrade", 40),
          symmetryGrade: textField("symmetryGrade", 40),
          fluorescence: textField("fluorescence", 40),
          lengthMm: numberField("lengthMm"),
          widthMm: numberField("widthMm"),
          depthMm: numberField("depthMm"),
          treatmentDisclosure: textField("treatmentDisclosure", 2000),
          certificateIssuer: textField("certificateIssuer", 80),
          certificateNumber: textField("certificateNumber", 120),
          certificateReportDate: textField("certificateReportDate") ? new Date(textField("certificateReportDate")!) : null,
          // User-entered certificate details are never considered verified.
          certificateStatus: "UNVERIFIED",
        } } };
      } else if (category === "PRIVATE_AIRCRAFT") {
        const offerType = requiredText("offerType", "aviation offer type");
        if (!["SALE", "CHARTER", "EMPTY_LEG"].includes(offerType)) throw new Error("DOMAIN_FIELD_REQUIRED:aviation offer type");
        domainCreate = { aircraftDetails: { create: {
          offerType,
          manufacturer: requiredText("manufacturer", "aircraft manufacturer"),
          model: requiredText("model", "aircraft model"),
          modelYear: numberField("modelYear"),
          passengerCapacity: numberField("passengerCapacity"),
          rangeNm: numberField("rangeNm"),
          cruiseSpeedKnots: numberField("cruiseSpeedKnots"),
          baggageCapacityCuFt: numberField("baggageCapacityCuFt"),
          cabinConfiguration: textField("cabinConfiguration", 2000),
          baseAirportIata: textField("baseAirportIata", 3)?.toUpperCase() ?? null,
          operatingRegion: textField("operatingRegion"),
          operatorName: textField("operatorName"),
          availabilityNotes: textField("availabilityNotes", 2000),
          verificationStatus: "UNVERIFIED",
        } } };
      } else if (domainDetails && Object.keys(details).length) {
        throw new Error("DOMAIN_FIELD_REQUIRED:domain details do not match category");
      }
    } catch (error) {
      const message = error instanceof Error ? error.message : "";
      if (message.startsWith("DOMAIN_FIELD_REQUIRED:")) {
        return NextResponse.json({ error: `Missing or invalid ${message.slice("DOMAIN_FIELD_REQUIRED:".length)}.` }, { status: 400 });
      }
      throw error;
    }

    if (!category || !(CATEGORIES as readonly string[]).includes(category)) {
      return NextResponse.json({ error: "A valid category is required." }, { status: 400 });
    }
    if (!title || typeof title !== "string" || !title.trim() || title.trim().length > 150) {
      return NextResponse.json(
        { error: "Title is required (max 150 characters)." },
        { status: 400 }
      );
    }
    if (!description || typeof description !== "string" || !description.trim() || description.trim().length > 5000) {
      return NextResponse.json(
        { error: "Description is required (max 5000 characters)." },
        { status: 400 }
      );
    }

    const wantsPriceOnRequest = priceOnRequest === true;
    let numericPrice: number | null = null;
    if (!wantsPriceOnRequest) {
      numericPrice = Number(price);
      if (!Number.isFinite(numericPrice) || numericPrice <= 0) {
        return NextResponse.json(
          { error: "Provide a valid price, or mark this listing as Price on Request." },
          { status: 400 }
        );
      }
    }

    const cleanImageUrls: string[] = Array.isArray(imageUrls)
      ? imageUrls.filter((u): u is string => typeof u === "string" && u.length > 0).slice(0, 30)
      : [];
    if (cleanImageUrls.length === 0) {
      return NextResponse.json({ error: "At least one photo is required." }, { status: 400 });
    }

    // ⚠️ SECURITY: listing photos and video are rendered to every
    // marketplace visitor and deleted from storage with the listing, so
    // they must come from DuskVorn's own upload storage (every client uploads
    // through the listingMedia UploadThing route) - never an arbitrary
    // host, scheme or someone else's file. See src/lib/media-url.ts.
    const cleanVideoUrl = typeof videoUrl === "string" && videoUrl ? videoUrl : null;
    const mediaCheck = validateTrustedUploadUrls([...cleanImageUrls, ...(cleanVideoUrl ? [cleanVideoUrl] : [])]);
    if (!mediaCheck.ok) {
      return NextResponse.json({ error: mediaCheck.error }, { status: 400 });
    }

    const plan = getUserPlan({ plan: token.plan as string | undefined });
    const imagesCheck = checkImagesPerListing(cleanImageUrls.length, plan);
    if (!imagesCheck.allowed) {
      return NextResponse.json({ error: imagesCheck.message }, { status: 400 });
    }

    const activeCount = await prisma.listing.count({
      where: {
        sellerId: token.id as string,
        status: { in: ["PENDING_REVIEW", "ACTIVE"] },
      },
    });
    const activeCheck = checkActiveListingsCount(activeCount, plan);
    if (!activeCheck.allowed) {
      return NextResponse.json({ error: activeCheck.message }, { status: 400 });
    }

    const listing = await prisma.listing.create({
      data: {
        sellerId: token.id as string,
        category,
        title: title.trim(),
        description: description.trim(),
        price: wantsPriceOnRequest ? null : numericPrice,
        currency: typeof currency === "string" && currency.length === 3 ? currency.toUpperCase() : "USD",
        priceOnRequest: wantsPriceOnRequest,
        location: typeof location === "string" && location.trim() ? location.trim() : null,
        imageUrls: cleanImageUrls,
        videoUrl: cleanVideoUrl,
        // Every listing goes through moderator approval before it's
        // visible to anyone but the seller - same policy as AdCampaign.
        status: "PENDING_REVIEW",
        ...domainCreate,
      },
    });

    return jsonWithDecimals({ listing }, { status: 201 });
  } catch (error) {
    console.error("Error creating listing:", error);
    return NextResponse.json({ error: "Failed to create listing" }, { status: 500 });
  }
}
