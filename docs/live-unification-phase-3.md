## Phase 3 — canonical participant contract

The unified API facade in Phase 2 still delegates to the two legacy room
services. Phase 3 introduces a canonical participant representation so
clients no longer need to interpret two different Prisma participant rows.

The contract exposes microphone and camera independently:
- `media.microphone.canPublish` and `media.microphone.muted`
- `media.camera.canPublish` and `media.camera.off`

The participant tables now persist `isCameraOff` for both room origins.
Audio-origin rooms initialize this field to `true`, and the new
`POST /api/live-audio/rooms/:id/camera` endpoint lets an authenticated
HOST/MODERATOR/SPEAKER update their own camera state and receive a fresh
LiveKit token. Video rooms expose the same self-toggle behavior through
their existing camera endpoint. The web room screens now refresh the token
before enabling the camera, and the audio room has a video stage for
subscribed video tracks.

The participant role remains an authorization boundary: HOST, MODERATOR and
SPEAKER may publish; LISTENER may not. Microphone mute never implies camera
off, and camera off never implies microphone mute.

**Compatibility guard:** Legacy participant records without camera state
are normalized as camera-off. The additive Prisma field defaults to
`true` for audio participants, so no existing participant is silently
granted camera publishing. The camera is enabled only after an authorized
self-toggle and a fresh token issuance.

LiveKit grants now use `canPublishSources` so microphone and camera are
independent. If both sources are disabled, track publishing is explicitly
denied while the data channel remains separately controlled.

The remaining client rollout is native iOS and Android. Those clients must
call the same camera endpoint, refresh their LiveKit token, and expose a
video stage for remote camera tracks before this phase is considered
complete across every platform.

The Prisma change is additive and is applied by the repository's existing
Railway `prisma db push` pre-deploy step. It does not drop, rewrite, or
backfill user or room data.
