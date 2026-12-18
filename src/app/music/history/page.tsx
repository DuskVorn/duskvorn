"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import TrackList from "@/components/music/TrackList";
import { type MusicTrack } from "@/components/music/MusicPlayerProvider";
import { useLanguage } from "@/contexts/LanguageContext";

export default function MusicHistoryPage() {
  const { t } = useLanguage();
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    fetch("/api/music/library", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : { history: [], likes: [] }))
      .then((data) => {
        const likedIds = new Set<string>((data.likes || []).map((l: { trackId: string }) => l.trackId));
        const seen = new Set<string>();
        const recent: MusicTrack[] = [];
        for (const entry of data.history || []) {
          if (seen.has(entry.track.id)) continue;
          seen.add(entry.track.id);
          recent.push({ ...entry.track, liked: likedIds.has(entry.track.id) });
        }
        setTracks(recent);
      })
      .catch(() => {})
      .finally(() => setLoading(false));
  }, []);

  const like = async (id: string) => {
    const res = await fetch("/api/music/tracks/like", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ trackId: id }),
    });
    if (res.ok) {
      setTracks((prev) => prev.map((t) => (t.id === id ? { ...t, liked: !t.liked } : t)));
    }
  };

  return (
    <div className="music-theme-root min-h-screen bg-[#080808] text-white pb-36">
      <header className="sticky top-0 z-30 border-b border-white/[0.08] bg-[#080808]/90 backdrop-blur-2xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-7 py-3 flex items-center gap-3">
          <Link href="/music" className="w-9 h-9 rounded-full flex items-center justify-center hover:bg-gray-100 dark:hover:bg-white/10" aria-label={t("music.common.backToMusic")}>
            <ArrowLeft className="w-5 h-5 rtl:-scale-x-100" />
          </Link>
          <div className="font-black text-lg">{t("music.history.title")}</div>
        </div>
      </header>

      <div className="max-w-[1440px] mx-auto px-4 sm:px-7 py-6 sm:py-8">
        {loading ? (
          <div className="py-16 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-duskvorn-red border-t-transparent" />
          </div>
        ) : (
          <TrackList
            tracks={tracks}
            onLike={like}
            showAlbum
            showIndex={false}
            emptyTitle={t("music.history.emptyTitle")}
            emptyDescription={t("music.history.emptyBody")}
          />
        )}
      </div>
    </div>
  );
}
