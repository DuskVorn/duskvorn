import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

function addWeight(map: Map<string, number>, key: string | null | undefined, weight: number) {
  if (!key) return;
  map.set(key, (map.get(key) ?? 0) + weight);
}

/**
 * Catalogue-based recommendations. Signed-in listeners get a transparent
 * ranking from their own recent listening history and likes. Anonymous
 * listeners receive a popular published catalogue fallback.
 *
 * This is deliberately not described as machine-learning personalization.
 */
export async function GET() {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id ?? null;

  if (!userId) {
    const tracks = await prisma.musicTrack.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
      take: 20,
      include: { artist: true, album: true },
    });
    return NextResponse.json({
      personalized: false,
      strategy: "popular-catalogue",
      tracks: tracks.map((track) => ({ ...track, liked: false, reason: "popular" })),
    });
  }

  const [history, likes, follows] = await Promise.all([
    prisma.musicHistory.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { track: { select: { id: true, artistId: true, genre: true } } },
    }),
    prisma.musicLike.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 60,
      select: { track: { select: { id: true, artistId: true, genre: true } } },
    }),
    prisma.musicFollow.findMany({
      where: { userId },
      orderBy: { createdAt: "desc" },
      take: 40,
      select: { artistId: true },
    }),
  ]);

  const artistWeights = new Map<string, number>();
  const genreWeights = new Map<string, number>();
  const excludedIds = new Set<string>();

  history.forEach((entry, index) => {
    const track = entry.track;
    addWeight(artistWeights, track.artistId, Math.max(1, 6 - Math.floor(index / 10)));
    addWeight(genreWeights, track.genre, Math.max(1, 6 - Math.floor(index / 10)));
    // Exclude 12 distinct recently played tracks, not merely 12 history rows.
    if (excludedIds.size < 12) excludedIds.add(track.id);
  });

  likes.forEach((entry) => {
    addWeight(artistWeights, entry.track.artistId, 5);
    addWeight(genreWeights, entry.track.genre, 5);
  });

  // Explicit artist follows are a strong, direct preference signal.
  follows.forEach((follow) => addWeight(artistWeights, follow.artistId, 8));

  const interests = [
    ...Array.from(artistWeights.keys(), (artistId) => ({ artistId })),
    ...Array.from(genreWeights.keys(), (genre) => ({ genre })),
  ];

  if (!interests.length) {
    const tracks = await prisma.musicTrack.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
      take: 20,
      include: {
        artist: true,
        album: true,
        likes: { where: { userId }, select: { id: true } },
      },
    });
    return NextResponse.json({
      personalized: false,
      strategy: "popular-catalogue",
      tracks: tracks.map((track) => ({
        ...track,
        liked: track.likes.length > 0,
        likes: undefined,
        reason: "popular",
      })),
    });
  }

  const candidates = await prisma.musicTrack.findMany({
    where: {
      status: "PUBLISHED",
      ...(excludedIds.size ? { id: { notIn: Array.from(excludedIds) } } : {}),
      OR: interests,
    },
    orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
    take: 100,
    include: {
      artist: true,
      album: true,
      likes: { where: { userId }, select: { id: true } },
    },
  });

  if (!candidates.length) {
    const fallbackTracks = await prisma.musicTrack.findMany({
      where: { status: "PUBLISHED" },
      orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
      take: 20,
      include: {
        artist: true,
        album: true,
        likes: { where: { userId }, select: { id: true } },
      },
    });
    return NextResponse.json({
      personalized: false,
      strategy: "popular-catalogue-fallback",
      tracks: fallbackTracks.map((track) => ({
        ...track,
        liked: track.likes.length > 0,
        likes: undefined,
        reason: "popular",
      })),
    });
  }

  const ranked = candidates
    .map((track) => {
      const artistScore = artistWeights.get(track.artistId) ?? 0;
      const genreScore = track.genre ? genreWeights.get(track.genre) ?? 0 : 0;
      const popularityScore = Math.log1p(Math.max(0, track.playCount));
      const score = artistScore * 2 + genreScore + popularityScore * 0.15;
      const reason = artistScore > 0 && genreScore > 0
        ? "artist-and-genre"
        : artistScore > 0
          ? "artist"
          : "genre";
      return {
        ...track,
        liked: track.likes.length > 0,
        likes: undefined,
        reason,
        _score: score,
      };
    })
    .sort((a, b) => b._score - a._score || b.playCount - a.playCount)
    .slice(0, 20)
    .map(({ _score, ...track }) => track);

  return NextResponse.json({
    personalized: true,
    strategy: "listening-history-and-likes",
    tracks: ranked,
  });
}
