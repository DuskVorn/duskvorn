import type { ReactNode } from "react";
import MusicThemeBoundary from "@/components/music/MusicThemeBoundary";

export default function MusicLayout({ children }: { children: ReactNode }) {
  return <MusicThemeBoundary>{children}</MusicThemeBoundary>;
}
