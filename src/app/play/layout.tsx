import type { Metadata } from "next";
import { buildSocialMetadata } from "@/lib/seo/metadata";

export const metadata: Metadata = {
  title: "DuskVorn PLAY",
  description:
    "DuskVorn PLAY - trivia, memory and logic challenges, 1v1 duels with friends, daily challenges, XP, levels and leaderboards, built into DuskVorn Social.",
  alternates: { canonical: "/play" },

  ...buildSocialMetadata({
    title: "DuskVorn PLAY | Games, Duels & Daily Challenges",
    description: "Play quick games, challenge friends to 1v1 duels, join daily global challenges, and climb the DuskVorn PLAY leaderboard.",
    path: "/play",
  }),
};

export default function PlayLayout({ children }: { children: React.ReactNode }) {
  return <>{children}</>;
}
