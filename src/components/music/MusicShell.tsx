"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { useSession } from "next-auth/react";
import {
  Heart, ListPlus, Play, Search, UploadCloud, Disc3, Music2,
  ChevronRight, Compass, Users, ListMusic, History, ShieldCheck,
} from "lucide-react";
import { useMusicPlayer, type MusicTrack } from "./MusicPlayerProvider";
import MusicStudio, { type StudioTab } from "./MusicStudio";
import { useLanguage } from "@/contexts/LanguageContext";
import { formatTotalDuration } from "@/lib/music/duration";

type AlbumSummary = {
  id: string;
  title: string;
  coverUrl: string | null;
  artist: { id: string; displayName: string };
  _count: { tracks: number };
  totalDurationSec: number;
};

type ArtistSummary = {
  id: string;
  displayName: string;
  avatarUrl: string | null;
  verified: boolean;
  _count: { tracks: number; followers: number };
};

type PlaylistSummary = {
  id: string;
  name: string;
  coverUrl: string | null;
  tracks: Array<{ track: { coverUrl: string | null; album: { coverUrl: string | null } | null } }>;
};

// A horizontal row of small track cards - Recently Played, New
// Releases, Liked Music preview all share this exact card and the
// same "play this, then queue the rest of the row" behavior as every
// other track list in Music, so Next/Previous work here too.
function TrackRow({ tracks, onPlay, onLike }: { tracks: MusicTrack[]; onPlay: (track: MusicTrack, index: number) => void; onLike?: (id: string) => void }) {
  const { t } = useLanguage();
  return (
    <div className="flex gap-5 overflow-x-auto pb-3 -mx-1 px-1 no-scrollbar snap-x snap-mandatory">
      {tracks.map((track, index) => {
        const cover = track.coverUrl || track.album?.coverUrl || "/logo.png";
        return (
          <article key={track.id} className="group shrink-0 w-[min(42vw,190px)] sm:w-[190px] snap-start">
            <button
              type="button"
              onClick={() => onPlay(track, index)}
              className="relative aspect-square w-full rounded-[22px] overflow-hidden block bg-[#151515] ring-1 ring-white/10"
              aria-label={t("music.shell.playTrackAria", { title: track.title })}
            >
              <img src={cover} alt="" loading="lazy" className="w-full h-full object-cover group-hover:scale-[1.06] transition-transform duration-700 ease-out" />
              <span className="absolute inset-0 bg-gradient-to-t from-black/65 via-transparent to-transparent opacity-80" />
              <span className="absolute bottom-3 end-3 w-11 h-11 rounded-full bg-duskvorn-red text-white flex items-center justify-center shadow-xl shadow-black/40 translate-y-2 opacity-0 group-hover:translate-y-0 group-hover:opacity-100 group-focus-within:translate-y-0 group-focus-within:opacity-100 transition-all duration-300">
                <Play className="w-5 h-5 fill-current ms-0.5" />
              </span>
            </button>
            <div className="mt-3 flex items-start gap-2">
              <div className="min-w-0 flex-1">
                <div className="text-[14px] font-semibold text-gray-900 dark:text-white truncate">{track.title}</div>
                <div className="text-xs text-gray-500 dark:text-gray-400 truncate mt-1">{track.artist.displayName}</div>
              </div>
              {onLike && (
                <button type="button" onClick={() => onLike(track.id)} className="shrink-0 w-8 h-8 -mt-1 rounded-full text-gray-400 dark:text-white/40 hover:text-duskvorn-red hover:bg-gray-100 dark:hover:bg-white/5 flex items-center justify-center transition" aria-label={track.liked ? t("music.common.unlike") : t("music.common.like")}>
                  <Heart className={`w-4 h-4 ${track.liked ? "fill-duskvorn-red text-duskvorn-red" : ""}`} />
                </button>
              )}
            </div>
          </article>
        );
      })}
    </div>
  );
}

