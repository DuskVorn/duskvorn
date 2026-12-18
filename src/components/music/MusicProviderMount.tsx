"use client";
import { MusicPlayerProvider } from "./MusicPlayerProvider";
import MusicMiniPlayer from "./MusicMiniPlayer";
import { useTheme } from "@/contexts/ThemeContext";

export default function MusicProviderMount({ children }: { children: React.ReactNode }) {
  const { theme } = useTheme();

  return (
    <MusicPlayerProvider>
      {children}
      <div className="music-theme-scope music-player-theme-scope" data-music-theme={theme}>
        <MusicMiniPlayer />
      </div>
    </MusicPlayerProvider>
  );
}
