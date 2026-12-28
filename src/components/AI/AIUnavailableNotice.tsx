"use client";

import { useLanguage } from "@/contexts/LanguageContext";
import { unavailableCopy } from "@/lib/ai-unavailable-copy";

export default function AIUnavailableNotice() {
  const { language } = useLanguage();

  return (
    <p className="mx-auto mt-4 max-w-xl text-gray-600 dark:text-gray-300" role="status" aria-live="polite">
      {unavailableCopy[language] ?? unavailableCopy.en}
    </p>
  );
}
