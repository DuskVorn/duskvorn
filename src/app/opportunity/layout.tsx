import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "DuskVorn OPPORTUNITY",
  description:
    "DuskVorn OPPORTUNITY connects creators, developers, students, employees, businesses and organizations with jobs, internships, scholarships, mentorship, freelance projects and more.",
  alternates: { canonical: "/opportunity" },

  ...buildSocialMetadata({
    title: "DuskVorn OPPORTUNITY | Jobs, Internships & Collaboration",
    description: "Find jobs, remote work, internships, scholarships, mentorship, freelance projects, sponsorships and hackathons on DuskVorn.",
    path: "/opportunity",
  }),
};

export default function OpportunityLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
