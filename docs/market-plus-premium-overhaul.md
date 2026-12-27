# DuskVorn Market Plus — Premium Marketplace Overhaul

## Objective

Evolve the existing Market Plus implementation into a category-specialized luxury marketplace while preserving DuskVorn's Swiss Modern Premium identity (black, red, white), current account model, moderation controls, and existing platform behavior.

This document is the implementation contract for the dedicated workstream. It does not claim that the features below are already implemented.

## Repository baseline discovered

The current main branch already contains:
- Web marketplace routes under `src/app/marketplace`.
- Listing APIs under `src/app/api/listings`, including browse, detail, favorites, and member listings.
- Shared web UI in `src/components/MarketplaceBrowse.tsx`, `ListingForm.tsx`, and `ListingCard.tsx`.
- Shared marketplace domain definitions in `src/lib/marketplace.ts`.
- Android marketplace screens/repository under `android-native/app/src/main/java/com/duskvorn/social/mobile`.
- iOS marketplace screens/repository under `ios-native/DuskVorn`.
- Shared translation infrastructure in `src/lib/translations.ts`, plus native localization resources.

The current web browse page already uses translated keys and the existing API. The implementation must extend this foundation, not replace it with a parallel marketplace or duplicate listing system.

## Product principles

1. One canonical listing record and one owner relationship.
2. A published listing appears in Market Plus and in its owner's profile Market tab from the same record.
3. Edit, moderation, reservation, sale, expiry, and deletion transitions must be reflected consistently in all surfaces.
4. Specialized categories get typed attributes, validation, search filters, and detail layouts; do not overload one generic form with unrelated fields.
5. Never expose private or rejected listings in public profile or public browse results.
6. Keep buyer/seller communication inside DuskVorn and preserve existing safety, reporting, and moderation workflows.
7. Responsive web and PWA behavior must remain aligned with Android and iOS.
8. No production database reset, destructive migration, or deployment without verified migration safety and passing checks.

## Category workstreams

### Vehicles
Automotive attributes: make, model, trim, first registration/model year, mileage, fuel/energy, transmission, body type, power, drivetrain, condition, price/currency, location, seller type, and media. Filters and sorting must be category-aware. Support vehicle detail pages, seller/dealer identity, favorites, comparison, and inquiry actions.

### Real estate
Property attributes: transaction type (sale/rent), property type, rooms, living area, plot area where applicable, price/rent, currency, address/location visibility controls, availability, features, floor/building data where applicable, floor plans, photos, and virtual-tour media. Add map-based discovery only where reliable location data and privacy rules permit.

### Diamonds and gemstones
Gemstone attributes: natural/lab-grown status, gemstone type, shape, carat, color, clarity, cut, polish, symmetry, fluorescence, measurements, origin/treatment disclosures where supported, certificate issuer/number, and certificate verification status. Certificate claims must never be represented as verified unless independently validated. Support professional B2B inquiry/quotation workflows without implying escrow or custody services that do not exist.

### Other luxury categories
Define category schemas incrementally for yachts/boats, private aircraft/helicopters, hotels/luxury stays, watches/jewelry, and other luxury goods. Each schema must have its own validation and category-specific search facets.

## Listing lifecycle and profile synchronization

- Establish a single canonical listing model with owner/account relation.
- Define explicit lifecycle states (draft, pending review, active, reserved, sold, rejected, expired, archived/deleted) consistent with the current moderation model.
- Public Market Plus and public profile Market tab query the same visibility policy and canonical listing records.
- Publishing must not create a second profile post or duplicate listing.
- If the product also creates a social feed activity, model it as a linked activity/event referencing the listing ID; it must not copy listing data into a second independently editable record.
- Listing detail must link to the seller profile; profile listing cards must link back to the canonical listing detail.
- Status changes and moderation actions must invalidate/update relevant caches and notify the owner where appropriate.
- Preserve an audit trail for moderation and seller actions; public views must not expose private moderation metadata.

## Search and discovery

- Category-specific facets and validated query parameters.
- Server-side filtering, sorting, pagination, and stable cursors.
- Currency-safe price comparisons; never compare raw amounts across currencies.
- Location/radius filters only when backed by trusted geocoding and privacy-safe storage.
- Favorites, saved searches, and opt-in alerts with rate limits.
- Comparison tools must be category-specific and accessible on mobile.

## Trust, safety, and commerce boundaries

