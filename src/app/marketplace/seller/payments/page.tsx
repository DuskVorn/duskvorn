"use client";

import { FormEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { useSession } from "next-auth/react";
import { useLanguage } from "@/contexts/LanguageContext";
import { isNativeApp } from "@/lib/nativeAuth";

const stripeMarketplaceEnabled = process.env.NEXT_PUBLIC_STRIPE_MARKETPLACE_ENABLED === "true";

type ConnectStatus = {
  connected: boolean;
  status?: string;
  account?: {
    countryCode: string;
    onboardingStatus: string;
    transfersCapability: string;
    payoutsEnabled: boolean;
    detailsSubmitted: boolean;
    requirementsDue?: unknown;
  };
};

export default function SellerPaymentsPage() {
  const { t } = useLanguage();
  const { status } = useSession();
  const router = useRouter();
  const [countryCode, setCountryCode] = useState("");
  const [businessType, setBusinessType] = useState<"individual" | "company">("individual");
  const [connect, setConnect] = useState<ConnectStatus | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState("");

  const refresh = async () => {
    setLoading(true);
    try {
      const response = await fetch("/api/marketplace/stripe/connect/status", { cache: "no-store" });
      const data = await response.json();
      if (response.ok) setConnect(data);
      else setError(typeof data.error === "string" ? data.error : t("action.retry"));
    } catch {
      setError(t("action.retry"));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!stripeMarketplaceEnabled) router.replace("/marketplace/my-listings");
    if (status === "unauthenticated") router.push("/login");
    if (status === "authenticated" && !isNativeApp()) void refresh();
    if (status === "authenticated" && isNativeApp()) setLoading(false);
  }, [status, router]);

  const beginOnboarding = async (event: FormEvent) => {
    event.preventDefault();
    setError("");
    setSubmitting(true);
    try {
      const response = await fetch("/api/marketplace/stripe/connect/onboarding", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ countryCode: countryCode.trim().toUpperCase(), businessType }),
      });
      const data = await response.json();
      if (!response.ok || typeof data.url !== "string") {
        setError(typeof data.error === "string" ? data.error : t("action.retry"));
        return;
      }
      window.location.assign(data.url);
    } catch {
      setError(t("action.retry"));
    } finally {
      setSubmitting(false);
    }
  };

  if (!stripeMarketplaceEnabled) return null;

  if (isNativeApp()) {
    return <main className="max-w-2xl mx-auto px-4 py-12"><h1 className="text-2xl font-bold">Seller payments</h1><p className="mt-3 text-gray-600 dark:text-gray-300">Stripe seller onboarding is available on the DuskVorn website. Open this page in a web browser to continue.</p></main>;
  }

  return (
    <main className="max-w-2xl mx-auto px-4 py-10">
      <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Seller payments</h1>
      <p className="mt-2 text-sm text-gray-600 dark:text-gray-300">Connect your seller account to receive eligible Market Plus payouts. Stripe performs identity and business verification.</p>
      {loading ? <p className="mt-6">{t("action.loading")}</p> : (
        <section className="mt-6 rounded-xl border border-gray-200 dark:border-gray-700 p-5 space-y-4">
          <div className="flex justify-between gap-3"><span>Connection status</span><strong>{connect?.account?.onboardingStatus ?? "NOT_STARTED"}</strong></div>
          {connect?.account && (
            <>
              <div className="flex justify-between gap-3"><span>Transfer capability</span><strong>{connect.account.transfersCapability}</strong></div>
              <div className="flex justify-between gap-3"><span>Payouts enabled</span><strong>{connect.account.payoutsEnabled ? "Yes" : "No"}</strong></div>
              <div className="flex justify-between gap-3"><span>Details submitted</span><strong>{connect.account.detailsSubmitted ? "Yes" : "No"}</strong></div>
            </>
          )}
          {connect?.account?.payoutsEnabled ? (
            <p className="text-sm text-green-700 dark:text-green-400">Your Stripe payout account is active.</p>
          ) : (
            <form onSubmit={beginOnboarding} className="space-y-3">
              <label className="block text-sm font-medium">Legal country (two-letter ISO code)
                <input value={countryCode} onChange={(event) => setCountryCode(event.target.value.toUpperCase())} maxLength={2} minLength={2} pattern="[A-Za-z]{2}" required className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent px-3 py-2" placeholder="CH" />
              </label>
              <label className="block text-sm font-medium">Seller legal type
                <select value={businessType} onChange={(event) => setBusinessType(event.target.value as "individual" | "company")} className="mt-1 w-full rounded-lg border border-gray-300 dark:border-gray-600 bg-transparent px-3 py-2">
                  <option value="individual">Individual</option>
                  <option value="company">Company</option>
                </select>
              </label>
              <p className="text-xs text-gray-500">Use the seller's actual legal country and entity type. These details are submitted to Stripe and cannot be changed here after account creation.</p>
              <button disabled={submitting} className="w-full rounded-lg bg-duskvorn-red px-4 py-3 font-semibold text-white disabled:opacity-60">{submitting ? t("action.loading") : "Continue with Stripe verification"}</button>
            </form>
          )}
          <button type="button" onClick={() => void refresh()} className="text-sm text-duskvorn-red underline">{t("action.retry")}</button>
        </section>
      )}
      {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
    </main>
  );
}
