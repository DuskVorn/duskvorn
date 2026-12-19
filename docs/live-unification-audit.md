# DuskVorn Live unification audit

## Objective

Present one **Live** destination across Web/PWA, Android and iOS. Members should enter one place and choose an audio-only or video broadcast. The camera and microphone should be independent controls during a video-capable session.

## Findings from the current implementation

### Shared infrastructure

- Audio and video use the same LiveKit SFU integration and token-minting implementation.
- The core room lifecycle, visibility rules, participant roles and moderation patterns are deliberately parallel.
- Both experiences are paid-gated server-side. Client navigation must never be treated as an entitlement check.
- Existing room URLs and native deep links are distinct:
  - `/live-audio` and `/live-audio/[id]`
  - `/live-video` and `/live-video/[id]`

### Current separation

- Prisma has separate `LiveAudioRoom` / `LiveAudioParticipant` and `LiveVideoRoom` / `LiveVideoParticipant` models.
- Web has separate discovery pages, creation modals and API route trees.
- Android and iOS have separate list, repository, view-model and room screens.
- Video participants have an `isCameraOff` moderation state and a camera moderation endpoint. Audio participants do not have camera state.
- Separate entitlement helpers exist for audio and video, even though both are paid-gated.

### Risk assessment

A visual/navigation consolidation is low risk and can preserve all existing room contracts. A true single-room backend model is a larger migration: it changes the Prisma schema, room creation and discovery, participant state, moderation, token grants, webhook handling, admin operations, notifications/reminders, gifts/reactions/chat/replay, cleanup, native clients and analytics.

Deleting either room model or rewriting both API trees in one pass would risk existing live rooms and room deep links. It is specifically not part of this first migration.

## Changes in this branch

- Added a single `/live` Web entry point.
- Replaced the two Web sidebar entries with one Live entry.
- Replaced the two iOS menu entries with one Live entry and added a Live hub screen.
- Replaced the two Android drawer entries with one Live entry and added a Live hub screen.
- Kept existing audio/video list and room routes intact; the hub currently routes to the established mode-specific screens.
- No database migration, room data rewrite, entitlement change, LiveKit credential change or destructive route removal.

## Required next phase for full in-room unification

1. Define a canonical room model with an explicit media mode/capability field and backward-compatible IDs.
2. Define participant mic/camera state independently of room discovery mode; camera must be optional and independently controlled.
3. Preserve server-side paid entitlement checks, visibility authorization, moderator grants and forced camera/mic controls.
4. Consolidate room lifecycle and discovery services behind a shared service layer before considering a schema migration.
5. Preserve old API routes as compatibility adapters and keep old deep links working.
6. Unify Web, Android and iOS room UI around one participant/media state contract.
7. Audit and migrate admin health/room management, cron cleanup, LiveKit webhooks, gifts, chat, reactions, reminders, replay and analytics.
8. Add integration tests for audio-only, video-on, camera-off, camera permission denial, moderator camera disable, role escalation, visibility, paid entitlement, reconnect, cleanup and legacy deep links.
9. Only after parity and migration rehearsal, decide whether the two Prisma room tables can be safely merged. No production data migration should run without a rollback plan.

## Verification status

The branch changes are navigation and hub UI only. Automated CI, TypeScript, Android compilation, iOS compilation, accessibility and end-to-end Live room tests must pass before merge. This document is an implementation audit, not a claim that the full backend unification is complete.


## Phase 2: unified backend entry point (compatibility facade)

The follow-up branch adds `GET/POST /api/live/rooms` as a single API entry point:

- `POST` accepts `mediaMode: "AUDIO" | "VIDEO"` and delegates to the existing authoritative room-creation service for that mode.
- The existing services continue to enforce paid entitlement, title validation, community membership, scheduled-room behavior and participant seeding.
- `GET` aggregates audio and video discovery in one response and labels each item with `mediaMode`.
- Pagination cursors remain separate (`audioNextCursor` and `videoNextCursor`) so neither ranking nor existing cursor contracts are silently changed.
- Existing `/api/live-audio/**` and `/api/live-video/**` endpoints remain in place for clients and older app versions.

This is a backend API unification layer, not yet a single Prisma room table or a shared in-room media session. It deliberately avoids a destructive database migration. The next backend milestone is a shared room identity/participant contract and explicit camera capability for audio-created rooms, followed by native/web client adoption and only then a rehearsed data migration decision.

### Phase 2 verification boundary

The API facade must pass TypeScript/lint and integration tests against Postgres/Redis. Tests must prove both modes preserve their current paywall and visibility rules, invalid modes are rejected, scheduled rooms remain scheduled, and aggregated discovery returns both modes with independent cursors. No production database migration is part of this phase.
