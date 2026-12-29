import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATEGORY_META,
  LISTING_CATEGORIES,
  LISTING_STATUSES,
  STATUS_LABEL_KEYS,
} from "@/lib/marketplace";
import { SUPPORTED_LANGUAGES, translations } from "@/lib/translations";
import { getDiamondsCategoryLabel } from "@/lib/marketplace-category-copy";

function extractQuotedValues(source: string, pattern: RegExp, label: string): string[] {
  const block = source.match(pattern)?.[1];
  if (!block) throw new Error(`Could not find ${label} category declaration`);
  return (block.match(/"([A-Z_]+)"/g) ?? []).map((entry) => entry.slice(1, -1));
}

describe("Market Plus localization contract", () => {
  it("keeps the supported locale catalog at 49 languages", () => {
    expect(SUPPORTED_LANGUAGES).toHaveLength(49);
    expect(new Set(SUPPORTED_LANGUAGES.map(({ code }) => code)).size).toBe(49);
  });


  it("provides a distinct diamonds category label in all 49 supported locales", () => {
    const labels = SUPPORTED_LANGUAGES.map(({ code }) => getDiamondsCategoryLabel(code));
    expect(labels).toHaveLength(49);
    expect(labels.every((label) => label.trim().length > 0)).toBe(true);
    expect(getDiamondsCategoryLabel("fr")).toBe("Diamants et pierres précieuses");
    expect(getDiamondsCategoryLabel("en")).toBe("Diamonds & Gemstones");
  });

  it("provides a translation key for every listing category and lifecycle status", () => {
    for (const category of LISTING_CATEGORIES) {
      expect(CATEGORY_META[category]?.labelKey, category).toBeTruthy();
    }

    for (const status of LISTING_STATUSES) {
      expect(STATUS_LABEL_KEYS[status], status).toBeTruthy();
    }
  });

  it("resolves every category and status label in all 49 locales", () => {
    const requiredKeys = [
      ...LISTING_CATEGORIES.filter((category) => category !== "DIAMONDS").map((category) => CATEGORY_META[category].labelKey),
      ...LISTING_STATUSES.map((status) => STATUS_LABEL_KEYS[status]),
    ];

    for (const { code } of SUPPORTED_LANGUAGES) {
      const dictionary = translations[code] as Record<string, string>;

      for (const key of requiredKeys) {
        expect(
          typeof dictionary[key] === "string" && dictionary[key].trim().length > 0,
          `${code} is missing Market Plus translation ${key}`
        ).toBe(true);
      }
    }
  });

  it("requires category and status labels in all 49 Android and iOS locale resources", () => {
    const root = process.cwd();
    const androidKeys = [
      "marketplace_category_luxury_cars",
      "marketplace_category_yachts_boats",
      "marketplace_category_private_aircraft",
      "marketplace_category_luxury_hotels_resorts",
      "marketplace_category_luxury_real_estate",
      "marketplace_category_watches_jewelry",
      "marketplace_category_diamonds",
      "marketplace_category_other_luxury",
      "marketplace_status_draft",
      "marketplace_status_pending_review",
      "marketplace_status_active",
      "marketplace_status_rejected",
      "marketplace_status_sold",
      "marketplace_status_expired",
      "marketplace_status_removed",
    ];
    const iosKeys = [
      "marketplace.categoryLuxuryCars",
      "marketplace.categoryYachtsBoats",
      "marketplace.categoryPrivateAircraft",
      "marketplace.categoryLuxuryHotelsResorts",
      "marketplace.categoryLuxuryRealEstate",
      "marketplace.categoryWatchesJewelry",
      "marketplace.categoryDiamonds",
      "marketplace.categoryOtherLuxury",
      "marketplace.statusDraft",
      "marketplace.statusPendingReview",
      "marketplace.statusActive",
      "marketplace.statusRejected",
      "marketplace.statusSold",
      "marketplace.statusExpired",
      "marketplace.statusRemoved",
    ];

    for (const { code } of SUPPORTED_LANGUAGES) {
      const androidDirectory = code === "en" ? "values" : `values-${code}`;
      const android = readFileSync(
        resolve(root, "android-native/app/src/main/res", androidDirectory, "strings.xml"),
        "utf8"
      );
      const ios = readFileSync(
        resolve(root, "ios-native/DuskVorn/Resources", `${code}.lproj`, "Localizable.strings"),
        "utf8"
      );

      for (const key of androidKeys) {
        expect(
          new RegExp(`<string\\s+name="${key}">\\s*[^<]+\\s*</string>`).test(android),
          `Android ${code} is missing or has an empty ${key}`
        ).toBe(true);
      }
      for (const key of iosKeys) {
        expect(
          new RegExp(`"${key}"\\s*=\\s*"[^"]+";`).test(ios),
          `iOS ${code} is missing or has an empty ${key}`
        ).toBe(true);
      }
    }
  });

  it("keeps every specialist browse-interface translation available in all 49 locales", () => {
    const component = readFileSync(
      resolve(process.cwd(), "src/components/SpecialistMarketplace.tsx"),
      "utf8"
    );
    const dynamicKeys = Array.from(component.matchAll(/label\("([A-Za-z0-9]+)"/g)).map((match) => "marketplace." + match[1]);
    const requiredKeys = Array.from(new Set(dynamicKeys.concat("action.loading")));
    const requiredKeys = Array.from(new Set(dynamicKeys.concat("action.loading")));

    for (const { code } of SUPPORTED_LANGUAGES) {
      const dictionary = translations[code] as Record<string, string>;
      for (const key of requiredKeys) {
        expect(
          typeof dictionary[key] === "string" && dictionary[key].trim().length > 0,
          `${code} is missing specialist browse translation ${key}`
        ).toBe(true);
      }
    }
  });

  it("keeps the API, Android and iOS category contracts identical", () => {
    const root = process.cwd();
    const api = readFileSync(resolve(root, "src/app/api/listings/route.ts"), "utf8");
    const android = readFileSync(
      resolve(root, "android-native/app/src/main/java/com/duskvorn/social/mobile/network/MarketplaceApi.kt"),
      "utf8"
    );
    const ios = readFileSync(resolve(root, "ios-native/DuskVorn/Models/Listing.swift"), "utf8");

    const apiCategories = extractQuotedValues(
      api,
      /const CATEGORIES = \[([\s\S]*?)\] as const;/,
      "API"
    );
    const androidCategories = extractQuotedValues(
      android,
      /val MARKETPLACE_CATEGORIES = listOf\(([\s\S]*?)\)/,
      "Android"
    );
    const iosBlock = ios.match(/enum ListingCategory:[\s\S]*?\{([\s\S]*?)\n\s*var id:/)?.[1];
    if (!iosBlock) throw new Error("Could not find iOS ListingCategory declaration");
    const iosCategories = (iosBlock.match(/case \w+ = "[A-Z_]+"/g) ?? []).map((entry) => entry.match(/"([A-Z_]+)"/)?.[1] ?? "");

    expect(apiCategories).toEqual([...LISTING_CATEGORIES]);
    expect(androidCategories).toEqual([...LISTING_CATEGORIES]);
    expect(iosCategories).toEqual([...LISTING_CATEGORIES]);
  });
});
