"use client";

import Link from "next/link";
import { Radio, Video, ArrowRight } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";

/**
 * Unified Live entry point.
 *
 * Audio and video room APIs remain separate for compatibility during the
 * migration. This hub gives members one place to enter Live and choose the
 * broadcast format without changing existing room URLs or LiveKit grants.
 */
export default function LiveHubPage() {
  const { t } = useLanguage();

  return (
    <main className="mx-auto w-full max-w-4xl px-4 py-8">
      <header className="mb-8">
        <h1 className="font-orbitron text-3xl font-extrabold text-gray-900 dark:text-white">
          Live
        </h1>
        <p className="mt-2 text-sm text-gray-600 dark:text-gray-400">
          Choose how you want to connect. You can host an audio-only room or a
          video room with your camera.
        </p>
      </header>

      <section aria-label="Live formats" className="grid gap-4 sm:grid-cols-2">
        <Link
          href="/live-audio"
          className="group flex min-h-56 flex-col rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-duskvorn-red hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-duskvorn-red dark:border-gray-800 dark:bg-duskvorn-charcoal"
        >
          <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-duskvorn-red/10 text-duskvorn-red">
            <Radio className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {t("liveAudio.pageTitle")}
          </h2>
          <p className="mt-2 flex-1 text-sm text-gray-600 dark:text-gray-400">
            {t("liveAudio.subtitle")}
          </p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-duskvorn-red">
            {t("liveAudio.goLive")}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </Link>

        <Link
          href="/live-video"
          className="group flex min-h-56 flex-col rounded-2xl border border-gray-200 bg-white p-6 transition hover:border-duskvorn-red hover:shadow-lg focus-visible:outline focus-visible:outline-2 focus-visible:outline-duskvorn-red dark:border-gray-800 dark:bg-duskvorn-charcoal"
        >
          <span className="mb-5 inline-flex h-12 w-12 items-center justify-center rounded-xl bg-duskvorn-red/10 text-duskvorn-red">
            <Video className="h-6 w-6" aria-hidden="true" />
          </span>
          <h2 className="text-xl font-bold text-gray-900 dark:text-white">
            {t("liveVideo.pageTitle")}
          </h2>
          <p className="mt-2 flex-1 text-sm text-gray-600 dark:text-gray-400">
            {t("liveVideo.subtitle")}
          </p>
          <span className="mt-6 inline-flex items-center gap-2 text-sm font-semibold text-duskvorn-red">
            {t("liveAudio.goLive")}
            <ArrowRight className="h-4 w-4 transition-transform group-hover:translate-x-1" aria-hidden="true" />
          </span>
        </Link>
      </section>
    </main>
  );
}
