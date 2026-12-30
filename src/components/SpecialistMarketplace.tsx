"use client";

import { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import ListingCard from "@/components/ListingCard";
import { useLanguage } from "@/contexts/LanguageContext";
import { CATEGORY_META, type ListingCategory, type ListingSummary } from "@/lib/marketplace";
import type { TranslationKey } from "@/lib/translations";
import { specialistCopy, specialistOptionLabel, type SpecialistCopyKey } from "@/lib/marketplace-specialist-translations";

type Field = { key: string; label: SpecialistCopyKey; type?: "text" | "number" | "select"; options?: string[]; placeholder?: string };
type Props = { category: ListingCategory; fields: Field[] };

export default function SpecialistMarketplace({ category, fields }: Props) {
  const { t, language } = useLanguage();
  const [values, setValues] = useState<Record<string,string>>({});
  const [listings, setListings] = useState<ListingSummary[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);
  const query = useMemo(() => {
    const params = new URLSearchParams({ category, limit: "24" });
    Object.entries(values).forEach(([key,value]) => { if (value.trim()) params.set(key,value.trim()); });
    return params.toString();
  }, [category, values]);

  useEffect(() => {
    const controller = new AbortController();
    setLoading(true);
    setError(false);
    fetch(`/api/listings?${query}`, { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("Marketplace search failed");
        return response.json();
      })
      .then((data) => setListings(data.listings ?? []))
      .catch((reason) => { if (reason?.name !== "AbortError") setError(true); })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [query]);

  const title = t(CATEGORY_META[category].labelKey);
  const label = (key: string, fallback: string) => {
    const translationKey = `marketplace.${key}` as TranslationKey;
    const translated = t(translationKey);
    return translated === translationKey ? fallback : translated;
  };

  return (
    <main className="max-w-7xl mx-auto px-4 py-6">
      <nav className="text-xs text-gray-500 mb-4"><Link href="/marketplace" className="hover:text-duskvorn-red">{label("heroTitle", "Marketplace")}</Link> / {title}</nav>
      <header className="rounded-3xl bg-gradient-to-br from-duskvorn-darkRed via-[#250b10] to-duskvorn-deepBlack text-white p-7 sm:p-10">
        <p className="text-xs uppercase tracking-[0.24em] text-red-200">DuskVorn Market Plus</p>
        <h1 className="mt-3 text-3xl sm:text-5xl font-orbitron font-bold">{title}</h1>
        <p className="mt-3 max-w-2xl text-white/75">{label("heroSubtitle", "Discover specialist listings with structured, comparable details.")}</p>
      </header>
      <section className="mt-6 rounded-2xl border border-gray-200 dark:border-gray-700 bg-white dark:bg-duskvorn-deepBlack p-4 sm:p-5">
        <div className="flex items-center gap-2 mb-4"><SlidersHorizontal className="w-4 h-4 text-duskvorn-red"/><h2 className="font-semibold">{label("filters", "Specialist search")}</h2></div>
        <form onSubmit={e=>e.preventDefault()} className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {fields.map(field=><label key={field.key} className="text-xs font-medium text-gray-600 dark:text-gray-300">{specialistCopy(language, field.label)}
            {field.type === "select" ? <select aria-label={specialistCopy(language, field.label)} value={values[field.key]??""} onChange={e=>setValues(v=>({...v,[field.key]:e.target.value}))} className="mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"><option value="">{specialistCopy(language, "all")}</option>{(field.options??[]).map(option=><option key={option} value={option}>{specialistOptionLabel(language, option)}</option>)}</select> :
              <input aria-label={field.label} type={field.type??"text"} min={field.type==="number"?0:undefined} step="any" placeholder={field.placeholder} value={values[field.key]??""} onChange={e=>setValues(v=>({...v,[field.key]:e.target.value}))} className="mt-1 block w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-white dark:bg-gray-900 px-3 py-2 text-sm"/>}
          </label>)}
        </form>
        <div className="mt-4 flex justify-end"><button type="button" onClick={()=>setValues({})} className="text-sm text-duskvorn-red hover:underline">{specialistCopy(language, "clearFilters")}</button></div>
      </section>
      <section className="mt-8">
        <div className="flex items-end justify-between mb-4"><div><h2 className="text-xl font-bold">{label("recentListings", "Available listings")}</h2><p className="text-sm text-gray-500">{label("moderationNote", "Only approved and currently active listings are shown.")}</p></div><span className="text-xs text-gray-500">{label("searchResults", "{count} results").replace("{count}", String(listings.length))}</span></div>
        {loading ? <div className="py-16 text-center text-gray-500">{t("action.loading")}</div> : error ? <div role="alert" className="py-16 text-center text-red-500">{label("errUpdateFailed", "Unable to load listings. Please try again.")}</div> : listings.length ? <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-4">{listings.map(item=><ListingCard key={item.id} listing={item}/>)}</div> : <div className="rounded-2xl border border-dashed border-gray-300 dark:border-gray-700 py-16 text-center text-gray-500"><Search className="w-8 h-8 mx-auto mb-3 opacity-50"/>{label("noListingsFound", "No matching listings yet.")}</div>}
      </section>
    </main>
  );
}
