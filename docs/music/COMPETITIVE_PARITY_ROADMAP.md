# DuskVorn Music — Competitive Parity Roadmap

**Status:** programme opened; implementation and verification are tracked separately.  
**Tracking issue:** #156  
**Target:** Web, PWA, Android and iOS.

## Product direction

DuskVorn Music should become a complete, privacy-first European music service, not a visual clone of Spotify. The product should combine a reliable listening experience, a strong independent-artist ecosystem, European discovery and a lawful catalogue.

## Verified starting point

The repository's current iOS parity matrix records the following as implemented across Web, Android and iOS where applicable:

- Music home, genre discovery and track browsing
- Artist profiles, artist following and album pages
- Playlist browsing, creation, editing, deletion and track ordering
- Track likes, listening history and library
- Persistent player, seek, shuffle, repeat and queue
- Native background playback, lock-screen controls and audio route handling
- Music Studio artist profile, track publishing and album management

The matrix is a repository-level implementation record. Physical-device QA, production behaviour, service-provider rights and catalogue scale must be independently verified before being advertised as delivered.

## Priority order

### P0 — Listening essentials
1. Offline listening: download manager, local encrypted cache, storage quota, removal, expiry and entitlement/licence checks.
2. Lyrics: provider integration, timed lyrics format, plain-text fallback, language selection and rights handling.
3. Audio quality: explicit source-aware quality tiers, adaptive streaming and truthful codec/bitrate reporting. Never label a stream lossless unless the source and delivered stream are lossless.
4. Player reliability: retry/backoff, playback state recovery, gapless/crossfade feasibility, sleep timer and accessibility.
5. Web/PWA/Android/iOS parity and regression coverage.

### P1 — Discovery
1. Privacy-minimised recommendation service with explainable signals and opt-out controls.
2. Artist, track and genre radio.
3. Country and regional charts with anti-manipulation controls.
4. Search relevance, metadata aliases and multilingual indexing.
5. Followed-artist release notifications.

### P2 — Artist and label ecosystem
1. Label/distributor catalogue ingestion and validation.
2. Rights ownership, territory, term and takedown workflows.
3. Play eligibility, fraud detection and audit trails.
4. Royalty ledger, statements and payout reconciliation.
5. Artist analytics and audience insights.

### P3 — Social and commercial
1. Playlist import/export via supported, user-authorised APIs.
2. Collaborative playlists and shared listening.
3. Subscription entitlements, family plans and trials.
4. Payments, refunds, tax handling and support workflows.
5. Podcasts and radio only after rights and operational requirements are approved.

## Engineering rules

- Inspect the current Prisma schema and migration history before proposing schema changes.
- Keep each implementation in a focused PR with tests and a clear rollback path.
- Use feature flags for incomplete, provider-dependent or rights-dependent capabilities.
- Never scrape competitor catalogues or bypass provider restrictions.
- Do not promise catalogue size, offline availability, lyrics, lossless audio or royalties without evidence.
- Preserve DuskVorn's privacy commitments and collect only data needed for the feature.
- Update `ios-native/PARITY.md` only after the corresponding implementation and tests exist.
- Run CI and report actual outcomes; code presence alone is not proof of completion.

## Acceptance criteria for each feature

A feature is complete only when:
1. Backend/API behaviour is implemented and authorised correctly.
2. Web and PWA experience works.
3. Android and iOS experience works, or a documented platform limitation is accepted.
4. Localisation and accessibility are covered.
5. Unit/integration/regression tests pass.
6. Rights, privacy, security and failure states are handled.
7. Documentation and parity matrix match the shipped behaviour.
