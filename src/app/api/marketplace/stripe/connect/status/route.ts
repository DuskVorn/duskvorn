export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import type { Prisma } from "@prisma/client";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeV2Retrieve } from "@/lib/stripe-connect";

type StripeV2Account = {
  id: string;
  configuration?: {
    recipient?: {
      capabilities?: {
        stripe_balance?: {
          stripe_transfers?: { status?: string };
        };
      };
    };
  };
  requirements?: { entries?: unknown[]; [key: string]: unknown };
};

export async function GET() {
  const auth = await requireActiveUser();
  if (!auth.ok) return auth.response;
  const connected = await prisma.stripeConnectedAccount.findUnique({ where: { userId: auth.userId } });
  if (!connected) return NextResponse.json({ connected: false, status: "NOT_STARTED" });
  try {
    const account = await stripeV2Retrieve<StripeV2Account>(
      `/core/accounts/${encodeURIComponent(connected.stripeAccountId)}?include[]=configuration.recipient&include[]=requirements`,
    );
    const capability = account.configuration?.recipient?.capabilities?.stripe_balance?.stripe_transfers?.status;
    const transferStatus = capability === "active" ? "ACTIVE"
      : capability === "pending" ? "PENDING"
      : capability === "inactive" ? "RESTRICTED" : "PENDING";
    const isReady = transferStatus === "ACTIVE";
    const updated = await prisma.stripeConnectedAccount.update({
      where: { id: connected.id },
      data: {
        detailsSubmitted: isReady,
        payoutsEnabled: isReady,
        transfersCapability: transferStatus,
        onboardingStatus: isReady ? "ACTIVE" : "PENDING",
        ...(account.requirements === undefined ? {} : { requirementsDue: account.requirements as Prisma.InputJsonValue }),
        lastSyncedAt: new Date(),
      },
      select: { stripeAccountId: true, countryCode: true, onboardingStatus: true, transfersCapability: true, payoutsEnabled: true, detailsSubmitted: true, requirementsDue: true, lastSyncedAt: true },
    });
    return NextResponse.json({ connected: true, account: updated });
  } catch (error) {
    console.error("Stripe Accounts v2 status refresh failed:", error);
    return NextResponse.json({ error: "Unable to refresh seller verification status." }, { status: 502 });
  }
}
