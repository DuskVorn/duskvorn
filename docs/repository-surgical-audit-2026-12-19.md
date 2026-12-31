# DuskVorn repository surgical audit

**Audit date:** 2026-12-19  
**Repository:** `DuskVorn/duskvorn`  
**Audited baseline:** `main` at `5e7e8933278173b6d2e3b8a1028a934c191a5c9b`  
**Scope:** tracked Git tree, root architecture, branding references, retired Launchpad remnants, native/mobile project boundaries, and high-risk cleanup candidates.

## Repository inventory

The baseline Git tree contains **3,548 entries: 2,447 files and 1,101 directories**. The tree is not truncated. The repository includes the Next.js/TypeScript web application, Prisma schema and migrations, Redis/realtime services, native Android (Kotlin), native iOS (Swift), Capacitor shells, shared assets, localization resources, tests, scripts, and GitHub Actions workflows.

The central `src/lib/translations.ts` source is approximately **26 MB** and is the shared 49-language source of truth. It is a build/bundle-size optimization candidate, not an unused file.

## Findings and decisions

| Area | Finding | Decision |
| --- | --- | --- |
| Launchpad | No Launchpad source directory or Solana program workspace exists in the current tree. Remaining hits were orphaned translation keys, a mis-namespaced announcement status key, a generic URL-validation test fixture, and an obsolete code comment. | Remove retired FAQ/catalog remnants; reuse the existing 49-language generic failed-status translation in announcements; keep URL validation coverage using a real internal path. |
| Solana | Solana libraries are still referenced by wallet linking, creator tips and withdrawal flows. | Preserve. Removing these dependencies would break active wallet/payment functionality, not clean unused Launchpad code. |
| Capacitor `android/` and `ios/` | README and native build configuration identify these as the existing store shells during the transition to native clients. | Preserve until native Android/iOS releases have fully replaced the current store listings and signing configuration. |
| Native Android debug keystore | `android-native/debug.keystore` is referenced by the Android build workflow to keep the debug signing fingerprint stable across CI runs. It is not the release signing key. | Preserve for now; do not confuse it with a production signing secret. |
| Gradle wrappers | Both Android projects carry wrapper files because they are separate Gradle projects. | Preserve both until the Capacitor shells are retired. |
| Media assets | Large PNG/WebM files under `public/gifts/` and the Open Graph artwork are runtime UI/media assets. | Preserve; file size alone is not evidence of dead code. |
| npm dependency graph | Baseline audit reported 69 advisories (35 moderate, 28 high, 6 critical). The lockfile also contained 40 unreachable packages from retired Launchpad/DEX trees. | Removed 40 unreachable Launchpad/DEX lockfile entries, 45 packages from the unused Mocha/Chai test stack, and 15 packages from unused BN/ts-node tooling; declared the previously transitive `@next/env` and `@livekit/protocol` imports directly. The dependency graph now has 1,334/1,334 reachable package entries after the final manifest changes. Re-run npm audit on the pruned graph and remediate remaining advisories by compatible, tested upgrades. |
| Prisma migrations | Migration names and historical schema identifiers retain old project terminology. | Preserve immutable migration history. Never rename or delete applied migrations as a branding cleanup. |
| API/storage identifiers | Some old prefixes are part of compatibility contracts or persisted client-side keys. | Change newly issued API-key display prefixes and test-only identifiers; preserve migration names and legacy API reads/contracts; migrate the one active session-storage key with a one-time legacy read. Align native test imports with the actual DuskVorn Xcode module. |
| Swift source aliases | Legacy `DuskVornColor`, `DuskVornMetrics`, `DuskVornSpacing`, `DuskVornRadius`, and `DuskVornLog` compatibility aliases had no remaining call-site requirement after updating active references. | Replace active references with DuskVorn types and remove the unused aliases. |
| Ambassador geography | `DuskVornRegion` was an internal type name, not a public API requirement. | Rename to `DuskVornRegion` in its source and consumers. |
| News crawler | The robots.txt user-agent still advertised the retired brand. | Rename the crawler identity and update its unit/integration fixtures together. |

## Changes in this audit branch

