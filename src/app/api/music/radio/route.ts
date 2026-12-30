import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { prisma } from "@/lib/db";

export const dynamic = "force-dynamic";

/**
 * Builds a track-based radio queue from real catalogue relationships.
 * The seed track must be published. Candidates are ranked by lifetime
 * plays, then recency, and always exclude the seed itself.
 *
 * This is a transparent first radio version, not a claim of ML-powered
 * personalization. It uses only public track metadata and catalogue
 * activity; it never uses IP address or precise location.
 */
export async function GET(req: NextRequest) {
  const trackId = req.nextUrl.searchParams.get("trackId")?.trim();
  if (!trackId || trackId.length > 128) {
    return NextResponse.json({ error: "A valid trackId is required." }, { status: 400 });
  }

  const seed = await prisma.musicTrack.findFirst({
    where: { id: trackId, status: "PUBLISHED" },
    select: {
      id: true,
      genre: true,
      artistId: true,
      title: true,
    },
  });

  if (!seed) {
    return NextResponse.json({ error: "Track not found." }, { status: 404 });
  }

  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;

  const relatedTracks = await prisma.musicTrack.findMany({
    where: {
      status: "PUBLISHED",
      id: { not: seed.id },
      OR: [
        { artistId: seed.artistId },
        ...(seed.genre ? [{ genre: { equals: seed.genre, mode: "insensitive" as const } }] : []),
      ],
    },
    orderBy: [{ playCount: "desc" }, { createdAt: "desc" }],
    take: 30,
    include: {
      artist: true,
      album: true,
      ...(userId ? { likes: { where: { userId }, select: { id: true } } } : {}),
    },
  });

  const tracks = relatedTracks.map((track) => ({
    ...track,
    liked: "likes" in track ? (track.likes as { id: string }[]).length > 0 : false,
    likes: undefined,
  }));

  return NextResponse.json({
    seed: { id: seed.id, title: seed.title, genre: seed.genre },
    strategy: seed.genre ? "artist-and-genre" : "artist",
    tracks,
  });
}
