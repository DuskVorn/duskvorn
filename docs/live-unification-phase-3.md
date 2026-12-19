## Phase 3 — canonical participant contract

The unified API facade in Phase 2 still delegates to the two legacy room
services. Phase 3 introduces a canonical participant representation so
clients no longer need to interpret two different Prisma participant rows.

The contract exposes microphone and camera independently:
- `media.microphone.canPublish` and `media.microphone.muted`
- `media.camera.canPublish` and `media.camera.off`

The participant role remains an authorization boundary: HOST, MODERATOR and
SPEAKER may publish; LISTENER may not. Microphone mute never implies camera
off, and camera off never implies microphone mute.

**Compatibility guard:** LiveAudioParticipant currently has no persisted
camera state. The adapter therefore defaults its camera to off and does not
grant camera publishing for audio-origin participants. LiveVideoParticipant
already persists `isCameraOff`. This is intentional fail-closed behavior,
not the completed audio-to-video upgrade.

**Required next migration:** add an explicit camera state and camera
moderation path for LiveAudioParticipant, with a forward-only nullable-safe
migration, then update LiveKit token grants to use per-track permissions
instead of one role-derived `canPublish` bit. Only after that can a room
created in AUDIO mode allow a promoted participant to enable a camera while
keeping the microphone independently muted/unmuted.

No database schema or production data is changed in this phase.
