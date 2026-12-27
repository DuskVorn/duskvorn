export const runtime = "nodejs";
export const dynamic = "force-dynamic";

import { NextResponse } from "next/server";
import { requireActiveUser } from "@/lib/auth-guards";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

type StripeAccount = { id: string; details_submitted?: boolean; payouts_enabled?: boolean; requirements?: { currently_due?: string[] } };
type StripeAccountLink = { url: string; expires_at: number };

export async function POST() {
  const auth = await requireActiveUser();
  if (!auth.ok) return auth.response;
  try {
    const user = await prisma.user.findUnique({
      where: { id: auth.userId },
      select: { id: true, email: true, name: true, countryCode: true, stripeConnectedAccount: true },
    });
    if (!user) return NextResponse.json({ error: "User not found." }, { status: 404 });
    const country = user.countryCode?.toUpperCase();
    if (!country || !/^[A-Z]{2}$/.test(country)) {
      return NextResponse.json({ error: "Set a valid country in your profile before starting seller verification." }, { status: 400 });
    }

    let accountId = user.stripeConnectedAccount?.stripeAccountId;
    if (!accountId) {
      const form = new URLSearchParams();
      form.set("type", "express");
      form.set("country", country);
      form.set("email", user.email);
      form.set("business_type", "individual");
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
