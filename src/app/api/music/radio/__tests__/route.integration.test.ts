import { describe, it, expect, vi, afterAll } from "vitest";
import { NextRequest } from "next/server";
import { randomUUID } from "crypto";
import { prisma } from "@/lib/db";

const { getServerSession } = vi.hoisted(() => ({ getServerSession: vi.fn() }));
vi.mock("next-auth", () => ({ getServerSession }));

import { GET } from "../route";

const hasRealDatabaseUrl =
  !!process.env.DATABASE_URL && !process.env.DATABASE_URL.includes("...");

function call(trackId?: string) {
  const query = trackId === undefined ? "" : `?trackId=${encodeURIComponent(trackId)}`;
  return GET(new NextRequest(`https://www.duskvorn.com/api/music/radio${query}`));
}

describe.skipIf(!hasRealDatabaseUrl)(
  "GET /api/music/radio (integration, real Postgres)",
  () => {
    const userIds: string[] = [];
    const artistIds: string[] = [];
    const trackIds: string[] = [];

    async function createArtist(label: string) {
      const user = await prisma.user.create({
        data: {
          email: `${label}-${randomUUID().slice(0, 8)}@radiotest.example`,
          username: `${label}${randomUUID().slice(0, 8)}`.slice(0, 20),
          password: "x",
          role: "USER",
        },
      });
      userIds.push(user.id);
      const artist = await prisma.musicArtist.create({
        data: { userId: user.id, displayName: `Radio ${label}` },
      });
      artistIds.push(artist.id);
      return artist;
    }

    async function createTrack(
      artistId: string,
      title: string,
      genre: string,
      status: "PUBLISHED" | "DRAFT" = "PUBLISHED",
    ) {
      const track = await prisma.musicTrack.create({
        data: {
          artistId,
          title,
          genre,
          status,
          audioUrl: `https://example.com/${randomUUID()}.mp3`,
        },
      });
      trackIds.push(track.id);
      return track;
    }

    afterAll(async () => {
      await prisma.musicLike.deleteMany({ where: { trackId: { in: trackIds } } });
      await prisma.musicHistory.deleteMany({ where: { trackId: { in: trackIds } } });
      await prisma.musicTrack.deleteMany({ where: { id: { in: trackIds } } });
      await prisma.musicArtist.deleteMany({ where: { id: { in: artistIds } } });
      await prisma.user.deleteMany({ where: { id: { in: userIds } } });
    });

    it("rejects a missing or oversized track id", async () => {
      expect((await call()).status).toBe(400);
      expect((await call("x".repeat(129))).status).toBe(400);
    });

    it("does not expose an unpublished seed track", async () => {
      const artist = await createArtist("draft");
      const draft = await createTrack(artist.id, "Unpublished", "Jazz", "DRAFT");
      const res = await call(draft.id);
      expect(res.status).toBe(404);
    });

    it("returns published tracks from the seed artist or genre, excludes the seed, and reports the exact strategy", async () => {
      const seedArtist = await createArtist("seed");
      const genreArtist = await createArtist("genre");
      const unrelatedArtist = await createArtist("other");

      const seed = await createTrack(seedArtist.id, "Seed", "Jazz");
      const sameArtist = await createTrack(seedArtist.id, "Same Artist", "Ambient");
      const sameGenre = await createTrack(genreArtist.id, "Same Genre", "jAzZ");
      const unrelated = await createTrack(unrelatedArtist.id, "Unrelated", "Rock");

      const res = await call(seed.id);
      expect(res.status).toBe(200);
      const body = await res.json();
      const ids = body.tracks.map((track: { id: string }) => track.id);

      expect(body.seed.id).toBe(seed.id);
      expect(body.strategy).toBe("artist-or-genre");
      expect(ids).toContain(sameArtist.id);
      expect(ids).toContain(sameGenre.id);
      expect(ids).not.toContain(seed.id);
      expect(ids).not.toContain(unrelated.id);
    });

    it("marks a listener's liked tracks and defaults anonymous listeners to liked:false", async () => {
      const owner = await createArtist("likes");
      const listener = await prisma.user.create({
        data: {
          email: `listener-${randomUUID().slice(0, 8)}@radiotest.example`,
          username: `listener${randomUUID().slice(0, 8)}`.slice(0, 20),
          password: "x",
          role: "USER",
        },
      });
      userIds.push(listener.id);

      const seed = await createTrack(owner.id, "Like seed", "Soul");
      const candidate = await createTrack(owner.id, "Liked candidate", "Soul");
      await prisma.musicLike.create({
        data: { id: randomUUID(), userId: listener.id, trackId: candidate.id },
      });

      getServerSession.mockResolvedValue({ user: { id: listener.id } });
      const signedIn = await call(seed.id);
      const signedInBody = await signedIn.json();
      expect(signedInBody.tracks.find((track: { id: string }) => track.id === candidate.id).liked).toBe(true);

      getServerSession.mockResolvedValue(null);
      const anonymous = await call(seed.id);
      const anonymousBody = await anonymous.json();
      expect(anonymousBody.tracks.find((track: { id: string }) => track.id === candidate.id).liked).toBe(false);
    });
  },
);
