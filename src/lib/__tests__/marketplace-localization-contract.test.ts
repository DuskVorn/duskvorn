import { existsSync, readFileSync, readdirSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import {
  CATEGORY_META,
  LISTING_CATEGORIES,
  LISTING_STATUSES,
  STATUS_LABEL_KEYS,
} from "@/lib/marketplace";
import { SUPPORTED_LANGUAGES, translations } from "@/lib/translations";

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
      ...LISTING_CATEGORIES.map((category) => CATEGORY_META[category].labelKey),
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
    const iosCategories = (iosBlock.match(/case \\w+ = "[A-Z_]+"/g) ?? []).map((entry) => entry.match(/"([A-Z_]+)"/)?.[1] ?? "");

    expect(apiCategories).toEqual([...LISTING_CATEGORIES]);
    expect(androidCategories).toEqual([...LISTING_CATEGORIES]);
    expect(iosCategories).toEqual([...LISTING_CATEGORIES]);
  });
});
