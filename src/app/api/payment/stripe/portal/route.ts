import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { rejectNativePayment } from "@/lib/native-payment-policy.server";
import { prisma } from "@/lib/db";
import { stripeRequest } from "@/lib/stripe-connect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

type PortalSession = { url: string };

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const nativeBlock = rejectNativePayment(req);
  if (nativeBlock) return nativeBlock;

  const limit = await rateLimit(req, { limit: 5, window: 60, type: "stripe-billing-portal" });
  if (!limit.success) return limit.response;

  const customer = await prisma.stripeCustomer.findUnique({
    where: { userId },
    select: { stripeCustomerId: true },
  });
  if (!customer) {
    return NextResponse.json({ error: "No Stripe billing profile exists for this account." }, { status: 404 });
  }

  const appUrl = process.env.APP_URL;
  if (!appUrl) return NextResponse.json({ error: "Billing portal is not configured." }, { status: 503 });

  try {
    const form = new URLSearchParams();
    form.set("customer", customer.stripeCustomerId);
    form.set("return_url", new URL("/settings/billing", appUrl).toString());
    const portal = await stripeRequest<PortalSession>("/billing_portal/sessions", form);
    return NextResponse.json({ portalUrl: portal.url });
  } catch (error) {
    console.error("Stripe billing portal creation failed:", error);
    return NextResponse.json({ error: "Unable to open billing management." }, { status: 502 });
  }
}
