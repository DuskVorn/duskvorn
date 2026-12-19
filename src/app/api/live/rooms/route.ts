import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { createRoom as createAudioRoom, listDiscoverableRooms as listAudioRooms } from "@/lib/live-audio/room-service";
import { createRoom as createVideoRoom, listDiscoverableRooms as listVideoRooms } from "@/lib/live-video/room-service";
import { withLiveAudioAuth, checkRateLimit } from "@/lib/live-audio/route-helpers";

export const dynamic = "force-dynamic";

type LiveMediaMode = "AUDIO" | "VIDEO";
const VISIBILITIES = new Set(["PUBLIC", "COMMUNITY", "PRIVATE"]);
const DEFAULT_LIMIT = 20;
const MAX_LIMIT = 50;

/**
 * Unified Live API facade.
 *
 * This endpoint provides one entry point while deliberately delegating
 * persistence and state transitions to the established audio/video services.
 * Existing /api/live-audio and /api/live-video routes remain compatible.
 * No room IDs, authorization rules, entitlement checks or data are rewritten.
 */
export async function POST(req: NextRequest) {
  const limited = await checkRateLimit(req, {
    limit: 5,
    window: 3600,
    type: "live-unified-create",
  });
  if (limited) return limited;

  return withLiveAudioAuth(async (userId) => {
    const body = await req.json().catch(() => null);
    if (!body || (body.mediaMode !== "AUDIO" && body.mediaMode !== "VIDEO")) {
      return NextResponse.json(
        { error: "mediaMode must be AUDIO or VIDEO", code: "validation_error" },
        { status: 400 },
      );
    }
    if (typeof body.title !== "string") {
      return NextResponse.json(
        { error: "title is required", code: "validation_error" },
        { status: 400 },
      );
    }

    const visibility = VISIBILITIES.has(body.visibility) ? body.visibility : "PUBLIC";
    const scheduledAt =
      typeof body.scheduledAt === "string" && !Number.isNaN(Date.parse(body.scheduledAt))
        ? new Date(body.scheduledAt)
        : undefined;
    const input = {
      hostId: userId,
      title: body.title,
      description: typeof body.description === "string" ? body.description : undefined,
      category: typeof body.category === "string" ? body.category : undefined,
      visibility: visibility as "PUBLIC" | "COMMUNITY" | "PRIVATE",
      communityId: typeof body.communityId === "string" ? body.communityId : undefined,
      scheduledAt,
    };

    const mediaMode = body.mediaMode as LiveMediaMode;
    const room =
      mediaMode === "AUDIO"
        ? await createAudioRoom(input)
        : await createVideoRoom(input);

    return NextResponse.json({ room: { ...room, mediaMode } }, { status: 201 });
  });
}

/**
 * Aggregated discovery keeps independent cursors for the two legacy stores.
 * A client can page each stream independently without losing rooms or
 * changing the existing ranking/pagination contract of either service.
 */
export async function GET(req: NextRequest) {
  const limited = await checkRateLimit(req, {
    limit: 60,
    window: 60,
    type: "live-unified-discover",
  });
  if (limited) return limited;

  const session = await getServerSession(authOptions);
  const params = req.nextUrl.searchParams;
  const limitValue = Number(params.get("limit") ?? DEFAULT_LIMIT);
  const limit = Number.isInteger(limitValue)
    ? Math.min(MAX_LIMIT, Math.max(1, limitValue))
    : DEFAULT_LIMIT;

  const [audio, video] = await Promise.all([
    listAudioRooms({
      viewerId: session?.user?.id ?? null,
      cursor: params.get("audioCursor"),
      limit,
    }),
    listVideoRooms({
      viewerId: session?.user?.id ?? null,
      cursor: params.get("videoCursor"),
      limit,
    }),
  ]);

  return NextResponse.json({
    rooms: [
      ...audio.rooms.map((room) => ({ ...room, mediaMode: "AUDIO" as const })),
      ...video.rooms.map((room) => ({ ...room, mediaMode: "VIDEO" as const })),
    ].sort((a, b) => {
      const aTime = a.startedAt ? new Date(a.startedAt).getTime() : 0;
      const bTime = b.startedAt ? new Date(b.startedAt).getTime() : 0;
      return bTime - aTime || a.id.localeCompare(b.id);
    }),
    pagination: {
      audioNextCursor: audio.nextCursor,
      videoNextCursor: video.nextCursor,
    },
  });
}
