export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeAccount = {
  id: string;
  details_submitted?: boolean;
  payouts_enabled?: boolean;
  capabilities?: { transfers?: string };
  requirements?: { currently_due?: string[] };
};

export async function GET() {
  const auth = await requireActiveUser();
  if (!auth.ok) return auth.response;
  const connected = await prisma.stripeConnectedAccount.findUnique({ where: { userId: auth.userId } });
  if (!connected) return NextResponse.json({ connected: false, status: "NOT_STARTED" });
  try {
    const account = await stripeRequest<StripeAccount>(`/accounts/${connected.stripeAccountId}`, new URLSearchParams());
    const transferStatus = account.capabilities?.transfers === "active" ? "ACTIVE"
      : account.capabilities?.transfers === "pending" ? "PENDING" : "RESTRICTED";
    const updated = await prisma.stripeConnectedAccount.update({
      where: { id: connected.id },
      data: {
        detailsSubmitted: Boolean(account.details_submitted),
        payoutsEnabled: Boolean(account.payouts_enabled),
        transfersCapability: transferStatus,
        onboardingStatus: account.details_submitted ? "ACTIVE" : "PENDING",
        requirementsDue: account.requirements?.currently_due ?? [],
        lastSyncedAt: new Date(),
      },
      select: { stripeAccountId: true, countryCode: true, onboardingStatus: true, transfersCapability: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: true, lastSyncedAt: true },
    });
    return NextResponse.json({ connected: true, account: updated });
  } catch (error) {
    console.error("Stripe account status refresh failed:", error);
    return NextResponse.json({ error: "Unable to refresh seller verification status." }, { status: 502 });
  }
}
