"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useCallback } from "react";
import Link from "next/link";
import { Sparkles, TrendingUp, Search, Users } from "lucide-react";
import PostCard from "@/components/PostCard";
import { useLanguage } from "@/contexts/LanguageContext";
import PageHeader from "@/components/ui/PageHeader";
import EmptyState from "@/components/ui/EmptyState";

type Tab = "forYou" | "trending" | "people" | "communities";

interface Post {
  id: string;
  content: string;
  imageUrl?: string;
  createdAt: string;
  views?: number;
  author: {
    id: string;
    username: string;
    name: string;
    avatarUrl?: string;
    badgeType?: string | null;
  };
  _count: {
    likes: number;
    comments: number;
    reposts: number;
    quotedBy: number;
  };
  liked?: boolean;
}

interface PersonResult {
  id: string;
  username: string;
  name: string;
  avatarUrl?: string;
  badgeType?: string | null;
}

interface CommunityPreview {
  id: string;
  name: string;
  description: string;
  memberCount: number;
  isMember: boolean;
}

export default function ExplorePage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { t } = useLanguage();

  const [tab, setTab] = useState<Tab>("forYou");
  const [posts, setPosts] = useState<Post[]>([]);
  const [people, setPeople] = useState<PersonResult[]>([]);
  const [peopleQuery, setPeopleQuery] = useState("");
  const [communities, setCommunities] = useState<CommunityPreview[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (status === "unauthenticated") router.push("/login");
  }, [status, router]);

  const fetchPosts = useCallback(async (sort: "forYou" | "trending") => {
    setLoading(true);
    setError(null);
    try {
      const res = await fetch(`/api/posts/explore?sort=${sort}`);
      if (!res.ok) throw new Error("Failed to fetch");
      const data = await res.json();
      setPosts(data.posts || data || []);
    } catch (err) {
      setError(err instanceof Error ? err.message : t("explore.errFailedLoad"));
    } finally {
      setLoading(false);
    }
  }, [t]);

  const fetchPeople = useCallback(async (query: string) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/search?q=${encodeURIComponent(query)}&type=users`);
      const data = await res.json();
      setPeople(data.users || []);
    } finally {
      setLoading(false);
    }
  }, []);

  const fetchCommunities = useCallback(async () => {
    setLoading(true);
    try {
      const res = await fetch("/api/communities?limit=6");
      const data = await res.json();
      setCommunities(data.items || []);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    if (status !== "authenticated") return;
    if (tab === "forYou") fetchPosts("forYou");
    else if (tab === "trending") fetchPosts("trending");
    else if (tab === "communities") fetchCommunities();
    else if (tab === "people" && peopleQuery.trim().length >= 2) fetchPeople(peopleQuery);
    else if (tab === "people") setPeople([]);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [status, tab]);

  const submitPeopleSearch = (e: React.FormEvent) => {
    e.preventDefault();
    if (peopleQuery.trim().length >= 2) fetchPeople(peopleQuery);
  };

  const TABS: { key: Tab; label: string }[] = [
    { key: "forYou", label: t("explore.tabs.forYou") },
    { key: "trending", label: t("explore.tabs.trending") },
    { key: "people", label: t("explore.tabs.people") },
    { key: "communities", label: t("explore.tabs.communities") },
  ];

  if (status === "loading") {
    return <div className="flex items-center justify-center min-h-screen">{t("action.loading")}</div>;
  }

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <PageHeader
        icon={Sparkles}
        title={t("explore.title")}
        back={() => router.push("/")}
        className="-mx-4 mb-5 border-b border-gray-200/80 pb-4 dark:border-gray-800/80 sm:mb-6"
      />

      <div className="mb-6 -mt-1 flex gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-white/[0.03]">
        {TABS.map((tb) => (
          <button
            key={tb.key}
            type="button"
            onClick={() => setTab(tb.key)}
            className={`min-h-11 flex-1 rounded-xl px-2 py-3 text-sm font-semibold transition-colors ${
              tab === tb.key
                ? "bg-white text-duskvorn-red shadow-sm dark:bg-white/[0.09] dark:text-white"
                : "border-transparent text-gray-500 hover:text-gray-900 dark:text-gray-400 dark:hover:text-white"
            }`}
          >
            {tb.label}
          </button>
        ))}
      </div>

      {error && (
        <div role="alert" aria-live="polite" className="mb-5 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700 dark:border-red-900/60 dark:bg-red-950/30 dark:text-red-200">
          {error}
        </div>
      )}

      {(tab === "forYou" || tab === "trending") && (
        loading ? (
          <div className="py-16 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-duskvorn-red border-t-transparent" />
          </div>
        ) : posts.length === 0 ? (
          <EmptyState icon={tab === "trending" ? TrendingUp : Sparkles} title={t("explore.noTrending")} />
        ) : (
          <div className="divide-y divide-gray-200/80 dark:divide-gray-800/80">
            {posts.map((post) => (
              <PostCard key={post.id} post={post} onUpdate={() => fetchPosts(tab === "trending" ? "trending" : "forYou")} />
            ))}
          </div>
        )
      )}

      {tab === "people" && (
        <div>
          <form onSubmit={submitPeopleSearch} role="search" className="relative mb-5">
            <Search className="w-4 h-4 absolute left-3.5 top-1/2 -translate-y-1/2 text-gray-400" />
            <input
              value={peopleQuery}
              onChange={(e) => setPeopleQuery(e.target.value)}
              placeholder={t("explore.people.searchPlaceholder")}
              aria-label={t("explore.people.searchPlaceholder")}
              className="min-h-12 w-full rounded-xl border border-gray-200 bg-white py-3 pl-10 pr-4 text-sm text-gray-900 outline-none transition-colors placeholder:text-gray-500 focus:border-duskvorn-red/50 focus:ring-2 focus:ring-duskvorn-red/10 dark:border-gray-800 dark:bg-duskvorn-charcoal dark:text-white dark:placeholder:text-gray-400"
            />
          </form>
          {loading ? (
            <div className="py-16 flex justify-center">
              <div className="animate-spin rounded-full h-8 w-8 border-2 border-duskvorn-red border-t-transparent" />
            </div>
          ) : people.length === 0 ? (
            <EmptyState
              icon={Search}
              title={t("explore.people.emptyTitle")}
              body={peopleQuery.trim().length >= 2 ? t("explore.people.emptyBody") : undefined}
            />
          ) : (
            <div className="divide-y divide-gray-200/80 dark:divide-gray-800/80">
              {people.map((p) => (
                <Link
                  key={p.id}
                  href={`/profile/${p.username}`}
                  className="flex min-h-[68px] items-center gap-3 px-3 py-3 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                >
                  <img src={p.avatarUrl || "/default-avatar.png"} alt="" className="w-11 h-11 rounded-full object-cover shrink-0" />
                  <div className="min-w-0">
                    <div className="font-bold truncate">{p.name || p.username}</div>
                    <div className="text-sm text-gray-500 dark:text-white/50 truncate"><bdi>@{p.username}</bdi></div>
                  </div>
                </Link>
              ))}
            </div>
          )}
        </div>
      )}

      {tab === "communities" && (
        loading ? (
          <div className="py-16 flex justify-center">
            <div className="animate-spin rounded-full h-8 w-8 border-2 border-duskvorn-red border-t-transparent" />
          </div>
        ) : communities.length === 0 ? (
          <EmptyState icon={Users} title={t("communities.emptyTitle")} body={t("communities.emptyBody")} />
        ) : (
          <div>
            <div className="mb-5 divide-y divide-gray-200/80 dark:divide-gray-800/80">
              {communities.map((c) => (
                <Link
                  key={c.id}
                  href={`/communities/${c.id}`}
                  className="flex min-h-[76px] items-center justify-between gap-3 px-3 py-4 transition-colors hover:bg-gray-50 dark:hover:bg-white/[0.04]"
                >
                  <div className="min-w-0">
                    <div className="font-bold truncate">{c.name}</div>
                    <div className="text-xs text-gray-500 dark:text-white/40 truncate">{c.description}</div>
                  </div>
                  <span className="text-xs text-gray-500 dark:text-white/40 shrink-0">
                    {t(c.memberCount === 1 ? "communities.memberCountOne" : "communities.memberCountOther", { n: c.memberCount })}
                  </span>
                </Link>
              ))}
            </div>
            <Link href="/communities" className="inline-flex min-h-11 items-center text-sm font-semibold text-duskvorn-red hover:underline">
              {t("communities.title")} →
            </Link>
          </div>
        )
      )}
    </div>
  );
}