- Replaced native Swift design-token call sites with `DuskVornColor`, `DuskVornMetrics`, `DuskVornSpacing`, and `DuskVornRadius`; removed unused DuskVorn compatibility aliases.
- Renamed the ambassador region type to `DuskVornRegion`.
- Renamed the news crawler user-agent to `DuskVornNewsBot` and updated its tests.
- Renamed the active FAQ, investor, news, navigation, music, trust, charity, careers, AI and profile translation-key namespaces from DuskVorn to DuskVorn across all 49 locale dictionaries and their web/native consumers.
- Changed newly generated API-key display prefixes to `dusk_`; existing stored API keys continue to be validated by their hashes.
- Removed unused direct dev dependencies `mocha`, `ts-mocha`, `chai`, `@types/mocha`, and `@types/chai`, along with their now-unreachable lockfile entries; the active test runner remains Vitest. Also removed unused `ts-node` and `@types/bn.js` tooling after confirming there are no source or script references.
- Declared `@next/env` and `@livekit/protocol` as direct dependencies because production code imports them instead of relying on transitive hoisting.
- Removed 16 confirmed-unreferenced source files: the abandoned `Feed` component tree and its `PostActions`, unused `Logo`, `Field` and `SkeletonComment` components, three unused hooks, `limit-checker`, unused Music auth/upload helpers, unused Solana client/config helpers, and the unused UploadThing re-export.
- Renamed old-brand test fixture usernames and design-token test constants; migrated the post-view session key to `duskvorn_viewed_posts` while reading and removing the old key once so active tabs do not recount views.
- Fixed 27 stale iOS XCTest imports that still referenced `DuskVornSocial` although the actual Xcode app module is `DuskVorn`; corrected stale app/file-path comments and added `xcodebuild build-for-testing` so CI compiles the XCTest target instead of silently skipping it.
- Removed the runtime DuskVorn fallback from the careers page; the 49-language catalog cleanup is run by the dedicated guarded workflow.
- Removed the remaining historical DuskVorn mention from the public README while preserving the technical explanation of prior app-store version history.
- Removed the retired DuskVorn-token FAQ from the web FAQ and the native legal/help content model.
- Deleted the one-time empty-Railway-database recovery script and its runbook; they targeted the deleted DuskVorn-era database and included a guarded `prisma db push --accept-data-loss` operation that has no place in the new DuskVorn database workflow.
- Removed the obsolete Launchpad URL from a generic URL-validation fixture.
- Replaced the nonexistent `adminLaunchpad.statusFailed` reference with the existing translated `adminNewsNetwork.failed` label.
- Extended the translation cleanup script to rename 29 active legacy-brand keys across all 49 locale dictionaries, prune 685 orphaned Launchpad/DuskVorn-token FAQ keys per locale (33,565 entries across 49 locales), and regenerate iOS strings. The cleanup is idempotent and validates the generated resources before commit.
- Removed the retired-key exemption from translation-quality tests so remaining active keys are checked rather than silently excluded.

## Deliberately not deleted

Beyond the obsolete database-recovery script/runbook and retired FAQ/catalog entries listed above, no other file or directory is deleted in this first pass. The apparent candidates inspected above are active assets, current app shells, build inputs, compatibility surfaces, or immutable migration history. A file should be deleted only after reference analysis and platform builds demonstrate that it is unreachable.

## Remaining audit work

1. Run the dedicated 49-locale cleanup workflow and confirm it is idempotent.
2. Run the tracked-file naming scan, TypeScript, translation completeness, unit/integration tests, Android debug/release builds, and iOS static/native builds.
3. Re-run npm audit after pruning the 40 orphaned lockfile entries; prioritize remaining critical/high advisories and upgrade only compatible, tested dependency ranges.
4. Continue the file-level reference audit across route handlers, services, platform-specific screens, generated resources, and build configuration; identify truly unreachable modules with import/route/test evidence.
5. Review dependency usage before removing any package from `package.json` or either native dependency manifest.
6. Revisit Capacitor shell removal only after the native applications have replaced the published store builds.
7. Review the non-blocking Knip report for unused TypeScript/JavaScript files and dependencies; manually validate every finding before any additional deletion.

This report records verified findings from the tracked Git tree and code search; it does not claim that every one of the 2,447 files has already passed a full semantic review.
