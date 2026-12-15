import { Metadata } from "next";
import AIChat from "@/components/AI/AIChat";
import AIPageSubtitle from "@/components/AI/AIPageSubtitle";
import { buildSocialMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "DuskVorn AI",
  description: "Chat with DuskVorn AI, powered by DeepSeek.",
  alternates: { canonical: "/ai" },

  ...buildSocialMetadata({
    title: "DuskVorn AI | DuskVorn Social",
    description: "Chat with DuskVorn AI, powered by DeepSeek.",
    path: "/ai",
  }),
};

export default function AIPage() {
  return (
    <div className="max-w-4xl mx-auto py-8 px-4">
      <div className="mb-6">
        <h1 className="text-3xl font-bold text-gray-900 dark:text-white">
          🤖 DuskVorn AI
        </h1>
        <AIPageSubtitle />
      </div>
      <div className="h-[600px]">
        <AIChat />
      </div>
    </div>
  );
}
