"use client";

import { createContext, useContext, useEffect, useState, ReactNode } from "react";
import { Language, translations, SUPPORTED_LANGUAGES, RTL_LANGUAGES, type TranslationKey } from "@/lib/translations";
import { getSwissIdentityCopy } from "@/lib/brand-identity";
import { getSwissIdentityCopy } from "@/lib/brand-identity";

interface LanguageContextType {
  language: Language;
  setLanguage: (lang: Language) => void;
  t: (key: TranslationKey, params?: Record<string, string | number>) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

const COOKIE_NAME = "duskvorn-lang";
const SUPPORTED_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

function getCookie(name: string): string | null {
  if (typeof document === "undefined") return null;
  const match = document.cookie.match(new RegExp(`(^| )${name}=([^;]+)`));
  return match ? decodeURIComponent(match[2]) : null;
}

function setCookie(name: string, value: string) {
  if (typeof document === "undefined") return;
  document.cookie = `${name}=${encodeURIComponent(value)}; path=/; max-age=${60 * 60 * 24 * 365}; SameSite=Lax`;
}

function detectBrowserLanguage(): Language {
  if (typeof navigator === "undefined") return "en";
  const browserLangs = navigator.languages || [navigator.language];
  for (const bl of browserLangs) {
    const code = bl.slice(0, 2).toLowerCase();
    if (SUPPORTED_CODES.includes(code as Language)) {
      return code as Language;
    }
  }
  return "en";
}

// The translation catalog contains legacy ZRP brand wording in all
// supported locales. Normalize only catalog copy here so user-visible
// text consistently uses DuskVorn without rewriting technical identifiers,
// route names, or user-supplied interpolation values.
function normalizeBrand(str: string) {
  return str
    .replace(/https?:\/\/(?:www\.)?zrp\.one/gi, "https://www.duskvorn.com")
    // Normalize bare legacy website links, but never rewrite email domains.
    .replace(/(^|[^A-Z0-9@._-])zrp\.one(?=\/)/gi, "$1www.duskvorn.com")
    // Replace standalone brand wording without corrupting addresses such as support@zrp.one.
    .replace(/(^|[^A-Z0-9@._-])zrp(?=$|[^A-Z0-9._-])/gi, "$1DuskVorn")
    // Remove the legacy product-category suffix after normalizing the brand.
    .replace(/\bDuskVorn\s+Social\b/gi, "DuskVorn");
}

function interpolate(str: string, params?: Record<string, string | number>) {
  if (!params) return str;
  return Object.entries(params).reduce(
    (acc, [key, value]) => acc.replace(new RegExp("\\{" + key + "\\}", "g"), String(value)),
    str
  );
}

export function LanguageProvider({ children }: { children: ReactNode }) {
  const [language, setLanguageState] = useState<Language>("en");
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    const currentCookieLang = getCookie(COOKIE_NAME);
    const cookieLang = currentCookieLang as Language | null;
    if (cookieLang && SUPPORTED_CODES.includes(cookieLang)) {
      setLanguageState(cookieLang);
    } else {
      const detected = detectBrowserLanguage();
      setLanguageState(detected);
      setCookie(COOKIE_NAME, detected);
    }
    setMounted(true);
  }, []);

  const setLanguage = (lang: Language) => {
    setLanguageState(lang);
    setCookie(COOKIE_NAME, lang);
  };

  // Keeps <html lang> and dir in sync with the active language, the same
  // way ThemeContext already toggles the "dark" class there. layout.tsx
  // now renders the correct initial lang/dir from the DuskVorn language cookie cookie
  // server-side (see RootLayout), so this effect is mostly a no-op
  // confirmation on repeat visits; it still matters for a first-ever visit
  // (no cookie yet) and for an in-session language change - everything not
  // in RTL_LANGUAGES stays ltr.
  useEffect(() => {
    if (!mounted) return;
    document.documentElement.lang = language;
    document.documentElement.dir = RTL_LANGUAGES.includes(language) ? "rtl" : "ltr";
  }, [language, mounted]);

  const t = (key: TranslationKey, params?: Record<string, string | number>) => {
    const identityCopy = getSwissIdentityCopy(language);
    const raw = key === "about.subtitle" || key === "footer.tagline" ? identityCopy.subtitle : key === "careers.heroTitle2" ? identityCopy.platform : key === "about.swissTitle" || key === "investors.swiss.heading" ? identityCopy.title : normalizeBrand(translations[language]?.[key] ?? translations.en[key] ?? key);
    return interpolate(raw, params);
  };

  // Avoid a flash of wrong-language content before the cookie/browser check runs
  if (!mounted) {
    return (
      <LanguageContext.Provider
        value={{
          language: "en",
          setLanguage,
          t: (k, p) => interpolate(k === "about.subtitle" || k === "footer.tagline" ? getSwissIdentityCopy("en").subtitle : k === "careers.heroTitle2" ? getSwissIdentityCopy("en").platform : k === "about.swissTitle" || k === "investors.swiss.heading" ? getSwissIdentityCopy("en").title : normalizeBrand(translations.en[k] ?? k), p),
        }}
      >
        {children}
      </LanguageContext.Provider>
    );
  }

  return (
    <LanguageContext.Provider value={{ language, setLanguage, t }}>
      {children}
    </LanguageContext.Provider>
  );
}

export function useLanguage() {
  const ctx = useContext(LanguageContext);
  if (!ctx) throw new Error("useLanguage must be used within a LanguageProvider");
  return ctx;
}
