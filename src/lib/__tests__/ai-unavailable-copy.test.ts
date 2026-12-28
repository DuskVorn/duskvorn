import { describe, expect, it } from "vitest";
import { unavailableCopy } from "@/components/AI/AIUnavailableNotice";

const expectedLanguages = [
  "en", "fr", "de", "it", "sq", "es", "ru", "ar", "zh", "tr", "id", "pt",
  "ja", "ko", "hi", "nl", "pl", "ro", "cs", "hu", "sv", "da", "hr", "bg",
  "el", "no", "sr", "bs", "mk", "uk", "fi", "sk", "sl", "lt", "et", "ga",
  "lv", "mt", "rm", "bn", "ur", "vi", "mr", "te", "fa", "sw", "th", "tl",
  "am",
];

describe("AI unavailable notice localization", () => {
  it("provides a non-empty notice for all 49 supported languages", () => {
    expect(Object.keys(unavailableCopy).sort()).toEqual([...expectedLanguages].sort());
    for (const language of expectedLanguages) {
      expect(unavailableCopy[language].trim().length, language).toBeGreaterThan(0);
    }
  });
});
