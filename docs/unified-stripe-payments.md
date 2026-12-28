# DuskVorn unified Stripe payments

## Scope
Stripe is a platform-wide payment provider, not a Marketplace Plus-only integration. This work must converge on one server-side Stripe customer/payment lifecycle while preserving each product's existing entitlement, moderation, revenue split and idempotency rules.

Stripe Connect has a narrower role: it is used when funds must be transferred to an independent seller, creator or other eligible recipient. Ordinary purchases collected by DuskVorn use the platform Stripe account and do not need a connected account.

## Existing payment surfaces discovered in the repository

| Product / purpose | Existing source of truth and behavior | Stripe target |
|---|---|---|
| Account plans (pro, business, enterprise) | PLANS in src/lib/limits.ts; Subscription + SubscriptionPayment lifecycle in src/lib/subscriptions.ts; manual/USDC requests currently grant entitlement through applyVerifiedPayment | Stripe Checkout for web; verified Stripe webhook calls the existing subscription lifecycle exactly once. Monthly/yearly price IDs are server-configured and never accepted from the client. |
| Marketplace Plus | MarketplacePayment, listing/booking and operator-confirmation rules | Stripe platform charge, then approved Connect transfer to seller; aviation payment remains gated by valid quote and operator confirmation. |
| Creator tips | Tip, creator balance, 10% platform fee and 35% of platform fee charity allocation | Platform Checkout/PaymentIntent; only verified webhook may create the tip and credit balances. Connect payout/transfer is a separate lifecycle. |
| Premium posts | PremiumPurchase, PremiumPost, creator balance and existing fee/charity split | Platform Checkout; only verified webhook grants access and posts revenue ledger entries. |
| Advertising campaigns | AdCampaign budget funding and PAYMENT_PENDING/PAYMENT_FAILED/ACTIVE lifecycle | Platform Checkout; activate campaign only after verified successful payment and idempotent status compare-and-swap. |
| Live Gifts coins | CoinPackage, CoinPurchase, CoinWallet; purchases credit integer coin balance | Platform Checkout; credit coins only once from verified webhook. Gift sending remains an internal wallet debit/recipient credit operation, not a new Stripe charge. |
| HELP / charity contributions | Existing contribution and campaign funding routes/ledger | Platform Checkout where a real payable contribution is supported; preserve campaign restrictions, donation allocation and withdrawal rules. Inventory every HELP route before implementation. |
| Creator withdrawals | WithdrawalRequest, reserved creator balance and verified Solana payout wallet | Payout, not a customer payment. Design a separate Connect onboarding/transfer path only after recipient eligibility, payout liability and creator agreement review. Do not silently replace existing Solana withdrawals. |
| User-to-user / wallet transactions | Existing on-chain wallet and payment records | Do not classify internal wallet transfers as Stripe purchases. Only charge a card when a user explicitly buys a product/service. |

This inventory is based on current repository source and must be completed by enumerating every payment-related API route before declaring coverage complete.

## Architecture
1. Platform Stripe customer: create/reuse one Stripe Customer per DuskVorn user for platform-billed purchases. Persist only Stripe identifiers and billing metadata; never card numbers or bank credentials.
2. Server-owned price catalogue: map each purchasable product/plan/package to a Stripe Price or server-side amount rule. Never accept a client-provided amount, currency, seller ID, fee, or Stripe Price ID without resolving it against trusted database configuration.
3. Checkout orchestration: one shared service creates idempotent Checkout Sessions/PaymentIntents with an explicit product purpose and internal reference. Domain routes validate ownership, status, price, limits and eligibility before requesting checkout.
4. Verified webhook settlement: signature-verify raw payload, persist/dedupe event, retrieve canonical Stripe objects as needed, then settle the domain record in a transaction. Browser success/return URLs never grant entitlements or credits.
5. Domain adapters: subscription payments call applyVerifiedPayment; tips/premium posts/ads/coin packages call their existing domain settlement logic, preserving current fee splits, moderation and wallet invariants. All adapters must be idempotent and concurrency-tested.
6. Connect payouts: only seller/creator/beneficiary disbursements use connected accounts and Transfers. A Checkout success is not a payout, and a transfer is not a bank payout.
7. Audit and reconciliation: append-only payment events, provider IDs, refunds, disputes, transfer reversals, failed webhook retries and scheduled reconciliation are required. Do not use MarketplacePayment as a universal ledger for unrelated products.

## Native platform policy
The existing rejectNativePayment rules and ios-native/PARITY.md document store-policy restrictions for subscriptions, tips, premium digital content and ad spend. A Stripe web Checkout must not be made reachable from native app surfaces as a workaround for Apple/Google billing rules. Keep native purchase flows compliant with applicable App Store / Play Billing requirements and their existing restrictions; Stripe web payments are not automatically available in native apps. No native payment-policy restriction may be removed as part of this integration without a separate policy review and approved implementation.

## Required payment operations
- Platform customer create/reuse and customer metadata synchronization.
- One-time Checkout for each supported product purpose.
- Subscription lifecycle: create, renew, cancel-at-period-end, failed renewal, grace/expiry policy, refunds and plan changes. Preserve current calendar-period rules unless a separately approved product decision changes them.
- Partial/full refunds with domain-ledger reversal rules; do not assume a Stripe refund automatically reverses creator balances or delivered digital goods.
- Disputes/chargebacks with evidence deadlines, account restrictions and accounting reconciliation.
- Connect onboarding and capability checks for sellers/creators; cross-border payout eligibility must be checked by Stripe.
- Idempotency at both provider and database levels, duplicate/out-of-order webhook handling, replay tests and reconciliation.
- Currency and tax handling by product, country and Stripe eligibility. No client-supplied currency/amount is authoritative.

## Release gates
- Keep PR #130 draft and unmerged until every payment surface is inventoried and the relevant web/native UX and API integrations are implemented.
- Use Stripe test mode only for integration tests. No live keys, real charges, production webhook, production DB change, or deployment without explicit approval.
- Confirm DuskVorn's legal operating entity, Stripe platform country, product underwriting, tax/VAT, seller/creator contracts, refunds, disputes and payout terms with Stripe/legal reviewers.
- Test each product adapter, failure path, duplicate/out-of-order event, partial/full refund, dispute and reconciliation.
- Preserve existing Solana payment paths until the Stripe path is proven and an explicit migration/dual-provider policy is approved. Do not delete or disable crypto rails as a side effect.
- Do not claim escrow. Separate charges and transfers are not escrow.
