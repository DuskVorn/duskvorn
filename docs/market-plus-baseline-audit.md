# Market Plus — baseline audit (2026-12-27)

This is a source-level audit of the current `main` branch. It records what is present and what must be implemented before feature work. It is not a runtime or device test report.

## Confirmed existing foundation

### Web/API and data model
- `src/app/api/listings/route.ts` exposes public browse and creation. New listings enter `PENDING_REVIEW`.
- `src/app/api/listings/[id]/route.ts` handles detail, seller edits and deletion. Public non-owner detail is restricted to `ACTIVE` listings.
- `src/app/api/listings/mine/route.ts` returns the current seller's listings across statuses.
- `src/lib/marketplace.ts` currently defines seven categories: luxury cars, yachts/boats, private aircraft, luxury hotels/resorts, luxury real estate, watches/jewelry, and other luxury.
- `prisma/schema.prisma` defines one canonical `Listing` model with `sellerId`, category, title, description, price/currency, location, image/video URLs, moderation status, expiry, favorites and reports. The model currently has no typed category-specific attribute fields or category-detail relations.
- `User.listings` already relates users to listings through `ListingSeller`; this is the correct base for profile synchronization without duplicating listing records.

### Native clients
- Android has marketplace screens, form/view-model, detail, favorites and My Listings implementations.
- iOS has listing models, repository, composer, detail and My Listings implementations.
- iOS `ProfileView` currently exposes profile analytics, replies and posts flows in the inspected source; a Market tab is not evident in the inspected profile implementation and needs a full route/navigation audit before adding it.

### Locale inventory
- `src/lib/translations.ts` declares 49 web language codes and 49 language blocks.
- The current marketplace namespace contains 82 keys in each of those 49 web language blocks (4,018 marketplace key/value entries in total).
- Android contains 49 `strings.xml` resource sets (the default `values` set plus 48 named locale directories).
- iOS contains 49 `Localizable.strings` catalogs, including `en`.
- These counts confirm catalog presence and key-count parity only. They do **not** prove translation accuracy, native key parity, placeholder/plural correctness, complete UI coverage, or successful rendering on devices. Those require dedicated automated checks and human review.

## Gaps confirmed from source inspection

1. **Category taxonomy:** the server/client shared category enum has seven values and no dedicated diamonds/gemstones category. Diamonds are currently at risk of being forced into the generic `OTHER_LUXURY` category.
2. **Typed category data:** the canonical Prisma `Listing` model contains generic listing fields only. It has no typed vehicle, property, gemstone, yacht, aircraft, hotel or watch attributes.
3. **Profile surface:** the seller relation exists, but profile Market-tab presence and shared visibility behavior are not yet proven end-to-end across Web, Android and iOS.
4. **Lifecycle vocabulary:** the current `ListingStatus` enum is `DRAFT`, `PENDING_REVIEW`, `ACTIVE`, `REJECTED`, `SOLD`, `EXPIRED`, `REMOVED`. There is no `RESERVED` state in the inspected shared marketplace definitions. Do not add one until API, moderation, native clients and backward compatibility are designed together.
5. **Localization validation:** identical key counts do not prove the correct 49 official locales or genuine human translation quality. The audit must compare actual key sets, placeholders, plural forms, Android/iOS labels and runtime fallbacks.

## Implementation decisions

- Keep the existing `Listing` as the canonical record and retain the `sellerId` relation.
- Prefer typed category-detail tables/relations (or another explicitly justified schema design) over an unbounded JSON blob. Enforce one-to-one ownership and category compatibility at the API/database boundary.
- Make schema changes additive, with a migration and rollback plan. Never reset or recreate the production database.
- Reuse current moderation and report/block protections. Category-specific edits to an approved listing must respect the existing re-review behavior.
- Add a public profile listing query that reuses the same visibility policy as marketplace browse; never leak rejected, pending, expired or removed listings.
- Keep native clients aligned to the server contract; no independent local lifecycle interpretation.
- Do not claim all 49 locales are fully translated based on resource-file counts. Add key/placeholder/plural/parity checks first, then human-review every changed string.

## Next implementation sequence

1. Finish inventory of profile routes/components and native profile navigation.
2. Extract the existing category and status contracts and add contract tests before changing them.
3. Design typed detail models for vehicles, real estate and diamonds/gemstones first.
4. Implement profile Market tab using the canonical listing relation and common visibility rules.
5. Add the 49-locale coverage checker and native parity tests before adding new UI strings.
6. Implement Android/iOS parity and run all CI/device-build checks.
7. Validate migrations and preview deployment in an isolated Railway sandbox before any production rollout.
