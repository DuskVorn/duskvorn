import { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";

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
      <p className="mx-auto mt-4 max-w-xl text-gray-600 dark:text-gray-300">
        DuskVorn AI is temporarily unavailable. It will return when DuskVorn's own private AI infrastructure is ready.
      </p>
    </main>
  );
}
