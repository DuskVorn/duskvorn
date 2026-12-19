import { describe, expect, it } from "vitest";
import {
  canChangeParticipantMedia,
  toLiveParticipantContract,
  type LiveParticipantRow,
} from "../participant-contract";

const base: LiveParticipantRow = {
  roomId: "room-1",
  userId: "user-1",
  role: "SPEAKER",
  joinedAt: new Date("2026-12-19T10:00:00.000Z"),
  leftAt: null,
  removedAt: null,
  isMuted: false,
};

describe("canonical Live participant contract", () => {
  it("keeps microphone and camera state independent for video rooms", () => {
    const participant = toLiveParticipantContract(
      { ...base, isMuted: true, isCameraOff: false },
      "VIDEO",
    );

    expect(participant.media.microphone).toEqual({ canPublish: true, muted: true });
    expect(participant.media.camera).toEqual({ canPublish: true, off: false });
  });

  it("supports camera publishing in an audio-origin room once camera state is enabled", () => {
    const participant = toLiveParticipantContract({ ...base, isCameraOff: false }, "AUDIO");

    expect(participant.media.microphone.canPublish).toBe(true);
    expect(participant.media.camera).toEqual({ canPublish: true, off: false });
  });

  it("fails closed when camera state is absent from a legacy participant row", () => {
    const participant = toLiveParticipantContract(base, "AUDIO");
    expect(participant.media.camera).toEqual({ canPublish: false, off: true });
  });

  it("does not grant either publishing capability to a listener", () => {
    const participant = toLiveParticipantContract(
      { ...base, role: "LISTENER", isCameraOff: false },
      "VIDEO",
    );

    expect(participant.media.microphone.canPublish).toBe(false);
    expect(participant.media.camera.canPublish).toBe(false);
  });

  it("allows media controls only for publisher roles", () => {
    for (const role of ["HOST", "MODERATOR", "SPEAKER"] as const) {
      expect(canChangeParticipantMedia(role, "AUDIO")).toBe(true);
      expect(canChangeParticipantMedia(role, "VIDEO")).toBe(true);
    }
    expect(canChangeParticipantMedia("LISTENER", "AUDIO")).toBe(false);
    expect(canChangeParticipantMedia("LISTENER", "VIDEO")).toBe(false);
  });
});
