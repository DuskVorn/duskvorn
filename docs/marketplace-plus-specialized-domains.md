# DuskVorn Marketplace Plus — Specialized Domain Architecture

Status: implementation plan for the specialized marketplace. This document does not claim that the domain modules are shipped.

## Product direction

DuskVorn Marketplace Plus is a multi-domain marketplace, not a generic classifieds feed. It has four specialized verticals:

1. Automotive — AutoScout24-class discovery and seller inventory.
2. Real estate — Homegate-class buy, sell and rent discovery.
3. Diamonds — professional diamond discovery and trade, comparable in workflow depth to VDB.
4. Private aviation — private aircraft and jet offers, with the Jet24 reference supplied by product direction.

The existing canonical `Listing` remains the single source of truth for publication, seller ownership, moderation, favorites, reporting, expiry and profile display. A listing must appear in the marketplace and on its owner's profile from the same record. Do not create a second profile inventory or duplicate listing record.

## Current baseline (verified in main)

- Prisma currently has one generic `Listing` model and `ListingCategory` values: `LUXURY_CARS`, `YACHTS_BOATS`, `PRIVATE_AIRCRAFT`, `LUXURY_HOTELS_RESORTS`, `LUXURY_REAL_ESTATE`, `WATCHES_JEWELRY`, `OTHER_LUXURY`.
- `Listing` stores common title, description, optional price/currency or price-on-request, location, media, moderation status, views and expiry.
- `GET /api/listings` supports generic category, text, location, price range and sort filters. `POST /api/listings` creates a generic listing and starts it in `PENDING_REVIEW`.
- Marketplace home currently renders a generic category grid and generic listing cards.
- The existing profile listings endpoint and profile Market tab use the canonical `Listing` record.
- There are no verified, typed domain-specific automotive, real-estate, diamond or aircraft detail models in the current schema. Do not represent the product as feature-complete until these exist and are integrated end-to-end.

## Data architecture

Keep `Listing` as the aggregate root. Add one-to-one, category-specific detail records keyed by unique `listingId` and cascading from `Listing`:

- `AutomotiveListingDetails`
- `RealEstateListingDetails`
- `DiamondListingDetails`
- `AircraftListingDetails`

Each detail record is optional at the database level to support existing listings and gradual migration, but creation/update APIs must require the correct detail payload for the selected specialized category. Validate category/detail consistency server-side. Do not accept arbitrary client JSON as the long-term domain contract.

Common fields stay on `Listing`: seller, title, description, price/currency/price-on-request, location, trusted media, moderation, lifecycle, favorites and reports. Domain-specific facts belong only in the corresponding detail model. Do not duplicate seller, media, price or lifecycle state in detail tables.

## Automotive vertical

Support structured search and filters for make, model, model variant, first registration/model year, mileage, price/currency, fuel/energy type, power, transmission, body type, consumption, EV range/battery where applicable, location/radius, private seller vs dealer, and financing/leasing availability. Listing detail should support rich photo/video galleries, seller identity, technical specifications, favorites, comparison, and saved-search/alert foundations. Never fabricate a vehicle history or verification badge; show only sourced/verified data.

## Real-estate vertical

Support sale, purchase and rental intents; property type; price/currency; living area; plot area where relevant; rooms; availability; location and map coordinates; floor/building facts where relevant; floor plans and virtual tours as trusted media; seller/agency contact; favorites; saved searches/alerts; and a mortgage calculator with explicit assumptions. Neighborhood information must be sourced and labeled, never inferred as a fact from a postal address.

## Diamond vertical

Support natural vs laboratory-grown; shape; carat weight; color; clarity; cut/polish/symmetry where applicable; fluorescence; measurements; certificate issuer and certificate number (including GIA/IGI); certificate verification URL/status only when actually verified; HD/360 media; professional supplier identity; compare; quote request; reservation/purchase inquiry; secure buyer-supplier messaging; and B2B workflows. Do not claim a certificate is authentic merely because a number was entered.

## Private aviation vertical

Build a dedicated aircraft/jet vertical rather than treating an aircraft as a car or generic luxury item. The product must distinguish aircraft offered for sale from charter/flight availability if both are supported. Typed data should cover aircraft make/model, year, passenger capacity, range, cabin configuration, base/location, operational availability, offer type, pricing or quote-on-request, and relevant operator/seller details. Safety, operator, registration, airworthiness and certification claims must be evidence-backed and clearly distinguish seller-provided information from independently verified information. Confirm exact Jet24 workflow expectations before implementing booking/payment commitments.

## Cross-vertical workflows

- One canonical listing ID and owner across marketplace search, category results, detail page, seller dashboard, favorites, messaging/inquiries and profile Market tab.
- Category-specific creation and edit forms with server-side validation.
- Moderation remains mandatory: new listings and material edits must pass the existing review workflow.
- Search filters are typed, validated, indexed where justified, and enforced server-side.
- Public visibility must continue to honor active/non-expired state, banned/deleted seller restrictions, profile privacy and bidirectional blocks.
- Price-on-request is first-class; never render a fabricated zero price.
- Use trusted DuskVorn upload URLs for listing media.
- Localize all new UI strings across the supported Web/Android/iOS locales; no hard-coded user-facing copy.
- Maintain Web/PWA, Android and iOS parity. A platform is not complete merely because the API or static parity audit passes.

## Delivery sequence

