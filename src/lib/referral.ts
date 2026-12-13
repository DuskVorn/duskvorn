import { Prisma } from "@prisma/client";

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
