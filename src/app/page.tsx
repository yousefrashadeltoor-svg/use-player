"use client";
import React from "react";
import { Providers } from "@/components/Providers";
import { Sidebar, BottomNav } from "@/components/BottomNav";
import { Views } from "@/components/Views";
import { FullAudioPlayer, MiniPlayerBar } from "@/components/AudioPlayer";
import { VideoPlayer } from "@/components/VideoPlayer";
import { AIAssistant } from "@/components/AIAssistant";

function App() {
  return (
    <Providers>
      <div className="min-h-screen flex" style={{ background: "var(--bg-primary)", color: "var(--text-primary)" }}>
        <Sidebar />
        <main className="flex-1 flex flex-col min-w-0">
          <Views />
        </main>

        <BottomNav />
        <MiniPlayerBar />
        <FullAudioPlayer />
        <VideoPlayer />
        <AIAssistant />
      </div>
    </Providers>
  );
}

export default function Page() {
  return <App />;
}
