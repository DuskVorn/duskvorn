import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "DuskVorn Market Plus",
  description:
    "DuskVorn's luxury marketplace - verified sellers and buyers connecting over exotic cars, yachts, private aircraft, luxury real estate, watches, and jewelry.",
  alternates: { canonical: "/marketplace" },

  ...buildSocialMetadata({
    title: "DuskVorn Market Plus | Luxury Marketplace",
    description: "Verified sellers and buyers connecting over exotic cars, yachts, private aircraft, luxury real estate, watches, and jewelry.",
    path: "/marketplace",
  }),
};

export default function MarketplaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
