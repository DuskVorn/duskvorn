"use client";

import { useTheme } from "@/contexts/ThemeContext";

export default function MusicThemeBoundary({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  return (
    <div
      className="music-theme-scope"
      data-music-theme={theme}
    >
      {children}
    </div>
  );
}
