"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import Link from "next/link";
import { useLanguage } from "@/contexts/LanguageContext";

export default function VerifyEmailPage() {
  const { t } = useLanguage();
  const searchParams = useSearchParams();
  const token = searchParams.get("token");
  const [status, setStatus] = useState<"ready" | "loading" | "success" | "error">(
    token ? "ready" : "error"
  );
  const [message, setMessage] = useState(token ? "" : t("verifyEmail.noToken"));

  async function confirmEmail() {
    if (!token || status === "loading" || status === "success") return;
    setStatus("loading");
    try {
      const response = await fetch("/api/auth/verify", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ token }),
      });
      const data = await response.json();
      if (!response.ok || data.error) {
        setStatus("error");
        setMessage(data.error || t("verifyEmail.failedMessage"));
        return;
      }
      setStatus("success");
      setMessage(t("verifyEmail.successMessage"));
    } catch {
      setStatus("error");
      setMessage(t("verifyEmail.failedMessage"));
    }
  }

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50 dark:bg-duskvorn-deepBlack px-4">
      <div className="max-w-md w-full bg-white dark:bg-duskvorn-deepBlack rounded-lg shadow-sm p-8 text-center">
        {status === "ready" && (
          <>
            <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-duskvorn-red" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 7l8 5 8-5M4 7v10h16V7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">Confirm your email</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">Your verification link is ready. Select the button below to activate your DuskVorn account.</p>
            <button type="button" onClick={confirmEmail} className="mt-5 bg-duskvorn-red text-white px-6 py-3 rounded-lg hover:bg-duskvorn-darkRed transition">
              Confirm my email address
            </button>
          </>
        )}
        {status === "loading" && (
          <>
            <div className="w-12 h-12 border-4 border-duskvorn-red border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <p className="text-gray-600 dark:text-gray-400">{t("verifyEmail.verifying")}</p>
          </>
        )}
        {status === "success" && (
          <>
            <div className="w-12 h-12 bg-green-100 dark:bg-green-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-green-600 dark:text-green-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t("verifyEmail.verifiedTitle")}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">{message}</p>
            <Link href="/login" className="mt-4 inline-block bg-duskvorn-red text-white px-6 py-2 rounded-lg hover:bg-duskvorn-darkRed transition">
              {t("verifyEmail.logIn")}
            </Link>
          </>
        )}
        {status === "error" && (
          <>
            <div className="w-12 h-12 bg-red-100 dark:bg-red-900/20 rounded-full flex items-center justify-center mx-auto mb-4">
              <svg className="w-6 h-6 text-red-600 dark:text-red-400" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </div>
            <h1 className="text-2xl font-bold text-gray-900 dark:text-white">{t("verifyEmail.failedTitle")}</h1>
            <p className="text-gray-600 dark:text-gray-400 mt-2">{message}</p>
            <Link href="/login" className="mt-4 inline-block bg-duskvorn-red text-white px-6 py-2 rounded-lg hover:bg-duskvorn-darkRed transition">
              {t("verifyEmail.goToLogin")}
            </Link>
          </>
        )}
      </div>
    </div>
  );
}
