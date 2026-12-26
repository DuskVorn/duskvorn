"use client";

import { useSession } from "next-auth/react";
import { useRouter } from "next/navigation";
import { useEffect, useState, useMemo } from "react";
import Link from "next/link";
import { Heart, MessageCircle, Repeat, UserPlus, BadgeCheck, Loader2, Mail, Scale, Store, Bell, Megaphone, RefreshCw } from "lucide-react";
import { useLanguage } from "@/contexts/LanguageContext";
import EmptyState from "@/components/ui/EmptyState";
import { useUnreadCount } from "@/contexts/UnreadCountContext";
import VerifiedBadge from "@/components/VerifiedBadge";
import { getNotificationHref, NOTIFICATION_FALLBACK_ACTION } from "@/lib/notification-links";
import { classifyAnnouncementActionUrl } from "@/lib/announcements/types";

interface FromUser {
  id: string;
  username: string;
  name: string;
  avatarUrl?: string;
  badgeType?: string | null;
  followStatus?: "following" | "requested" | "none";
}

interface AnnouncementSummary {
  id: string;
  title: string;
  body: string;
  type: string;
  imageUrl: string | null;
  actionUrl: string | null;
}

interface Notification {
  id: string;
  type: "like" | "comment_like" | "comment" | "reply" | "follow" | "follow_back" | "follow_request" | "repost" | "comment_repost" | "message" | "post_from_subscription" | "announcement";
  read: boolean;
  createdAt: string;
  fromUser: FromUser;
  post?: {
    id: string;
    content: string;
  };
  // Set only on "comment"/"reply" notifications - the exact comment or
  // reply that triggered this notification, so a tap can jump straight
  // to it instead of opening the post at the top of its comment list.
  commentId?: string | null;
  // Set only on "announcement" notifications (src/lib/announcements/) -
  // the admin broadcast this row represents. See GET /api/notifications'
  // `announcement` include.
  announcement?: AnnouncementSummary | null;
}

// ─── A grouped row: one or more original notifications of the same type,
// on the same target (post, or "follow" globally), collapsed into one row ──
interface GroupedNotification {
  key: string;
  type: Notification["type"];
  users: FromUser[];
  latestDate: string;
  postId?: string;
  postContent?: string;
  // Only ever set on an ungrouped "comment"/"reply" row (see
  // GROUPABLE_TYPES below - those two types never merge into a group of
  // several people, so this always identifies one exact comment).
  commentId?: string | null;
  // Only ever set on an ungrouped "announcement" row - see Notification.
  announcement?: AnnouncementSummary | null;
  read: boolean;
  // Every underlying Notification.id this row represents - a click marks
  // ALL of them read (not just the group's synthetic key), since one row
  // can stand in for several real notifications once grouped.
  ids: string[];
}

const GROUPABLE_TYPES = new Set<Notification["type"]>(["like", "comment_like", "repost", "comment_repost", "follow", "follow_back"]);

function groupNotifications(list: Notification[]): GroupedNotification[] {
  const result: GroupedNotification[] = [];
  const indexByKey = new Map<string, number>();

  for (const n of list) {
    if (!GROUPABLE_TYPES.has(n.type)) {
      result.push({
        key: n.id,
        type: n.type,
        users: [n.fromUser],
        latestDate: n.createdAt,
        postId: n.post?.id,
        postContent: n.post?.content,
        commentId: n.commentId,
        announcement: n.announcement,
        read: n.read,
        ids: [n.id],
      });
      continue;
    }

    const groupKey = `${n.type}:${n.post?.id || "global"}`;
    const existingIndex = indexByKey.get(groupKey);
    if (existingIndex !== undefined) {
      const g = result[existingIndex];
      // Avoid double-counting the same user twice within a group
      if (!g.users.some((u) => u.id === n.fromUser.id)) {
        g.users.push(n.fromUser);
      }
      g.read = g.read && n.read;
      g.ids.push(n.id);
    } else {
      indexByKey.set(groupKey, result.length);
      result.push({
        key: groupKey,
        type: n.type,
        users: [n.fromUser],
        latestDate: n.createdAt,
        postId: n.post?.id,
        postContent: n.post?.content,
        read: n.read,
        ids: [n.id],
      });
    }
  }

  return result;
}

type FilterTab = "all" | "verified" | "follows";

