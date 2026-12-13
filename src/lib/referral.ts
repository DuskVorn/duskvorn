import { Prisma } from "@prisma/client";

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

