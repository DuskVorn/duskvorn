"use client";

import Link from "next/link";
import Image from "next/image";
import { useLanguage } from "@/contexts/LanguageContext";

const LAST_UPDATED = new Date("2026-12-17T00:00:00Z");

export default function ChildSafetyStandardsPage() {
  const { t, language } = useLanguage();

  return (
    <div className="min-h-screen bg-white dark:bg-duskvorn-deepBlack font-inter">
      <section className="relative overflow-hidden bg-gradient-to-br from-duskvorn-darkRed to-duskvorn-deepBlack py-16 sm:py-20 px-4">
        <div className="absolute inset-0 pointer-events-none">
          <div className="absolute -top-24 -right-24 w-72 h-72 bg-duskvorn-red/20 rounded-full blur-3xl" />
          <div className="absolute -bottom-32 -left-24 w-80 h-80 bg-black/30 rounded-full blur-3xl" />
        </div>

        <div className="relative max-w-3xl mx-auto">
          <Link
            href="/"
            className="inline-flex items-center gap-2 text-white/80 hover:text-white transition font-inter text-sm mb-10"
          >
            ← {"DuskVorn"}
          </Link>

          <div className="flex flex-col sm:flex-row items-start sm:items-center gap-5">
            <div className="flex-shrink-0">
              <Image
                src="/logo.png"
                alt="DuskVorn"
                width={72}
                height={72}
                className="w-[72px] h-[72px] object-contain"
              />
            </div>

            <div>
              <h1 className="text-4xl sm:text-5xl font-extrabold font-orbitron text-white leading-tight">
                {t("childSafety.title")}
              </h1>
            </div>
          </div>

          <p className="mt-6 max-w-2xl text-white/80 text-[15px] sm:text-base leading-7">
            {t("childSafety.intro")}
          </p>

          <span className="inline-block mt-6 px-3 py-1 rounded-full bg-white/10 text-white/70 text-xs">
            {t("childSafety.lastUpdatedLabel")} {new Intl.DateTimeFormat(language, { dateStyle: "long", timeZone: "UTC" }).format(LAST_UPDATED)}
          </span>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            7. Priority handling, escalation and cooperation
          </h2>
          <p className="leading-7 text-[15px]">
            Reports indicating suspected child sexual abuse material (CSAM), grooming, sexual exploitation, sextortion, or an immediate risk to a child are treated as urgent child-safety matters and prioritized ahead of routine reports. The designated safety team assesses the report, restricts access to content or accounts when reasonably necessary to prevent further harm, and escalates credible or urgent cases to the appropriate internal decision-makers and competent authorities. DuskVorn preserves relevant account and report records securely where lawful and necessary, makes legally required reports to the appropriate authorities or reporting organizations, and responds to lawful requests from law enforcement. We do not ask users to investigate, download, copy, or forward suspected CSAM. Never attach suspected CSAM to an email or report.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            8. Review, enforcement and records
          </h2>
          <p className="leading-7 text-[15px]">
            Safety reports are assessed by authorized personnel with access limited to what is necessary for the review. Reviewers consider the reported material, account context, available evidence, applicable law, and the risk of ongoing harm. Possible measures include immediate content restriction or removal, account suspension or termination, preservation of relevant records where lawful, and referral to competent authorities. Decisions and escalation steps are documented for accountability, subject to legal requirements and privacy obligations. Appeals or additional information may be sent to security@duskvorn.com.
          </p>
        </div>
      </section>

      <section className="max-w-3xl mx-auto px-4 py-12 sm:py-16 space-y-10 text-gray-800 dark:text-gray-200">
        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section1.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            {t("childSafety.section1.body")}
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section2.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            {t("childSafety.section2.body")}
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section3.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            {t("childSafety.section3.body")}
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section4.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            {t("childSafety.section4.body")}
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section5.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            DuskVorn designates its Child Safety Team as the responsible contact for child sexual abuse and exploitation reports and escalations. Contact the team at 
            <a
              href="mailto:security@duskvorn.com"
              className="text-duskvorn-red underline"
            >
              security@duskvorn.com
            </a>
            This is the official reporting channel. Messages are intended for review by the designated safety team. DuskVorn does not publish or promise a 24/7 response time. If a child is in immediate danger, contact local emergency services or law enforcement immediately. Do not email, download, attach, copy, or redistribute suspected illegal material. Send relevant URLs, usernames, dates, and a factual description instead.
          </p>
        </div>

        <div>
          <h2 className="text-2xl font-bold font-orbitron mb-3 text-duskvorn-red">
            {t("childSafety.section6.title")}
          </h2>
          <p className="leading-7 text-[15px]">
            {t("childSafety.section6.prefix")}{" "}
            <Link href="/community-code" className="text-duskvorn-red underline">
              {t("childSafety.section6.communityCodeLabel")}
            </Link>{" "}
            {t("childSafety.section6.middle")}{" "}
            <Link href="/terms" className="text-duskvorn-red underline">
              {t("childSafety.section6.termsLabel")}
            </Link>
            {t("childSafety.section6.suffix")}
          </p>
        </div>
      </section>
    </div>
  );
}