- Seller verification state and professional seller profiles.
- Report listing, block seller, moderation queue, anti-fraud signals, duplicate detection, and document review.
- Clearly distinguish seller-provided claims from independently verified facts.
- No payment, escrow, financing approval, diamond certification, vehicle inspection, or property legal guarantee should be implied unless a separately reviewed product capability actually exists.
- Respect privacy, data minimization, retention, and applicable Swiss/EU consumer and marketplace obligations.

## Localization — all 49 supported locales

Audit and complete every Market Plus string in the repository's existing 49-locale catalog. Do not invent a new locale list or alter unrelated translations.

Coverage includes:
- Web routes, components, forms, filters, validation, empty/loading/error states, dialogs, admin and moderation.
- PWA install/offline/update prompts and accessible labels where marketplace-specific.
- Android resources, Compose labels, content descriptions, notifications, validation and error states.
- iOS string catalogs/resources, accessibility labels, alerts, notifications and error states.
- Plurals, interpolation placeholders, number/date/currency formatting, RTL layout, fallback behavior, and locale-specific sorting.

Translation quality gate:
- Preserve key names, placeholders, plural rules and formatting tokens exactly.
- Do not machine-fill missing human translations and mark them as complete.
- Produce a key/locale coverage report; missing or suspicious entries must remain visible as failures.
- Confirm the same meaning and lifecycle terminology across Web/PWA/Android/iOS.
- Add automated tests for key parity, placeholder parity, missing values, RTL-sensitive layouts, and native resource parity.

## Delivery phases and acceptance gates

### Phase 0 — Audit (no behavior changes)
- Map current Prisma listing schema, APIs, authorization, moderation, profile routes, caches, and existing tests.
- Inventory all 49 locale files/catalogs and native localization pipelines.
- Identify current category values and migration constraints.
- Record baseline web, PWA, Android, iOS and CI results.

### Phase 1 — Canonical listing/profile contract
- Implement or confirm the canonical listing-owner relationship and lifecycle contract.
- Add profile Market tab backed by the same listing query/policy.
- Add API/integration tests for publish, edit, reserve, sold, delete/archive, rejected, expired, and ownership boundaries.

### Phase 2 — Specialized category data
- Add additive, backward-compatible category attributes and validation.
- Add category-specific forms, detail views, filters, indexes, and tests.
- Backfill only when safe; no destructive data changes.

### Phase 3 — Search, trust and premium UX
- Implement category-aware search and discovery.
- Implement saved searches/alerts and comparison only with server-side limits and privacy controls.
- Improve responsive Swiss Modern Premium visual hierarchy without regressing existing routes.

### Phase 4 — Native parity
- Implement corresponding Android and iOS flows against the same API contract.
- Keep native models, validation, status handling, accessibility and localization aligned.

### Phase 5 — 49-locale completion
- Complete the audited Market Plus key set across all 49 supported locales and both native platforms.
- Run catalog completeness, placeholder, plural, RTL, and cross-platform parity checks.

### Phase 6 — Verification and release
- Run focused unit/integration tests, full TypeScript/lint/test/build checks, PWA checks, Android Gradle tests/build, and iOS build/tests where CI runners are available.
- Validate migration against a non-production database snapshot.
- Verify Railway preview/sandbox deployment and smoke-test core flows.
- Open separate, reviewable PRs if the work becomes too large; do not merge failing or unverified changes.
- Production deployment only after all release gates pass and migration/rollback plan is documented.

## Required end-to-end scenarios

1. A verified member creates a vehicle listing; after moderation it appears once in Market Plus and in that member's profile Market tab.
2. Editing the listing updates both surfaces without duplicate records.
3. Reserving, selling, expiring, rejecting, or removing it updates all public surfaces consistently.
4. A different member cannot edit, delete, or view private seller/moderation data.
5. Vehicle filters return only matching vehicle records and preserve pagination.
6. Real-estate filters and property details validate category-specific units and privacy.
7. Diamond listings expose certificate metadata accurately and never falsely claim verification.
8. Report/block/moderation actions work across web and native clients.
9. Every marketplace key resolves correctly in all 49 locales on web/PWA, Android, and iOS.
10. Existing unrelated social, music, wallet, and account features remain unchanged.

## Non-goals for this workstream

- Copying competitor branding, layout, text, or proprietary data.
- Launching payment/escrow or regulated financial services by implication.
- Replacing the existing account/profile system.
- Rewriting unrelated platform features.
- Deploying unreviewed schema changes directly to production.
