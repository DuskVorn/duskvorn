import type { Metadata } from "next";
import { buildSocialMetadata, SITE_URL } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "Log In",
  description: "Log in to your DuskVorn account.",
  alternates: { canonical: "/login" },
  robots: { index: true, follow: true },
  ...buildSocialMetadata({
    title: "Log In | DuskVorn",
    description: "Log in to your DuskVorn account.",
    path: "/login",
    image: `${SITE_URL}/og-image.png`,
    imageAlt: "DuskVorn Swiss European social platform",
  }),
};

export default function LoginLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <>{children}</>;
}
