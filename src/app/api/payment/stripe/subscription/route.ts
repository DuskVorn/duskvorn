import { NextRequest, NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { authOptions } from "@/lib/auth";
import { rateLimit } from "@/lib/rate-limit";
import { rejectNativePayment } from "@/lib/native-payment-policy.server";
import { getPlanPrice, type BillingIntervalInput } from "@/lib/subscriptions";
import { getOrCreateStripeCustomer } from "@/lib/stripe-customers";
import { stripeRequest } from "@/lib/stripe-connect";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const PAID_PLANS = ["pro", "business", "enterprise"] as const;
type PaidPlan = (typeof PAID_PLANS)[number];
type CheckoutSession = { id: string; url: string | null };

function appOrigin() {
  const value = process.env.APP_URL;
  if (!value) throw new Error("APP_URL is not configured");
  const url = new URL(value);
  if (process.env.NODE_ENV === "production" && url.protocol !== "https:") {
    throw new Error("APP_URL must use HTTPS in production");
  }
  return url.origin;
}

export async function POST(req: NextRequest) {
  const session = await getServerSession(authOptions);
  const userId = session?.user?.id;
  if (!userId) return NextResponse.json({ error: "Unauthorized" }, { status: 401 });

  const nativeBlock = rejectNativePayment(req);
  if (nativeBlock) return nativeBlock;

  const limit = await rateLimit(req, { limit: 8, window: 60, type: "stripe-subscription-checkout" });
  if (!limit.success) return limit.response;

  const idempotencyKey = req.headers.get("idempotency-key");
  if (!idempotencyKey || idempotencyKey.length < 16 || idempotencyKey.length > 128) {
    return NextResponse.json({ error: "A valid Idempotency-Key header is required." }, { status: 400 });
  }

  let body: { plan?: unknown; billingInterval?: unknown; autoRenewConsent?: unknown };
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body." }, { status: 400 });
  }

  if (typeof body.plan !== "string" || !(PAID_PLANS as readonly string[]).includes(body.plan)) {
    return NextResponse.json({ error: "Invalid plan." }, { status: 400 });
  }
  if (body.autoRenewConsent !== true) {\n    return NextResponse.json({ error: "Explicit consent to recurring automatic billing is required." }, { status: 400 });\n  }\n  const plan = body.plan as PaidPlan;
  const interval: BillingIntervalInput = body.billingInterval === "yearly" ? "yearly" : "monthly";
  const amount = getPlanPrice(plan, interval);
  if (!Number.isFinite(amount) || amount <= 0) {
    return NextResponse.json({ error: "This plan is not available for paid checkout." }, { status: 400 });
  }

  try {
    const customerId = await getOrCreateStripeCustomer(userId);
    const origin = appOrigin();
    const form = new URLSearchParams();
    form.set("mode", "subscription");
    form.set("customer", customerId);
    form.set("client_reference_id", userId);
    form.set("success_url", origin + "/settings/billing?stripe=success&session_id={CHECKOUT_SESSION_ID}");
    form.set("cancel_url", origin + "/pricing?stripe=cancelled");
    form.set("line_items[0][quantity]", "1");
    form.set("line_items[0][price_data][currency]", "usd");
    form.set("line_items[0][price_data][unit_amount]", String(Math.round(amount * 100)));
    form.set("line_items[0][price_data][recurring][interval]", interval === "yearly" ? "year" : "month");
    form.set("line_items[0][price_data][product_data][name]", "DuskVorn " + plan[0].toUpperCase() + plan.slice(1));
    form.set("subscription_data[metadata][purpose]", "subscription");\n    form.set("subscription_data[metadata][auto_renew_consent]", "true");\n    form.set("subscription_data[metadata][consent_terms_version]", "stripe-recurring-v1");\n    form.set("subscription_data[metadata][consent_recorded_at]", new Date().toISOString());
    form.set("subscription_data[metadata][duskvorn_user_id]", userId);
    form.set("subscription_data[metadata][plan]", plan);
    form.set("subscription_data[metadata][billing_interval]", interval);
    form.set("subscription_data[metadata][amount_minor]", String(Math.round(amount * 100)));
    form.set("subscription_data[metadata][currency]", "usd");
    form.set("metadata[purpose]", "subscription");
    form.set("metadata[duskvorn_user_id]", userId);
    form.set("metadata[plan]", plan);
    form.set("metadata[billing_interval]", interval);
    form.set("metadata[amount_minor]", String(Math.round(amount * 100)));
    form.set("metadata[currency]", "usd");
    form.set("metadata[auto_renew]", "true");\n    form.set("metadata[auto_renew_consent]", "true");\n    form.set("metadata[consent_terms_version]", "stripe-recurring-v1");

    const checkout = await stripeRequest<CheckoutSession>(
      "/checkout/sessions",
      form,
      "duskvorn-subscription-" + userId + "-" + idempotencyKey
    );
    if (!checkout.url) return NextResponse.json({ error: "Stripe did not return a Checkout URL." }, { status: 502 });
    return NextResponse.json({ checkoutUrl: checkout.url, sessionId: checkout.id });
  } catch (error) {
    console.error("Stripe subscription checkout failed:", error);
    return NextResponse.json({ error: "Unable to start subscription checkout." }, { status: 502 });
  }
}
