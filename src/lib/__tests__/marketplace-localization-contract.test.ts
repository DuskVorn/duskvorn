import { describe, expect, it } from "vitest";
import {
  CATEGORY_META,
  LISTING_CATEGORIES,
  LISTING_STATUSES,
  STATUS_LABEL_KEYS,
} from "@/lib/marketplace";
import { SUPPORTED_LANGUAGES, translations } from "@/lib/translations";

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
});
