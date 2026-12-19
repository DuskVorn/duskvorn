/**
 * Canonical participant contract shared by Live Audio and Live Video.
 *
 * Persistence remains in the legacy room tables during the compatibility
 * period. Adapters normalize those rows into this contract; clients and
 * future unified APIs must consume this shape rather than infer media
 * capabilities from the room's original creation mode.
 */

export type LiveRoomMediaMode = "AUDIO" | "VIDEO";
export type LiveParticipantRole = "HOST" | "MODERATOR" | "SPEAKER" | "LISTENER";

export interface LiveParticipantContract {
  roomId: string;
  userId: string;
  role: LiveParticipantRole;
  joinedAt: Date;
  leftAt: Date | null;
  removedAt: Date | null;
  media: {
    microphone: {
      canPublish: boolean;
      muted: boolean;
    };
    camera: {
      canPublish: boolean;
      off: boolean;
    };
  };
}

export interface LiveParticipantRow {
  roomId: string;
  userId: string;
  role: LiveParticipantRole;
  joinedAt: Date;
  leftAt: Date | null;
  removedAt: Date | null;
  isMuted: boolean;
  isCameraOff?: boolean;
}

const PUBLISHER_ROLES: ReadonlySet<LiveParticipantRole> = new Set([
  "HOST",
  "MODERATOR",
  "SPEAKER",
]);

/**
 * A listener cannot publish either track. For an audio-origin room,
 * cameraOff defaults to true until that room's participant storage and
 * moderation path explicitly support camera state. This prevents a
 * newly joined audio participant from unexpectedly publishing video.
 */
export function toLiveParticipantContract(
  row: LiveParticipantRow,
  origin: LiveRoomMediaMode,
): LiveParticipantContract {
  const canPublish = PUBLISHER_ROLES.has(row.role);
  const hasPersistedCameraState = typeof row.isCameraOff === "boolean";

  return {
    roomId: row.roomId,
    userId: row.userId,
    role: row.role,
    joinedAt: row.joinedAt,
    leftAt: row.leftAt,
    removedAt: row.removedAt,
    media: {
      microphone: {
        canPublish,
        muted: row.isMuted,
      },
      camera: {
        canPublish: canPublish && (origin === "VIDEO" || hasPersistedCameraState),
        off: hasPersistedCameraState ? row.isCameraOff! : true,
      },
    },
  };
}

/** Validate a requested media toggle against the current server role. */
export function canChangeParticipantMedia(
  role: LiveParticipantRole,
  track: "AUDIO" | "VIDEO",
): boolean {
  if (!PUBLISHER_ROLES.has(role)) return false;
  return track === "AUDIO" || track === "VIDEO";
}
