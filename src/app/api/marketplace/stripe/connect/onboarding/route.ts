export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextRequest, NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeAccount = { id: string; details_submitted?: boolean; payouts_enabled?: boolean; requirements?: { currently_due?: string[] } };
type StripeAccountLink = { url: string; expires_at: number };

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
    const businessType = body?.businessType === "company" ? "company" : body?.businessType === "individual" ? "individual" : "";
    if (!country || !/^[A-Z]{2}$/.test(country) || !businessType) {
      return NextResponse.json({ error: "Provide the seller's legal country and businessType (individual or company)." }, { status: 400 });
    }
    if (user.stripeConnectedAccount && user.stripeConnectedAccount.countryCode !== country) {
      return NextResponse.json({ error: "The legal country of an existing Stripe connected account cannot be changed here. Contact support." }, { status: 409 });
    }

    let accountId = user.stripeConnectedAccount?.stripeAccountId;
    if (!accountId) {
      const form = new URLSearchParams();
      form.set("type", "express");
      form.set("country", country);
      form.set("email", user.email);
      form.set("business_type", businessType);
      form.set("capabilities[transfers][requested]", "true");
      form.set("metadata[duskvorn_user_id]", user.id);
      const account = await stripeRequest<StripeAccount>("/accounts", form, `connect-account-${user.id}`);
      accountId = account.id;
      await prisma.stripeConnectedAccount.create({
        data: { userId: user.id, stripeAccountId: account.id, countryCode: country },
      });
    }

    const linkForm = new URLSearchParams();
    linkForm.set("account", accountId);
    linkForm.set("refresh_url", `${process.env.APP_URL}/marketplace/seller/payments?onboarding=refresh`);
    linkForm.set("return_url", `${process.env.APP_URL}/marketplace/seller/payments?onboarding=return`);
    linkForm.set("type", "account_onboarding");
    const link = await stripeRequest<StripeAccountLink>("/account_links", linkForm);
    return NextResponse.json({ url: link.url, expiresAt: link.expires_at, status: "ONBOARDING_REQUIRED" });
  } catch (error) {
    console.error("Stripe Connect onboarding failed:", error);
    return NextResponse.json({ error: "Unable to start Stripe seller onboarding." }, { status: 502 });
  }
}