export default function NotificationsPage() {
  const { data: session, status } = useSession();
  const router = useRouter();
  const { t } = useLanguage();
  const { refreshUnreadCount } = useUnreadCount();
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [loading, setLoading] = useState(true);
  const [fetchError, setFetchError] = useState(false);
  const [activeTab, setActiveTab] = useState<FilterTab>("all");
  const [followingBack, setFollowingBack] = useState<Record<string, "idle" | "loading" | "done">>({});

  useEffect(() => {
    if (status === "unauthenticated") {
      router.push("/login");
    }
  }, [status, router]);

  useEffect(() => {
    if (status === "authenticated") {
      fetchNotifications();
    }
  }, [status]);

  const fetchNotifications = async () => {
    setFetchError(false);
    try {
      const res = await fetch("/api/notifications");
      if (!res.ok) {
        setFetchError(true);
        return;
      }
      const data = await res.json();
      setNotifications(Array.isArray(data) ? data : []);
    } catch (error) {
      console.error("Error fetching notifications:", error);
      setFetchError(true);
    } finally {
      setLoading(false);
    }
  };

  // Explicit "Mark all as read" only - opening/loading this page must
  // NOT blindly mark everything read (confirmed bug: a useEffect here
  // used to fire this on every mount the moment any unread notification
  // existed, with no user action at all).
  const markAllAsRead = async () => {
    try {
      const res = await fetch("/api/notifications", { method: "PUT" });
      if (res.ok) {
        setNotifications((prev) => prev.map((n) => ({ ...n, read: true })));
        refreshUnreadCount();
      }
    } catch (error) {
      console.error("Error marking notifications read:", error);
    }
  };

  // Marks exactly the notifications behind one row read (a grouped row
  // can represent several underlying ids) - fired on click, in parallel,
  // fire-and-forget so navigation isn't held up waiting on it.
  const markOneRead = (ids: string[]) => {
    const unreadIds = ids.filter(
      (id) => notifications.find((n) => n.id === id)?.read === false
    );
    if (unreadIds.length === 0) return;

    setNotifications((prev) =>
      prev.map((n) => (unreadIds.includes(n.id) ? { ...n, read: true } : n))
    );
    refreshUnreadCount();

    Promise.all(
      unreadIds.map((id) =>
        fetch(`/api/notifications/${id}`, { method: "PUT" }).catch(() => {})
      )
    );
  };

  const handleFollowBack = async (username: string, userId: string) => {
    setFollowingBack((prev) => ({ ...prev, [userId]: "loading" }));
    try {
      const res = await fetch(`/api/users/${username}/follow`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "follow" }),
      });
      if (res.ok) {
        const result = await res.json();
        if (result.following === true || result.requested === true) {
          const followStatus = result.following ? "following" : "requested";
          setNotifications((prev) =>
            prev.map((notification) =>
              notification.fromUser.id === userId
                ? { ...notification, fromUser: { ...notification.fromUser, followStatus } }
                : notification
            )
          );
          setFollowingBack((prev) => ({ ...prev, [userId]: "done" }));
        } else {
          // The route is a toggle: a false result means it removed a
          // relationship rather than following. Re-read server state so
          // the UI never claims success based only on HTTP 200.
          await fetchNotifications();
          setFollowingBack((prev) => ({ ...prev, [userId]: "idle" }));
        }
      } else {
        setFollowingBack((prev) => ({ ...prev, [userId]: "idle" }));
      }
    } catch (error) {
      console.error("Follow back error:", error);
      setFollowingBack((prev) => ({ ...prev, [userId]: "idle" }));
    }
  };

  const getIcon = (type: string) => {
    switch (type) {
      case "like":
      case "comment_like":
        return <Heart className="w-4 h-4 text-red-500 fill-red-500" />;
      case "comment":
      case "reply":
        return <MessageCircle className="w-4 h-4 text-blue-500" />;
      case "follow":
      case "follow_back":
      case "follow_request":
        return <UserPlus className="w-4 h-4 text-green-500" />;
      case "repost":
      case "comment_repost":
        return <Repeat className="w-4 h-4 text-green-500" />;
      case "message":
        return <Mail className="w-4 h-4 text-duskvorn-red" />;
      case "post_from_subscription":
        return <Bell className="w-4 h-4 text-duskvorn-red" />;
      case "appeal_resolved":
        return <Scale className="w-4 h-4 text-duskvorn-red" />;
      case "listing_approved":
      case "listing_rejected":
      case "listing_removed":
        return <Store className="w-4 h-4 text-duskvorn-red" />;
      case "announcement":
        return <Megaphone className="w-4 h-4 text-duskvorn-red" />;
      default:
        return null;
    }
  };

  // ─── Action text WITHOUT the name(s), which render separately ──────
  const getActionSuffix = (type: string, count: number) => {
    const plural = count > 1;
    switch (type) {
      case "like":
        return plural ? t("notifications.likedPostSuffixPlural") : t("notifications.likedPostSuffix");
      case "comment_like":
        return t("notifications.likedCommentSuffix");
      case "comment":
        return t("notifications.commentedPostSuffix");
      case "reply":
        return t("notifications.repliedCommentSuffix");
      case "follow":
        return plural ? t("notifications.startedFollowingSuffixPlural") : t("notifications.startedFollowingSuffix");
      case "follow_back":
        return plural ? t("notifications.followedYouBackSuffixPlural") : t("notifications.followedYouBackSuffix");
      case "follow_request":
        return t("notifications.followRequestSuffix");
      case "repost":
        return plural ? t("notifications.repostedPostSuffixPlural") : t("notifications.repostedPostSuffix");
      case "comment_repost":
        return plural ? t("notifications.repostedCommentSuffixPlural") : t("notifications.repostedCommentSuffix");
      case "message":
        return t("notifications.sentMessageSuffix");
      case "post_from_subscription":
        return t("notifications.postedNewSuffix");
      case "appeal_resolved":
        return t("notifications.appealResolvedSuffix");
      case "listing_approved":
        return t("notifications.listingApprovedSuffix");
      case "listing_rejected":
        return t("notifications.listingRejectedSuffix");
      case "listing_removed":
        return t("notifications.listingRemovedSuffix");
      default:
        return NOTIFICATION_FALLBACK_ACTION[type] ?? "";
    }
  };

  const timeAgo = (date: string) => {
    const diff = Date.now() - new Date(date).getTime();
    const minutes = Math.floor(diff / 60000);
    if (minutes < 1) return t("notifications.justNow");
    if (minutes < 60) return t("time.minutesShort", { n: minutes });
    const hours = Math.floor(minutes / 60);
    if (hours < 24) return t("time.hoursShort", { n: hours });
    const days = Math.floor(hours / 24);
    return t("time.daysShort", { n: days });
  };

  // ─── Filter first (on the flat list), then group the filtered set ────
  const filtered = useMemo(() => {
    if (activeTab === "verified") {
      return notifications.filter((n) => !!n.fromUser.badgeType);
    }
    if (activeTab === "follows") {
      return notifications.filter((n) => n.type === "follow" || n.type === "follow_back");
    }
    return notifications;
  }, [notifications, activeTab]);

  const grouped = useMemo(() => groupNotifications(filtered), [filtered]);

  const tabs: { id: FilterTab; label: string }[] = [
    { id: "all", label: t("notifications.tabAll") },
    { id: "verified", label: t("notifications.tabVerified") },
    { id: "follows", label: t("notifications.tabFollows") },
  ];

  if (status === "loading" || loading) {
    return (
      <div className="flex items-center justify-center min-h-screen">
        <div className="text-gray-500 dark:text-gray-400">{t("action.loading")}</div>
      </div>
    );
  }

  const hasUnread = notifications.some((n) => !n.read);

  return (
    <div className="mx-auto w-full max-w-3xl px-4 pb-10 pt-4 sm:px-6 sm:pt-6">
      <div className="mb-5 flex flex-wrap items-center justify-between gap-3 border-b border-gray-200/80 pb-4 dark:border-gray-800/80 sm:mb-6">
        <h1 className="text-xl font-semibold tracking-tight text-gray-950 dark:text-white sm:text-2xl">{t("notifications.title")}</h1>

        {hasUnread && (
          <button
            type="button"
            onClick={markAllAsRead}
            className="inline-flex min-h-11 items-center text-sm font-semibold text-duskvorn-red hover:underline"
          >
            {t("notifications.markAllRead")}
          </button>
        )}
      </div>

      {/* ─── Filter tabs ─────────────────────────────────────────────── */}
      <div className="mb-5 flex gap-1 rounded-2xl border border-gray-200 bg-gray-50 p-1 dark:border-gray-800 dark:bg-white/[0.03]">
        {tabs.map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id)}
            className={`min-h-11 flex-1 rounded-xl px-2 py-3 text-sm font-semibold transition-colors ${
              activeTab === tab.id
                ? "bg-white text-gray-950 shadow-sm dark:bg-white/[0.09] dark:text-white"
                : "text-gray-500 hover:bg-gray-100 hover:text-gray-900 dark:text-gray-400 dark:hover:bg-white/[0.05] dark:hover:text-white"
            }`}
          >
            {tab.id === "verified" && <BadgeCheck className="w-4 h-4" />}
            {tab.label}
            {activeTab === tab.id && (
              <span className="sr-only">{t("notifications.title")}</span>
            )}
          </button>
        ))}
      </div>

      {fetchError ? (
        <div className="rounded-2xl border border-red-200 bg-red-50 p-5 text-center dark:border-red-900/60 dark:bg-red-950/30 sm:p-6">
          <p className="text-red-700 dark:text-red-400 font-semibold">
            {t("feed.tryAgain")}
          </p>
          <button
            onClick={() => {
              setLoading(true);
              fetchNotifications();
            }}
            className="mt-4 inline-flex items-center gap-2 px-4 py-2 rounded-full bg-red-100 dark:bg-red-800 text-red-700 dark:text-red-300 text-sm font-semibold"
          >
            <RefreshCw className="w-4 h-4" />
            {t("feed.retry")}
          </button>
        </div>
      ) : grouped.length === 0 ? (
        <EmptyState
          icon={Bell}
          title={t("notifications.empty")}
          body={t("notifications.emptyDesc")}
        />
      ) : (
        <div className="divide-y divide-gray-200/80 border-y border-gray-200/80 dark:divide-gray-800/80 dark:border-gray-800/80">
          {grouped.map((g) => {
            // Announcements render as their own card shape (DuskVorn sender,
            // a real title + body + optional image, optional action
            // link) rather than the generic "X liked your post"
            // avatar/action-suffix row below - that shape has nowhere to
            // put a title and a multi-line body. Never grouped (see
            // GROUPABLE_TYPES), so this is always exactly one real
            // Notification row. Its destination is whatever actionUrl
            // the admin set (internal path -> in-app Link, external
            // https -> a plain new-tab anchor) rather than
            // getNotificationHref()'s postId/fromUsername-derived
            // routing, which has no notion of an admin-supplied link.
            if (g.type === "announcement" && g.announcement) {
              const ann = g.announcement;
              const linkKind = classifyAnnouncementActionUrl(ann.actionUrl);
              const isInternalLink = linkKind === "internal";
              const isExternalLink = linkKind === "external";
              const cardClasses = `bg-white px-3 py-4 transition-colors dark:bg-duskvorn-deepBlack sm:px-4 ${
                g.read
                  ? "border-gray-200 dark:border-gray-800"
                  : "bg-duskvorn-red/[0.035] dark:bg-duskvorn-red/[0.07]"
              }`;
              const content = (
                <div className="flex items-start gap-3">
                  <div className="flex h-10 w-10 flex-shrink-0 items-center justify-center rounded-full bg-duskvorn-red/10 text-duskvorn-red">
                    <Megaphone className="w-5 h-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="text-sm font-semibold text-gray-900 dark:text-white">DuskVorn</p>
                    <p className="mt-0.5 font-semibold text-gray-900 dark:text-white break-words">{ann.title}</p>
                    <p className="mt-1 text-sm text-gray-600 dark:text-gray-300 whitespace-pre-wrap break-words">{ann.body}</p>
                    {ann.imageUrl && (
                      <img src={ann.imageUrl} alt="" className="mt-2 max-h-48 w-full rounded-lg object-cover" />
                    )}
                    <p className="text-xs text-gray-400 dark:text-gray-500 mt-2">{timeAgo(g.latestDate)}</p>
                  </div>
                  {!g.read && <div className="w-2 h-2 rounded-full bg-duskvorn-red flex-shrink-0 mt-2" />}
                </div>
              );

              if (isInternalLink) {
                return (
                  <Link key={g.key} href={ann.actionUrl!} onClick={() => markOneRead(g.ids)} className={`block ${cardClasses}`}>
                    {content}
                  </Link>
                );
              }
              if (isExternalLink) {
                return (
                  <a
                    key={g.key}
                    href={ann.actionUrl!}
                    target="_blank"
                    rel="noopener noreferrer"
                    onClick={() => markOneRead(g.ids)}
                    className={`block ${cardClasses}`}
                  >
                    {content}
                  </a>
                );
              }
              return (
                <button
                  key={g.key}
                  type="button"
                  onClick={() => markOneRead(g.ids)}
                  className={`block w-full text-left ${cardClasses}`}
                >
                  {content}
                </button>
              );
            }

            const primaryUser = g.users[0];
            const name = primaryUser.name || primaryUser.username;
            const others = g.users.length - 1;
            const followState = followingBack[primaryUser.id] || "idle";

            const linkHref = getNotificationHref({
              type: g.type,
              postId: g.postId,
              commentId: g.commentId,
              fromUsername: primaryUser.username,
            });

            return (
              <div
                key={g.key}
                className={`bg-white px-3 py-4 transition-colors dark:bg-duskvorn-deepBlack sm:px-4 ${
                  g.read
                    ? "border-gray-200 dark:border-gray-800"
                    : "bg-duskvorn-red/[0.035] dark:bg-duskvorn-red/[0.07]"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* ─── Avatar stack ───────────────────────────────── */}
                  <Link href={linkHref} onClick={() => markOneRead(g.ids)} className="shrink-0 rounded-full focus-visible:outline-none">
                    {g.users.length === 1 ? (
                      <div className="w-10 h-10 rounded-full bg-gray-200 dark:bg-gray-700 flex items-center justify-center overflow-hidden">
                        {primaryUser.avatarUrl ? (
                          <img src={primaryUser.avatarUrl} alt="" className="w-full h-full object-cover" />
                        ) : (
                          <span className="text-gray-600 dark:text-gray-300 font-semibold">
                            {name?.[0] || "?"}
                          </span>
                        )}
                      </div>
                    ) : (
                      <div className="flex -space-x-3">
                        {g.users.slice(0, 3).map((u, i) => (
                          <div
                            key={u.id}
                            className="w-9 h-9 rounded-full bg-gray-200 dark:bg-gray-700 border-2 border-white dark:border-duskvorn-deepBlack flex items-center justify-center overflow-hidden"
                            style={{ zIndex: 3 - i }}
                          >
                            {u.avatarUrl ? (
                              <img src={u.avatarUrl} alt="" className="w-full h-full object-cover" />
                            ) : (
                              <span className="text-gray-600 dark:text-gray-300 text-xs font-semibold">
                                {(u.name || u.username)?.[0] || "?"}
                              </span>
                            )}
                          </div>
                        ))}
                      </div>
                    )}
                  </Link>

                  <div className="flex-1 min-w-0">
                    <Link href={linkHref} onClick={() => markOneRead(g.ids)} className="block">
                      <div className="flex items-center gap-2 flex-wrap">
                        {getIcon(g.type)}
                        <p className="text-sm text-gray-800 dark:text-gray-200">
                          <span className="font-semibold text-gray-900 dark:text-white inline-flex items-center gap-1">
                            {name}
                            <VerifiedBadge badgeType={primaryUser.badgeType} />
                          </span>
                          {others > 0 && (
                            <span className="text-gray-500 dark:text-gray-400">
                              {" "}and {others} other{others > 1 ? "s" : ""}
                            </span>
                          )}{" "}
                          {getActionSuffix(g.type, g.users.length)}
                        </p>
                      </div>
                      {g.postContent && (
                        <p className="text-xs text-gray-400 dark:text-gray-500 mt-1 truncate">
                          "{g.postContent.substring(0, 60)}..."
                        </p>
                      )}
                      <p className="text-xs text-gray-400 dark:text-gray-500 mt-1">
                        {timeAgo(g.latestDate)}
                      </p>
                    </Link>

                    {/* ─── Follow back button ─────────────────────────── */}
                    {g.type === "follow" && others === 0 && primaryUser.followStatus !== "following" && primaryUser.followStatus !== "requested" && (
                      <button
                        onClick={() => handleFollowBack(primaryUser.username, primaryUser.id)}
                        disabled={followState !== "idle"}
                        className={`mt-2 inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-medium transition ${
                          followState === "done"
                            ? "bg-gray-200 dark:bg-gray-700 text-gray-600 dark:text-gray-300 cursor-default"
                            : "bg-duskvorn-red text-white hover:bg-duskvorn-darkRed disabled:opacity-60"
                        }`}
                      >
                        {followState === "loading" && <Loader2 className="w-3 h-3 animate-spin" />}
                        {followState === "done" ? "Following" : "Follow back"}
                      </button>
                    )}
                  </div>

                  {!g.read && (
                    <div className="w-2 h-2 rounded-full bg-duskvorn-red flex-shrink-0 mt-2" />
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