function SectionHeading({ title, href, t }: { title: string; href: string; t: (k: any, v?: any) => string }) {
  return (
    <div className="flex items-center justify-between mb-3">
      <h2 className="text-xl sm:text-2xl font-black tracking-tight text-gray-950 dark:text-white">{title}</h2>
      <Link href={href} className="text-[11px] uppercase tracking-[0.18em] font-bold text-gray-500 dark:text-gray-400 hover:text-duskvorn-red transition shrink-0">
        {t("music.shell.seeAll")}
      </Link>
    </div>
  );
}

export default function MusicShell() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const { data: session } = useSession();
  const [tracks, setTracks] = useState<MusicTrack[]>([]);
  const [matchingAlbums, setMatchingAlbums] = useState<
    { id: string; title: string; coverUrl: string | null; artist: { displayName: string } }[]
  >([]);
  const [trending, setTrending] = useState<MusicTrack[]>([]);
  const [europeanDiscoveries, setEuropeanDiscoveries] = useState<MusicTrack[]>([]);
  const [newReleases, setNewReleases] = useState<MusicTrack[]>([]);
  const [latestAlbums, setLatestAlbums] = useState<AlbumSummary[]>([]);
  const [popularArtists, setPopularArtists] = useState<ArtistSummary[]>([]);
  const [genres, setGenres] = useState<{ genre: string; count: number }[]>([]);
  const [recentlyPlayed, setRecentlyPlayed] = useState<MusicTrack[]>([]);
  const [recommendedTracks, setRecommendedTracks] = useState<MusicTrack[]>([]);
  const [likedPreview, setLikedPreview] = useState<MusicTrack[]>([]);
  const [yourPlaylists, setYourPlaylists] = useState<PlaylistSummary[]>([]);
  const [q, setQ] = useState("");
  const [studio, setStudio] = useState(false);
  const { play, addToQueue, clearQueue, current, dismissed, resume } = useMusicPlayer();
  const featuredTrack = current || trending[0] || newReleases[0] || tracks[0] || null;
  const featuredCover = featuredTrack?.coverUrl || featuredTrack?.album?.coverUrl || "/logo.png";

  // Real, database-backed homepage sections - each only renders when
  // it actually has data, never a fake/empty placeholder row. All of
  // it comes from one consolidated request instead of the up to 6-7
  // separate round trips this used to take before the page had
  // anything to show.
  useEffect(() => {
    fetch("/api/music/home", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: {
        trending?: MusicTrack[];
        europeanDiscoveries?: MusicTrack[];
        newReleases?: MusicTrack[];
        latestAlbums?: AlbumSummary[];
        popularArtists?: ArtistSummary[];
        genres?: { genre: string; count: number }[];
        recentlyPlayed?: MusicTrack[];
        likedPreview?: MusicTrack[];
        yourPlaylists?: PlaylistSummary[];
      } | null) => {
        if (!data) return;
        setTrending(data.trending || []);
        setEuropeanDiscoveries(data.europeanDiscoveries || []);
        setNewReleases(data.newReleases || []);
        setLatestAlbums(data.latestAlbums || []);
        setPopularArtists(data.popularArtists || []);
        setGenres(data.genres || []);
        setRecentlyPlayed(data.recentlyPlayed || []);
        setLikedPreview(data.likedPreview || []);
        setYourPlaylists(data.yourPlaylists || []);
      })
      .catch(() => {});
  }, [session?.user]);

  // Recommendations are served separately so the home feed stays resilient.
  useEffect(() => {
    let cancelled = false;
    fetch("/api/music/recommendations", { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : null))
      .then((data: { tracks?: MusicTrack[] } | null) => {
        if (!cancelled && data) setRecommendedTracks(data.tracks || []);
      })
      .catch(() => { if (!cancelled) setRecommendedTracks([]); });
    return () => { cancelled = true; };
  }, [session?.user]);

  // Lets other pages (the artist page's "Edit Profile"/"Manage in
  // Studio" links, most notably) deep-link straight into Studio
  // instead of duplicating its edit UI elsewhere - reuses the one
  // existing Studio rather than building a second management surface.
  const studioParam = searchParams.get("studio");
  const tabParam = searchParams.get("tab") as StudioTab | null;
  useEffect(() => {
    if (studioParam === "1") setStudio(true);
  }, [studioParam]);

  async function load() {
    const res = await fetch(`/api/music/tracks${q ? `?q=${encodeURIComponent(q)}` : ""}`, { cache: "no-store" });
    if (res.ok) setTracks(await res.json());
  }
  useEffect(() => { load(); }, [q]);

  // The main search bar only ever queried tracks (matched by title,
  // genre, or artist name) - a search for an album title turned up
  // nothing here even though /api/music/albums already supports the
  // same ?q= search. Surfacing album matches alongside track results
  // reuses that existing endpoint rather than building new search
  // infrastructure.
  useEffect(() => {
    if (!q) {
      setMatchingAlbums([]);
      return;
    }
    let cancelled = false;
    fetch(`/api/music/albums?q=${encodeURIComponent(q)}&limit=6`, { cache: "no-store" })
      .then((r) => (r.ok ? r.json() : []))
      .then((data) => { if (!cancelled) setMatchingAlbums(data); })
      .catch(() => {});
    return () => { cancelled = true; };
  }, [q]);

  const like = async (id: string) => {
    const res = await fetch("/api/music/tracks/like", { method:"POST", headers:{"Content-Type":"application/json"}, body:JSON.stringify({trackId:id})});
    if (!res.ok) return;
    const toggle = (list: MusicTrack[]) => list.map((t) => (t.id === id ? { ...t, liked: !t.liked } : t));
    setTracks(toggle);
    setTrending(toggle);
    setEuropeanDiscoveries(toggle);
    setNewReleases(toggle);
    setRecentlyPlayed(toggle);
    setRecommendedTracks(toggle);
    setLikedPreview(toggle);
  };

  return (
    <div className="music-theme-root min-h-screen bg-[#080808] text-white pb-32">
      {/* DuskVorn Music — editorial navigation */}
      <header className="music-dark-chrome sticky top-0 z-40 border-b border-white/[0.08] bg-[#080808]/90 backdrop-blur-2xl">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-7">
          <div className="h-[76px] flex items-center gap-4 sm:gap-8">
            <Link href="/music" className="flex items-center gap-3 shrink-0" aria-label="DuskVorn Music home">
              <div className="relative w-10 h-10 rounded-[14px] bg-duskvorn-red flex items-center justify-center shadow-[0_8px_30px_rgba(255,45,45,.25)]">
                <Music2 className="w-5 h-5 text-white" />
                <span className="absolute -inset-1 rounded-[17px] border border-duskvorn-red/30" />
              </div>
              <div className="hidden sm:block leading-none">
                <div className="music-brand-wordmark text-[15px] font-black tracking-[-0.04em] text-white"><span className="music-brand-dusk">Dusk</span><span className="music-brand-vorn text-duskvorn-red">Vorn</span><span className="text-duskvorn-red">.</span></div>
                <div className="mt-1.5 text-[9px] uppercase tracking-[0.28em] text-white/40">{t("music.shell.tagline")}</div>
              </div>
            </Link>
            <nav className="hidden lg:flex items-center gap-7 text-[13px] font-semibold text-white/45" aria-label={t("music.nav.discoverTitle")}>
              <Link href="/music" className="text-white hover:text-white transition">{t("music.nav.discoverTitle")}</Link>
              <Link href="/music/artists" className="hover:text-white transition">{t("music.nav.artistsTitle")}</Link>
              <Link href="/music/albums" className="hover:text-white transition">{t("music.nav.albumsTitle")}</Link>
              <Link href="/music/playlists" className="hover:text-white transition">{t("music.nav.playlistsTitle")}</Link>
            </nav>
            <div className="relative flex-1 max-w-[520px] ms-auto">
              <Search className="absolute start-4 top-1/2 -translate-y-1/2 w-4 h-4 text-white/35" />
              <input value={q} onChange={(e) => setQ(e.target.value)} placeholder={t("music.shell.searchPlaceholder")} aria-label={t("music.shell.searchPlaceholder")} className="w-full h-11 ps-11 pe-4 rounded-full bg-white/[0.055] border border-white/[0.09] text-white placeholder:text-white/35 focus:border-duskvorn-red/60 focus:bg-white/[0.08] outline-none transition text-sm" />
            </div>
            <button type="button" onClick={() => setStudio((v) => !v)} className="shrink-0 h-11 px-3 sm:px-5 rounded-full bg-white text-black hover:bg-duskvorn-red hover:text-white font-bold text-xs sm:text-sm flex items-center gap-2 transition-all duration-200">
              <UploadCloud className="w-4 h-4" />
              <span className="hidden sm:inline">{t("music.shell.studioLabel")}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="music-theme-content min-h-screen bg-[#080808] text-white pb-36 selection:bg-duskvorn-red/40">
        <div className="max-w-[1440px] mx-auto px-4 sm:px-7 pt-7 sm:pt-10 space-y-12 sm:space-y-16">
          {/* Cinematic editorial hero */}
          <section className="music-hero relative isolate overflow-hidden min-h-[430px] sm:min-h-[470px] rounded-[28px] sm:rounded-[36px] bg-[#101010] border border-white/[0.09]">
            <div className="absolute inset-0 -z-20">
              <img src={featuredCover} alt="" className="w-full h-full object-cover opacity-[0.19] blur-[2px] scale-105" />
            </div>
            <div className="absolute inset-0 -z-10 bg-gradient-to-r from-[#080808] via-[#080808]/95 to-[#080808]/45" />
            <div className="absolute inset-0 -z-10 bg-gradient-to-t from-[#080808]/90 via-transparent to-black/15" />
            <div className="absolute -top-40 end-0 -z-10 w-[520px] h-[520px] rounded-full bg-duskvorn-red/20 blur-[130px]" />
            <div className="relative grid lg:grid-cols-[1fr_420px] items-center gap-8 lg:gap-12 p-7 sm:p-12 lg:p-14 min-h-[430px] sm:min-h-[470px]">
              <div className="max-w-2xl flex flex-col justify-center">
                <div className="flex items-center gap-3 text-[10px] sm:text-xs font-bold uppercase tracking-[0.28em] text-white/55">
                  <span className="w-7 h-px bg-duskvorn-red" />
                  {t("music.shell.heroEyebrow")}
                  <span className="text-duskvorn-red"> / {t("music.shell.discoverMusicTitle")}</span>
                </div>
                <h1 className="mt-7 text-[clamp(2.8rem,7vw,6.6rem)] font-black tracking-[-0.075em] leading-[0.88]">
                  {t("music.shell.heroTitleLine1")}
                  <span className="block text-duskvorn-red">{t("music.shell.heroTitleLine2")}</span>
                </h1>
                <p className="mt-7 max-w-lg text-sm sm:text-base leading-7 text-white/55">{t("music.shell.heroSubtitle")}</p>
                <div className="flex flex-wrap items-center gap-3 mt-8">
                  <button type="button" onClick={() => featuredTrack && play(featuredTrack)} disabled={!featuredTrack} className="h-12 px-6 rounded-full bg-duskvorn-red text-white font-bold text-sm flex items-center gap-2 shadow-[0_8px_35px_rgba(255,45,45,.24)] hover:shadow-[0_8px_45px_rgba(255,45,45,.4)] hover:-translate-y-0.5 disabled:opacity-40 transition-all">
                    <Play className="w-4 h-4 fill-current" /> {t("music.shell.playSomething")}
                  </button>
                  <Link href="/music/discover?region=europe" className="h-12 px-6 rounded-full border border-white/15 bg-white/[0.045] hover:bg-white/10 text-white font-semibold text-sm flex items-center gap-2 transition">
                    <Compass className="w-4 h-4" /> {t("music.shell.discoverMusicTitle")} <ChevronRight className="w-4 h-4 rtl:rotate-180" />
                  </Link>
                  {current && dismissed && <button type="button" onClick={resume} className="h-12 px-4 rounded-full border border-white/10 bg-black/25 text-white/75 text-sm flex items-center gap-2 hover:bg-white/10 transition"><Play className="w-4 h-4" /> {t("music.player.continueListening")}</button>}
                </div>
                <div className="mt-10 text-[10px] uppercase tracking-[0.22em] text-white/35">{t("music.shell.tagline")}</div>
              </div>
              <div className="hidden lg:flex items-center justify-center">
                <div className="relative w-[330px] h-[330px]">
                  <div className="absolute inset-0 rounded-[32px] rotate-[-9deg] bg-duskvorn-red/25 blur-3xl" />
                  <div className="absolute inset-5 rounded-[30px] border border-white/15 bg-white/[0.05] rotate-[8deg] backdrop-blur-sm" />
                  <div className="absolute inset-0 rounded-[28px] overflow-hidden border border-white/15 shadow-[0_35px_100px_rgba(0,0,0,.6)]">
                    <img src={featuredCover} alt="" className="w-full h-full object-cover" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/10" />
                    <div className="absolute bottom-6 inset-x-6">
                      <div className="text-[9px] uppercase tracking-[0.28em] text-white/55">{t("music.shell.heroEyebrow")}</div>
                      <div className="mt-2 text-2xl font-black tracking-tight truncate">{featuredTrack?.title || t("music.shell.emptyTitle")}</div>
                      <div className="mt-1 text-sm text-white/60 truncate">{featuredTrack?.artist.displayName || "Discover independent artists"}</div>
                    </div>
                    <button type="button" onClick={() => featuredTrack && play(featuredTrack)} disabled={!featuredTrack} aria-label={t("music.shell.playSomething")} className="absolute top-5 end-5 w-12 h-12 rounded-full bg-duskvorn-red text-white flex items-center justify-center shadow-xl hover:scale-105 transition disabled:opacity-40"><Play className="w-5 h-5 fill-current ms-0.5" /></button>
                  </div>
                </div>
              </div>
            </div>
          </section>

        {/* Studio */}
        {studio && (
          <MusicStudio
            onClose={() => setStudio(false)}
            onTrackChange={load}
            initialTab={tabParam || undefined}
          />
        )}

        {/* Quick navigation */}
        <section className="grid grid-cols-2 sm:grid-cols-4 gap-3">
          {[
            [t("music.nav.discoverTitle"), t("music.nav.discoverDesc"), Compass, "/music/discover"],
            [t("music.nav.albumsTitle"), t("music.nav.albumsDesc"), Disc3, "/music/albums"],
            [t("music.nav.artistsTitle"), t("music.nav.artistsDesc"), Users, "/music/artists"],
            [t("music.nav.queueTitle"), t("music.nav.queueDesc"), ListPlus, "/music/queue"],
            [t("music.nav.likedTitle"), t("music.nav.likedDesc"), Heart, "/music/liked"],
            [t("music.nav.playlistsTitle"), t("music.nav.playlistsDesc"), ListMusic, "/music/playlists"],
            [t("music.nav.historyTitle"), t("music.nav.historyDesc"), History, "/music/history"],
          ].map(([name, description, Icon, href]) => (
            <Link
              key={String(href)}
              href={String(href)}
              className="group text-start rounded-2xl border border-gray-200 dark:border-white/10 bg-white dark:bg-white/[0.035] p-4 hover:-translate-y-0.5 hover:border-duskvorn-red/35 hover:shadow-lg hover:shadow-black/[0.04] dark:hover:shadow-black/20 transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-duskvorn-red"
            >
              <div className="w-10 h-10 rounded-xl bg-gray-200 dark:bg-white/10 flex items-center justify-center group-hover:bg-duskvorn-red group-hover:text-white transition">
                {(() => {
                  const IconComponent = Icon as React.ElementType;
                  return <IconComponent className="w-5 h-5" />;
                })()}
              </div>
              <div className="font-bold mt-3">{String(name)}</div>
              <div className="text-xs text-gray-500 mt-1">{String(description)}</div>
            </Link>
          ))}
        </section>

        {/* Matching albums (search) */}
        {q && matchingAlbums.length > 0 && (
          <section>
            <h2 className="text-lg font-black mb-3">{t("music.shell.matchingAlbumsHeading")}</h2>
            <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
              {matchingAlbums.map((album) => (
                <Link
                  key={album.id}
                  href={`/music/albums/${album.id}`}
                  className="shrink-0 w-32 rounded-2xl border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.035] overflow-hidden hover:border-duskvorn-red/30 transition"
                >
                  <div className="aspect-square bg-gray-200 dark:bg-white/5">
                    {album.coverUrl ? (
                      <img src={album.coverUrl} alt="" className="w-full h-full object-cover" />
                    ) : (
                      <div className="w-full h-full flex items-center justify-center">
                        <Disc3 className="w-8 h-8 text-gray-300 dark:text-white/20" />
                      </div>
                    )}
                  </div>
                  <div className="p-2.5">
                    <div className="text-sm font-bold truncate">{album.title}</div>
                    <div className="text-xs text-gray-500 truncate">{album.artist.displayName}</div>
                  </div>
                </Link>
              ))}
            </div>
          </section>
        )}

        {!q && (
          <>
            {recentlyPlayed.length > 0 && (
              <section>
                <SectionHeading title={t("music.nav.historyTitle")} href="/music/history" t={t} />
                <TrackRow
                  tracks={recentlyPlayed}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    recentlyPlayed.slice(index + 1).forEach((tr) => addToQueue(tr));
                  }}
                />
              </section>
            )}

            {recommendedTracks.length > 0 && (
              <section>
                <SectionHeading title={t("music.shell.discoverMusicTitle")} href="/music/discover" t={t} />
                <TrackRow
                  tracks={recommendedTracks}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    recommendedTracks.slice(index + 1).forEach((nextTrack) => addToQueue(nextTrack));
                  }}
                />
              </section>
            )}

            {trending.length > 0 && (
              <section>
                <SectionHeading title={t("music.shell.trendingHeading")} href="/music/discover" t={t} />
                <TrackRow
                  tracks={trending}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    trending.slice(index + 1).forEach((tr) => addToQueue(tr));
                  }}
                />
              </section>
            )}

            {europeanDiscoveries.length > 0 && (
              <section>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2">
                    <h2 className="text-lg sm:text-xl font-black">{t("music.shell.discoverMusicTitle")}</h2>
                    <span className="px-2 py-1 rounded-full text-[10px] font-bold tracking-[0.16em] bg-duskvorn-red/10 text-duskvorn-red border border-duskvorn-red/20">EUROPE</span>
                  </div>
                  <Link href="/music/discover?region=europe" className="text-xs font-bold text-duskvorn-red hover:underline shrink-0 flex items-center gap-1">
                    {t("music.shell.seeAll")}
                    <ChevronRight className="w-3.5 h-3.5 rtl:rotate-180" />
                  </Link>
                </div>
                <TrackRow
                  tracks={europeanDiscoveries}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    europeanDiscoveries.slice(index + 1).forEach((nextTrack) => addToQueue(nextTrack));
                  }}
                />
              </section>
            )}

            {yourPlaylists.length > 0 && (
              <section>
                <SectionHeading title={t("music.nav.playlistsTitle")} href="/music/playlists" t={t} />
                <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                  {yourPlaylists.map((playlist) => {
                    const cover =
                      playlist.coverUrl ||
                      playlist.tracks[0]?.track.coverUrl ||
                      playlist.tracks[0]?.track.album?.coverUrl ||
                      "/logo.png";
                    return (
                      <Link
                        key={playlist.id}
                        href={`/music/playlists/${playlist.id}`}
                        className="group shrink-0 w-36"
                      >
                        <div className="w-36 h-36 rounded-2xl overflow-hidden">
                          <img src={cover} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        </div>
                        <div className="mt-2 text-sm font-bold truncate">{playlist.name}</div>
                      </Link>
                    );
                  })}
                </div>
              </section>
            )}

            {likedPreview.length > 0 && (
              <section>
                <SectionHeading title={t("music.nav.likedTitle")} href="/music/liked" t={t} />
                <TrackRow
                  tracks={likedPreview}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    likedPreview.slice(index + 1).forEach((tr) => addToQueue(tr));
                  }}
                />
              </section>
            )}

            {newReleases.length > 0 && (
              <section>
                <SectionHeading title={t("music.shell.newReleasesHeading")} href="/music/discover" t={t} />
                <TrackRow
                  tracks={newReleases}
                  onLike={like}
                  onPlay={(track, index) => {
                    clearQueue();
                    play(track);
                    newReleases.slice(index + 1).forEach((tr) => addToQueue(tr));
                  }}
                />
              </section>
            )}

            {latestAlbums.length > 0 && (
              <section>
                <SectionHeading title={t("music.shell.latestAlbumsHeading")} href="/music/albums" t={t} />
                <div className="flex gap-3 overflow-x-auto pb-1 no-scrollbar">
                  {latestAlbums.map((album) => (
                    <Link key={album.id} href={`/music/albums/${album.id}`} className="group shrink-0 w-36">
                      <div className="w-36 h-36 rounded-2xl overflow-hidden bg-gray-200 dark:bg-white/5">
                        {album.coverUrl ? (
                          <img src={album.coverUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Disc3 className="w-8 h-8 text-gray-300 dark:text-white/20" />
                          </div>
                        )}
                      </div>
                      <div className="mt-2 text-sm font-bold truncate">{album.title}</div>
                      <div className="text-xs text-gray-500 truncate">
                        {album.artist.displayName}
                        {album.totalDurationSec > 0 && ` • ${formatTotalDuration(album.totalDurationSec, t)}`}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {popularArtists.length > 0 && (
              <section>
                <SectionHeading title={t("music.shell.popularArtistsHeading")} href="/music/artists" t={t} />
                <div className="flex gap-4 overflow-x-auto pb-1 no-scrollbar">
                  {popularArtists.map((artist) => (
                    <Link key={artist.id} href={`/music/artists/${artist.id}`} className="group shrink-0 w-28 text-center">
                      <div className="w-28 h-28 rounded-full overflow-hidden bg-gray-200 dark:bg-white/5 mx-auto">
                        {artist.avatarUrl ? (
                          <img src={artist.avatarUrl} alt="" className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500" />
                        ) : (
                          <div className="w-full h-full flex items-center justify-center">
                            <Users className="w-8 h-8 text-gray-300 dark:text-white/20" />
                          </div>
                        )}
                      </div>
                      <div className="mt-2 flex min-w-0 items-center justify-center gap-1 text-sm font-bold">
                        <span className="truncate">{artist.displayName}</span>
                        {artist.verified && <ShieldCheck className="w-3.5 h-3.5 text-duskvorn-red shrink-0" aria-label={t("music.artistDetail.verifiedAria")} />}
                      </div>
                    </Link>
                  ))}
                </div>
              </section>
            )}

            {genres.length > 0 && (
              <section>
                <h2 className="text-lg sm:text-xl font-black mb-3">{t("music.shell.genresHeading")}</h2>
                <div className="flex flex-wrap gap-2">
                  {genres.map((g) => (
                    <Link
                      key={g.genre}
                      href={`/music/discover?genre=${encodeURIComponent(g.genre)}`}
                      className="px-3.5 py-1.5 rounded-full text-sm font-medium bg-gray-100 dark:bg-white/10 text-gray-600 dark:text-gray-300 hover:bg-duskvorn-red hover:text-white transition"
                    >
                      {g.genre} <span className="opacity-60">({g.count})</span>
                    </Link>
                  ))}
                </div>
              </section>
            )}
          </>
        )}

        {/* Discover */}
        <section>
          <div className="flex items-end justify-between mb-5">
            <div>
              <div className="text-xs uppercase tracking-[0.2em] text-duskvorn-red font-bold">
                {t("music.shell.listenNowEyebrow")}
              </div>
              <h2 className="text-2xl sm:text-3xl font-black mt-1">
                {t("music.shell.discoverMusicTitle")}
              </h2>
            </div>

            <div className="text-xs text-gray-500">
              {t(tracks.length === 1 ? "music.count.tracksOne" : "music.count.tracksOther", { count: tracks.length })}
            </div>
          </div>

          {!tracks.length ? (
            <div className="rounded-[24px] border border-dashed border-gray-300 dark:border-white/10 py-20 text-center">
              <Music2 className="w-10 h-10 mx-auto text-gray-300 dark:text-white/20" />
              <div className="font-bold mt-4">{t("music.shell.emptyTitle")}</div>
              <div className="text-sm text-gray-500 mt-2">
                {t("music.shell.emptyBody")}
              </div>
            </div>
          ) : (
            <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
              {tracks.map((track, index) => {
                const cover = track.coverUrl || track.album?.coverUrl || "/logo.png";

                return (
                  <article
                    key={track.id}
                    className="group relative overflow-hidden rounded-[22px] border border-gray-200 dark:border-white/10 bg-gray-50 dark:bg-white/[0.035] hover:-translate-y-1 hover:border-duskvorn-red/30 transition-all duration-300"
                  >
                    <div className="relative aspect-[1.55] overflow-hidden bg-gray-200 dark:bg-white/5">
                      <img
                        src={cover}
                        alt=""
                        className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-700"
                      />

                      <div className="absolute inset-0 bg-gradient-to-t from-black/80 via-black/10 to-transparent" />

                      <div className="absolute top-3 start-3 px-2.5 py-1 rounded-full bg-black/45 backdrop-blur text-[10px] text-white/80">
                        #{String(index + 1).padStart(2, "0")}
                      </div>

                      <button
                        type="button"
                        onClick={() => {
                          // Queues the rest of the visible grid behind
                          // this track, same fix as TrackList - Next/
                          // Previous otherwise have nothing to
                          // advance to after playing a card directly.
                          clearQueue();
                          play(track);
                          tracks.slice(index + 1).forEach((t) => addToQueue(t));
                        }}
                        className="absolute bottom-4 start-4 w-12 h-12 rounded-full bg-duskvorn-red text-white flex items-center justify-center shadow-xl shadow-black/30 active:scale-95 transition"
                        aria-label={t("music.shell.playTrackAria", { title: track.title })}
                      >
                        <Play className="w-5 h-5 fill-current ml-0.5" />
                      </button>

                      <button
                        type="button"
                        onClick={() => addToQueue(track)}
                        className="absolute bottom-4 end-4 w-10 h-10 rounded-full bg-black/50 backdrop-blur text-white flex items-center justify-center hover:bg-black/70 transition"
                        aria-label={t("music.common.addToQueue")}
                      >
                        <ListPlus className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-4">
                      <div className="flex items-start gap-3">
                        <div className="min-w-0 flex-1">
                          <h3 className="font-bold truncate">{track.title}</h3>
                          <p className="text-sm text-gray-500 truncate mt-1">
                            {track.artist.displayName}
                          </p>
                        </div>

                        <button
                          type="button"
                          onClick={() => like(track.id)}
                          className="shrink-0 w-9 h-9 rounded-full hover:bg-gray-200 dark:hover:bg-white/10 flex items-center justify-center"
                          aria-label={track.liked ? t("music.common.unlike") : t("music.common.like")}
                        >
                          <Heart
                            className={`w-4 h-4 ${
                              track.liked
                                ? "fill-duskvorn-red text-duskvorn-red"
                                : "text-gray-400"
                            }`}
                          />
                        </button>
                      </div>

                      <div className="flex items-center gap-2 mt-3 text-[11px] text-gray-500">
                        {track.genre && (
                          <span className="px-2.5 py-1 rounded-full bg-gray-200 dark:bg-white/10">
                            {track.genre}
                          </span>
                        )}

                        {track.album?.title && (
                          <span className="truncate">
                            {track.album.title}
                          </span>
                        )}

                        <ChevronRight className="w-3 h-3 ms-auto opacity-40 rtl:-scale-x-100" />
                      </div>
                    </div>
                  </article>
                );
              })}
            </div>
          )}
        </section>
        </div>
      </div>
    </div>
  );

}
