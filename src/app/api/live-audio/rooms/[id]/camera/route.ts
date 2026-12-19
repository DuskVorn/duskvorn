import { NextRequest, NextResponse } from "next/server";
import { setOwnCamera } from "@/lib/live-audio/room-service";
import { withLiveAudioAuth, checkRateLimit } from "@/lib/live-audio/route-helpers";
import { LiveAudioErrors } from "@/lib/live-audio/errors";

/**
 * Self-service camera toggle for participants in an audio-origin room.
 * The response includes a freshly minted token with updated per-track
 * grants; clients must reconnect/refresh their LiveKit permissions.
 */
export async function POST(req: NextRequest, props: { params: Promise<{ id: string }> }) {
  const { id } = await props.params;
  const limited = await checkRateLimit(req, { limit: 20, window: 60, type: "live-audio-camera" });
  if (limited) return limited;

  return withLiveAudioAuth(async (userId) => {
    const body = await req.json().catch(() => null);
    if (!body || typeof body.cameraOff !== "boolean") {
      throw LiveAudioErrors.validation("cameraOff must be a boolean.");
    }
    const result = await setOwnCamera(id, userId, body.cameraOff);
    return NextResponse.json({ success: true, ...result });
  });
}
