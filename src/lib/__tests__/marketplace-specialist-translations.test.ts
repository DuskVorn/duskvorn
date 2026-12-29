import { describe, expect, it } from "vitest";
import { SUPPORTED_LANGUAGES } from "@/lib/translations";
import {
  SPECIALIST_COPY_KEYS,
  SPECIALIST_COPY_LANGUAGES,
  specialistCopy,
  specialistOptionLabel,
} from "@/lib/marketplace-specialist-translations";

describe("Market Plus specialist translations", () => {
  it("covers every supported locale exactly once", () => {
    const actual = [...SPECIALIST_COPY_LANGUAGES].sort();
    const expected = SUPPORTED_LANGUAGES.map(({ code }) => code).sort();
    expect(actual).toEqual(expected);
  });

  it("provides non-empty specialist copy for every key in every locale", () => {
    for (const { code } of SUPPORTED_LANGUAGES) {
      for (const key of SPECIALIST_COPY_KEYS) {
        const value = specialistCopy(code, key);
        expect(value.trim().length, `${code} is missing specialist copy: ${key}`).toBeGreaterThan(0);
      }
    }
  });

  it("localizes the core transaction, origin and aviation offer options in every locale", () => {\n    for (const { code } of SUPPORTED_LANGUAGES) {\n      for (const option of ["SALE", "RENT", "NATURAL", "LAB_GROWN", "CHARTER", "EMPTY_LEG"]) {\n        expect(specialistOptionLabel(code, option).trim().length, `${code} is missing option ${option}`).toBeGreaterThan(0);\n      }\n    }\n  });\n\n  it("keeps specialist labels out of the four category route source files", async () => {
    const { readFileSync } = await import("node:fs");
    const { resolve } = await import("node:path");
    const routes = [
      "automotive",
      "real-estate",
      "diamonds",
      "private-aviation",
    ];
    for (const route of routes) {
      const source = readFileSync(
        resolve(process.cwd(), `src/app/marketplace/${route}/page.tsx`),
        "utf8"
      );
      expect(source).not.toMatch(/label:\s*"[A-Z][a-z]/);
    }
  });
});
