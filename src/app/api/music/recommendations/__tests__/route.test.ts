import { describe, it, expect, vi } from "vitest";

const { getServerSession, musicTrackFindMany, musicHistoryFindMany, musicLikeFindMany } = vi.hoisted(() => ({
  getServerSession: vi.fn(),
  musicTrackFindMany: vi.fn(),
  musicHistoryFindMany: vi.fn(),
  musicLikeFindMany: vi.fn(),
}));

vi.mock("next-auth", () => ({ getServerSession }));
vi.mock("@/lib/db", () => ({
  prisma: {
    musicTrack: { findMany: musicTrackFindMany },
    musicHistory: { findMany: musicHistoryFindMany },
    musicLike: { findMany: musicLikeFindMany },
  },
}));

import { GET } from "../route";

describe("GET /api/music/recommendations", () => {
  it("returns popular published tracks for anonymous listeners", async () => {
    getServerSession.mockResolvedValue(null);
    musicTrackFindMany.mockResolvedValue([{ id: "popular", playCount: 90 }]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.personalized).toBe(false);
    expect(body.strategy).toBe("popular-catalogue");
    expect(body.tracks[0]).toMatchObject({ id: "popular", liked: false, reason: "popular" });
    expect(musicHistoryFindMany).not.toHaveBeenCalled();
    expect(musicLikeFindMany).not.toHaveBeenCalled();
  });

  it("ranks published candidates from listening history and likes", async () => {
    getServerSession.mockResolvedValue({ user: { id: "listener-1" } });
    musicHistoryFindMany.mockResolvedValue([
      { track: { id: "recent-play", artistId: "artist-a", genre: "Jazz" } },
      { track: { id: "recent-play", artistId: "artist-a", genre: "Jazz" } },
      { track: { id: "second-recent", artistId: "artist-a", genre: "Jazz" } },
    ]);
    musicLikeFindMany.mockResolvedValue([
      { track: { id: "liked-track", artistId: "artist-b", genre: "Soul" } },
    ]);
    musicTrackFindMany.mockResolvedValue([
      {
        id: "genre-match",
        artistId: "artist-c",
        genre: "Jazz",
        playCount: 30,
        likes: [],
      },
      {
        id: "liked-artist-match",
        artistId: "artist-b",
        genre: "Pop",
        playCount: 2,
        likes: [{ id: "like-1" }],
      },
    ]);

    const response = await GET();
    const body = await response.json();
    const ids = body.tracks.map((track: { id: string }) => track.id);

    expect(body.personalized).toBe(true);
    expect(body.strategy).toBe("listening-history-and-likes");
    expect(ids).toContain("genre-match");
    expect(ids).toContain("liked-artist-match");
    expect(ids).not.toContain("recent-play");
    expect(body.tracks.find((track: { id: string }) => track.id === "liked-artist-match").liked).toBe(true);
    expect(musicTrackFindMany).toHaveBeenCalledWith(expect.objectContaining({
      where: expect.objectContaining({
        status: "PUBLISHED",
        id: { notIn: ["recent-play", "second-recent"] },
      }),
    }));
  });


  it("falls back to popular tracks when no personalized candidates match", async () => {
    getServerSession.mockResolvedValue({ user: { id: "listener-with-no-matches" } });
    musicHistoryFindMany.mockResolvedValue([
      { track: { id: "played", artistId: "artist-missing", genre: "Unknown" } },
    ]);
    musicLikeFindMany.mockResolvedValue([]);
    musicTrackFindMany
      .mockResolvedValueOnce([])
      .mockResolvedValueOnce([{ id: "popular-fallback", playCount: 25, likes: [] }]);

    const response = await GET();
    const body = await response.json();

    expect(response.status).toBe(200);
    expect(body.personalized).toBe(false);
    expect(body.strategy).toBe("popular-catalogue-fallback");
    expect(body.tracks[0]).toMatchObject({
      id: "popular-fallback",
      liked: false,
      reason: "popular",
    });
    expect(musicTrackFindMany).toHaveBeenCalledTimes(2);
  });

  it("uses the popular fallback when a listener has no history or likes", async () => {
    getServerSession.mockResolvedValue({ user: { id: "new-listener" } });
    musicHistoryFindMany.mockResolvedValue([]);
    musicLikeFindMany.mockResolvedValue([]);
    musicTrackFindMany.mockResolvedValue([{ id: "fallback", playCount: 12, likes: [] }]);

    const response = await GET();
    const body = await response.json();

    expect(body.personalized).toBe(false);
    expect(body.strategy).toBe("popular-catalogue");
    expect(body.tracks[0].id).toBe("fallback");
  });
});
