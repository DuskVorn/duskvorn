import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Charity Commitment",
  description:
    "35% of the platform fee from completed tips and premium content purchases is committed to charity. Committed and disbursed amounts are reported separately.",
  alternates: { canonical: "/charity" },

  ...buildSocialMetadata({
    title: "Charity Commitment | DuskVorn",
    description: "35% of the platform fee from completed tips and premium content purchases is committed to charity. Committed and disbursed amounts are reported separately.",
    path: "/charity",
  }),
};

export default function CharityLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
