# Stripe Connect — Marketplace Plus integration

## Scope and release boundary

New connected accounts now use Stripe Accounts v2 (`POST /v2/core/accounts`) with a recipient configuration requesting `stripe_balance.stripe_transfers`, Express dashboard access, and platform-collected fees/loss responsibility. Seller status is retrieved through Accounts v2 with the recipient configuration and requirements included. Stripe-hosted Account Links onboarding is created with the v2 account-link API. PaymentIntents, Checkout Sessions, Transfers and Refunds remain on their supported v1 endpoints; this is intentional because the charge/transfer resources are separate from account creation. The API version is pinned in code as `2026-12-16.endive`. DuskVorn does not collect or store bank details or identity documents.

The payment flow uses **separate charges and transfers**:
1. Buyer checks out on DuskVorn. The charge is created on the platform account.
2. A verified Stripe webhook confirms capture and updates the internal payment ledger.
3. Funds are not transferred to a seller by the checkout endpoint.
4. An authorized operations/admin action releases the seller net amount to their connected account after fulfilment checks.
5. Stripe handles the connected account's bank payout schedule. The transfer to a connected account is not the same thing as a bank payout.

This is not escrow and must not be marketed as escrow. Platform custody, settlement timing, refund rights, reserves, dispute liability and any delayed-transfer model require Stripe approval and legal review for the platform's actual operating countries.

## Environment variables

Set only in a protected secret manager / Railway variables (never commit values):
- `STRIPE_SECRET_KEY`: Stripe test key initially; live key only after explicit production approval.
- `STRIPE_WEBHOOK_SECRET`: signing secret for the registered webhook endpoint.
- `APP_URL`: canonical HTTPS application origin.
- `MARKETPLACE_COMMISSION_BPS`: integer basis points, default 500 (5%). This is a provisional code default, not an approved commercial rate.

Webhook endpoint:
- `POST /api/marketplace/stripe/webhook`
- Subscribe to the thin Accounts v2 event `v2.core.account.updated` (and `v2.core.account.created` if account lifecycle auditing is enabled), plus `checkout.session.completed`, `checkout.session.async_payment_succeeded`, `payment_intent.succeeded`, `payment_intent.payment_failed`, `checkout.session.expired`, `charge.refunded`, and `charge.dispute.created`. The webhook handler retrieves the v2 account after an account update to read the recipient capability and requirements.
- Configure the endpoint secret separately for test and live modes.

## API routes

- `POST /api/marketplace/stripe/connect/onboarding`: authenticated seller creates/reuses an Accounts v2 recipient account and receives a short-lived Stripe-hosted onboarding URL.
- `GET /api/marketplace/stripe/connect/status`: retrieves Accounts v2 recipient capability and requirements; `stripe_transfers.status === active` is the readiness signal.
- `POST /api/marketplace/stripe/checkout`: authenticated buyer starts Checkout for an active, priced listing. Requires an Idempotency-Key header.
- `POST /api/marketplace/stripe/transfers/release`: admin-only release of seller net after payment confirmation; refuses unreleased or unconfirmed aviation bookings.
- `POST /api/marketplace/stripe/refunds`: admin-only full/partial refund; reverses an already-created transfer where applicable.
- `POST /api/marketplace/stripe/webhook`: signature-verified event receiver.

## Accounting

Amounts are stored as integer minor units. Commission is computed from `MARKETPLACE_COMMISSION_BPS`; seller net is gross less platform commission. Stripe processing fees are charged to the platform for this separate-charge-and-transfer flow and must be included in pricing/margin analysis. Do not use `application_fee_amount` with separate charges and transfers.

A successful charge does not automatically release a seller transfer. Transfers use the Stripe charge as `source_transaction` and an idempotency key. Refunds after a transfer request a transfer reversal. Disputes need a separate operational process: Stripe debits the platform for platform charges and DuskVorn must reconcile/recover funds and respond to evidence deadlines.

## Safety and known gaps before activation

- **Before merge:** verify the pinned Accounts v2 version and account-link flow against the actual DuskVorn Stripe platform in test mode. The repository code now uses `configuration.recipient` with `stripe_balance.stripe_transfers`, `dashboard: express`, and application fee/loss responsibility for separate charges and transfers.
- Confirm the legal platform entity country, Stripe Connect approval, permitted connected-account countries and cross-border payout approval. The user's profile country is not proof of the platform's legal country or Connect eligibility.
- Confirm Stripe has approved DuskVorn's business model and each Marketplace Plus vertical. High-value real estate, diamonds, aircraft sale/charter, deposits and brokerage activity may require additional underwriting or may be restricted.
- Obtain legal review for marketplace terms, seller agreements, merchant-of-record allocation, taxes/VAT, consumer cancellation/refund rules, KYC/AML, sanctions, chargebacks and delayed transfers.
- Commission default is provisional; approve the commercial rate and fee disclosure before production.
- Add seller-facing account onboarding/status UI and buyer checkout UI on Web/PWA, Android and iOS.
- Add complete booking quote/confirmation-to-checkout linkage for private aviation before taking charter payments.
- Add append-only payment lifecycle events and reconciliation jobs before production; current webhook deduplication and payment status handling require concurrency and replay tests.
- Add integration tests using Stripe test mode and Stripe CLI, including duplicate/out-of-order webhooks, payment failure, partial/full refund, refund after transfer, seller capability loss, transfer failure and dispute handling.
- Confirm Stripe presentment and settlement support for every enabled country/currency pair. The amount helper handles Stripe's standard two-decimal currencies and the documented zero-decimal set; currency-specific exceptions and business eligibility still require an explicit allowlist and tests.
- No production deployment, live keys, live webhook, or real charge is authorized by this branch.

## Test procedure (after CI is green)

1. Configure Stripe test keys and test webhook secret in an isolated non-production environment.
2. Run Stripe CLI forwarding to the local/staging webhook endpoint.
3. Complete seller onboarding using Stripe test data.
4. Verify account.updated updates the local seller capability state.
5. Create a low-value test listing and complete Checkout with Stripe test card data.
6. Confirm the order becomes paid only from a verified webhook, not from the browser return URL.
7. Release the seller transfer through the admin-only route and verify the connected account balance transaction.
8. Run partial and full refunds, both before and after transfer; verify reversals and local ledger.
9. Replay webhook payloads and verify idempotent results.
10. Keep live mode disabled until all legal, business, security, accounting, native and end-to-end checks are signed off.
