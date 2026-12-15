import type { Metadata } from "next";
import { cookies } from "next/headers";
import { translations, SUPPORTED_LANGUAGES, type Language } from "@/lib/translations";
import { buildSocialMetadata } from "@/lib/seo/metadata";

const SUPPORTED_LANG_CODES = SUPPORTED_LANGUAGES.map((l) => l.code);

// Same fallback LanguageContext.tsx's t() uses: requested language, then
// English, then the raw key.
function resolve(lang: Language, key: "investors.meta.title" | "investors.meta.description"): string {
  return translations[lang]?.[key] ?? translations.en[key] ?? key;
}

export async function generateMetadata(): Promise<Metadata> {
  // Mirrors the same duskvorn-lang cookie read RootLayout already does for
  // <html lang>/dir, so the crawlable title/description match whatever
  // language this visitor's cookie already resolved the rest of the page
  // to, instead of always shipping English metadata regardless of the
  // page's own rendered language.
  const cookieLang = (await cookies()).get("duskvorn-lang")?.value as Language | undefined;
  const lang: Language =
    cookieLang && SUPPORTED_LANG_CODES.includes(cookieLang) ? cookieLang : "en";

  const title = resolve(lang, "investors.meta.title");
  const description = resolve(lang, "investors.meta.description");

  return {
    title,
    description,
    alternates: { canonical: "/investors" },
    ...buildSocialMetadata({
      title: `${title} | DuskVorn Social`,
      description,
      path: "/investors",
    }),
  };
}

const JSON_LD = {
  "@context": "https://schema.org",
  "@type": "AboutPage",
  name: "DuskVorn Social Investor Relations",
  description: translations.en["investors.meta.description"],
  url: "https://duskvorn.com/investors",
  publisher: {
    "@type": "Organization",
    name: "DuskVorn Social",
    email: "investors@duskvorn.com",
    url: "https://duskvorn.com",
  },
};

export default function InvestorsLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <>
      <script
        type="application/ld+json"
        // eslint-disable-next-line react/no-danger
        dangerouslySetInnerHTML={{ __html: JSON.stringify(JSON_LD).replace(/</g, "\\u003c") }}
      />
      {children}
    </>
  );
}
