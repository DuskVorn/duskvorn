import { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";
import AIUnavailableNotice from "@/components/AI/AIUnavailableNotice";

export const metadata: Metadata = {
  title: "DuskVorn AI",
  description: "DuskVorn's private AI experience will return when its own AI infrastructure is ready.",
  alternates: { canonical: "/ai" },
  ...buildSocialMetadata({
    title: "DuskVorn AI | DuskVorn",
    description: "DuskVorn's private AI experience will return when its own AI infrastructure is ready.",
    path: "/ai",
  }),
};

export default function AIPage() {
  return (
    <main className="mx-auto max-w-3xl px-4 py-16 text-center">
      <h1 className="text-3xl font-bold text-gray-900 dark:text-white">DuskVorn AI</h1>
      <AIUnavailableNotice />
    </main>
  );
}
