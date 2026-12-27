export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeV2Request } from "@/lib/stripe-connect";

type StripeV2Account = { id: string };
type StripeV2AccountLink = { url: string; expires_at?: number };

export async function POST(req: NextRequest) {
  const auth = await requireActiveUser();
  if (!auth.ok) return auth.response;
  try {
    const body = await req.json();
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { id: true, email: true, name: true, stripeConnectedAccount: true },
    });
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
    const country = typeof body?.countryCode === "string" ? body.countryCode.toUpperCase() : "";
    const entityType = body?.businessType === "company" ? "company"
      : body?.businessType === "individual" ? "individual" : "";
    if (!country || !/^[A-Z]{2}$/.test(country) || !entityType) {
      return NextResponse.json({ error: "Provide the seller's legal country and businessType (individual or company)." }, { status: 400 });
    }
    if (user.stripeConnectedAccount && user.stripeConnectedAccount.countryCode !== country) {
      return NextResponse.json({ error: "The legal country of an existing Stripe connected account cannot be changed here. Contact support." }, { status: 409 });
    }

    let accountId = user.stripeConnectedAccount?.stripeAccountId;
    if (!accountId) {
      const account = await stripeV2Request<StripeV2Account>("/core/accounts", {
        contact_email: user.email,
        display_name: user.name || user.email,
        dashboard: "express",
        identity: { country: country.toLowerCase(), entity_type: entityType },
        configuration: {
          recipient: {
            capabilities: {
              stripe_balance: { stripe_transfers: { requested: true } },
            },
          },
        },
        defaults: {
          responsibilities: {
            fees_collector: "application",
            losses_collector: "application",
          },
        },
        metadata: { duskvorn_user_id: user.id },
      }, `connect-account-v2-${user.id}`);
      accountId = account.id;
      await prisma.stripeConnectedAccount.create({
        data: { userId: user.id, stripeAccountId: account.id, countryCode: country },
      });
    }

    const appUrl = process.env.APP_URL;
    if (!appUrl || !/^https:\/\//.test(appUrl)) {
      return NextResponse.json({ error: "APP_URL must be configured as a canonical HTTPS origin." }, { status: 503 });
    }
    const link = await stripeV2Request<StripeV2AccountLink>("/core/account_links", {
      account: accountId,
      use_case: {
        type: "account_onboarding",
        account_onboarding: {
          configurations: ["recipient"],
          refresh_url: `${appUrl}/marketplace/seller/payments?onboarding=refresh`,
          return_url: `${appUrl}/marketplace/seller/payments?onboarding=return`,
        },
      },
    });
    return NextResponse.json({ url: link.url, expiresAt: link.expires_at ?? null, status: "ONBOARDING_REQUIRED" });
  } catch (error) {
    console.error("Stripe Connect v2 onboarding failed:", error);
    return NextResponse.json({ error: "Unable to start Stripe seller onboarding." }, { status: 502 });
  }
}
