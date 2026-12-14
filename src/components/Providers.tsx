"use client";
import { useEffect } from "react";
import { usePlayerStore } from "@/lib/store";

export function Providers({ children }: { children: React.ReactNode }) {
  const setTheme = usePlayerStore((s) => s.setTheme);
  const setColorMix = usePlayerStore((s) => s.setColorMix);
  const setVideoPlayerStyle = usePlayerStore((s) => s.setVideoPlayerStyle);

  // Register service worker and restore preferences
  useEffect(() => {
    // Register service worker
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker
        .register("/sw.js", { scope: "/" })
        .then((reg) => console.log("[SW] registered", reg.scope))
        .catch((err) => console.warn("[SW] failed", err));
    }

    // Request persistent storage
    if ("storage" in navigator && navigator.storage.persist) {
      navigator.storage.persist().then((persistent) => {
        console.log("[Storage] persistent:", persistent);
      });
    }

    // Restore theme
    const savedTheme = localStorage.getItem("useplayer-theme") as any;
    if (savedTheme) setTheme(savedTheme);
    else setTheme("default");

    const savedMix = localStorage.getItem("useplayer-colormix");
    if (savedMix) setColorMix(savedMix);

    const savedVideoStyle = localStorage.getItem("useplayer-videostyle");
    if (savedVideoStyle) {
      try {
        setVideoPlayerStyle(JSON.parse(savedVideoStyle));
      } catch {}
    }
  }, [setTheme, setColorMix, setVideoPlayerStyle]);

  return <>{children}</>;
}
