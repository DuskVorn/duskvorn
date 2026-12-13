import { Prisma } from "@prisma/client";

/*
 * ZRP Launchpad affiliate/referral program.
 *
 * The Ambassador program already has everything needed to *identify* a
 * referral (AmbassadorProfile.invitationCode -> /signup?ref=<code>,
 * already classified as signupSource "REFERRAL" by
 * src/app/api/auth/register/route.ts) - what it never had was a way to
 * credit the referring ambassador back when that signup later generates
 * real platform revenue (see AmbassadorProfile.invitationCode's own
 * comment in schema.prisma). This module is that missing half.
 *
 * Commission is paid out of ZRP's own collected launchpad fees (today:
 * only the token-creation fee), never out of user deposits that pass
 * through the platform to a vesting/staking pool - those are never ZRP's
 * money to share. Commission is credited straight into the ambassador's
 * existing CreatorProfile.balance, the exact same USDC balance tips and
 * premium-post revenue already feed, so it is withdrawable through the
 * existing, already-audited WithdrawalRequest flow (src/lib/withdrawals.ts,
 * /creator/dashboard) - no new payout code, no new place for funds to get
 * stuck.
 */

export const REFERRAL_COMMISSION_RATE = 0.15;

/**
 * Records that `referredUserId` signed up via `ambassadorProfileId`'s
 * invitation link. Call this inside the same transaction as the user's
 * creation (see register/route.ts). Attribution is permanent and
 * first-touch: the unique constraint on Referral.referredUserId means a
 * given account can only ever be attributed once, so this is safe to call
 * exactly once per signup and never needs a pre-check.
 */
export async function attributeReferral(
  tx: Prisma.TransactionClient,
  ambassadorProfileId: string,
  referredUserId: string
): Promise<void> {
  await tx.referral.create({ data: { ambassadorProfileId, referredUserId } });
}

/**
 * Launchpad fee commissions have been retired. Kept as a no-op compatibility
 * export while any remaining call sites are removed; signup attribution
 * remains available to the Ambassador programme.
 */
export async function creditReferralCommission(
  _sourceType: string,
  _sourceId: string,
  _referredUserId: string,
  _feeAmount: number
): Promise<void> {}