1. **Foundation audit and contract**: inspect all listing creation/edit/browse/detail/profile flows and tests; define exact enum/category mapping, subtype schema, validation and migration/backfill strategy.
2. **Domain data and API**: additive Prisma migration and typed detail APIs; compatibility for existing generic listings; integration tests for authorization, privacy, category consistency, price and media validation.
3. **Automotive vertical**: structured create/edit, browse/search filters, detail specifications and seller workflow across clients.
4. **Real-estate vertical**: transaction intent, property facts, location/map, floor plans/virtual tours and mortgage estimate.
5. **Diamond vertical**: gemological attributes, certificate evidence handling, supplier inquiries and B2B.
6. **Private aviation vertical**: sale/charter distinction, aircraft facts, availability and evidence-backed operator claims.
7. **Cross-platform parity and release**: Web/PWA, Android and iOS builds, localization audit, end-to-end tests, security review and production verification.

## Non-goals and safeguards

- Do not clone the referenced platforms' branding, layouts or proprietary content. Use them as product capability benchmarks and create a distinct DuskVorn experience.
- Do not make payments, escrow, reservations, flight bookings, financing approvals, certificate authenticity or vehicle/property verification claims until their workflows and providers are explicitly implemented and verified.
- Do not deploy schema changes to production as part of an unreviewed branch.
- Do not merge a phase with failing required checks or unverified native builds.


## Expanded product requirements confirmed by product owner

The following are explicit acceptance requirements for the implementation. They are product scope, not a statement that the features are already available.

### Automotive — complete vehicle marketplace

- Make, model, trim/variant, first registration, model year, mileage and vehicle condition.
- Transmission, drivetrain, fuel/energy, engine displacement, power, emissions, consumption, body style and equipment.
- Electric/hybrid data: battery capacity, usable capacity when known, WLTP/rated range, charging capability and charging connector where applicable.
- Asking price, currency, price-on-request, leasing/financing offer details and clear disclosure that estimates are not lender approvals.
- Private seller/dealer, dealer inventory, location/radius, photo/video, favorites, side-by-side comparison, saved searches, alerts and listing history.
- Search filters must be category-specific and query the typed automotive fields, not scrape values from titles/descriptions.

### Real estate — complete property marketplace

- Explicit transaction intent: buy, sell or rent; rent period and availability where relevant.
- Property type, living area, plot area, room count, bedrooms, bathrooms, construction year, condition, floor, total floors, parking and energy/heating facts where applicable.
- Price, recurring rent/charges and deposit where relevant, currency, price-on-request and agency/private seller identity.
- Geospatial map search, map pin/coordinates, neighborhood context with source attribution, floor-plan documents, photo galleries and virtual-tour media.
- Mortgage calculator with editable assumptions (purchase price, down payment, interest rate, term, fees/taxes where configured), clearly labeled as an estimate and not a bank offer or approval.
- Viewing requests with preferred time windows, seller/agency response and confirmed/cancelled status; do not imply a visit is booked until the owner confirms it.

### Diamonds — complete diamond trading marketplace

- Natural or laboratory-grown, shape, carat, color, clarity, cut grade, polish, symmetry, fluorescence, measurements, proportions and treatments/disclosures where known.
- Certificate issuer, certificate number, report date and verification state. GIA/IGI lookup must be performed through an authorized/official source before displaying independently verified status; user-entered numbers remain unverified.
- High-resolution imagery, 360-degree media, supplier identity and professional/B2B account context.
- Structured search, filter, side-by-side comparison, quote requests, buyer-supplier messaging, reservation inquiry and transaction status.
- Preserve distinctions between seller-provided data, document evidence and independently verified certificate data.

### Private aviation — sale, charter and booking workflow

- Separate offer modes: aircraft for sale, charter flight/empty-leg offer and operator-managed availability. Never mix aircraft sale price with charter hourly/route pricing.
- Aircraft manufacturer, model/variant, year, range, passenger capacity, cabin configuration, baggage capacity, speed and airport/base details where provided.
- Operator/seller identity, operating region, fleet/aircraft association, availability windows, route/origin/destination for charter requests and quote-on-request.
- Booking workflow: availability inquiry → operator review → quote → customer acceptance → operator confirmation → booking status. Include cancellation/decline/expiry states and an auditable event history.
- A request is not a confirmed reservation until the operator confirms it. Payment, deposits, cancellation fees, live aircraft tracking, flight dispatch, regulatory checks and real-time fleet integrations require explicit implementation and provider/legal review.
- Distinguish self-reported operator/aircraft details from evidence-backed verification. Never imply that listing a jet proves airworthiness, insurance, operator authorization or flight availability.

### Shared discovery and trust features

- Category-specific search facets, sort options, saved searches and alerts; compare only like-for-like attributes and clearly show missing data.
- Seller/operator profiles, listing inventory, favorites, inquiry threads, quote/viewing/booking requests and status notifications must reference the same canonical listing ID.
- Server-side validation and authorization for every transition; idempotent request/confirmation operations to prevent duplicate bookings or quote requests.
- Audit trail for material listing edits, moderation decisions, certificate verification events and booking status changes.
- Currency and unit normalization for comparisons, while retaining original seller-entered values and clearly labeling conversions.
- No fabricated ratings, certifications, availability, neighborhood facts, vehicle history, mortgage approvals or operator credentials.
