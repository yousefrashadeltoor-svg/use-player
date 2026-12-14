"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Icon,
} from "./Icons";
import { usePlayerStore } from "@/lib/store";
import { formatDuration } from "@/lib/db";
import { createObjectURL, revokeObjectURL } from "@/lib/file-access";
import Equalizer from "./Equalizer";

const COLOR_MIXES: Record<string, [string, string]> = {
  "violet-pink": ["#8b5cf6", "#ec4899"],
  "cyan-blue": ["#06b6d4", "#3b82f6"],
  "orange-red": ["#f97316", "#ef4444"],
  "green-teal": ["#10b981", "#14b8a6"],
  "gold-purple": ["#eab308", "#a855f7"],
  "sunset": ["#f43f5e", "#f59e0b"],
  "ocean": ["#0ea5e9", "#6366f1"],
  "forest": ["#22c55e", "#0f766e"],
};

export function FullAudioPlayer() {
  const {
    currentFile,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    shuffle,
    repeat,
    fullPlayerOpen,
    setFullPlayerOpen,
    togglePlay,
    next,
    prev,
    seek,
    setVolume,
    toggleMute,
    toggleShuffle,
    toggleRepeat,
    setSleepTimer,
    colorMix,
  } = usePlayerStore();

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const audioCtxRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const sourceRef = useRef<MediaElementAudioSourceNode | null>(null);
  const [coverUrl, setCoverUrl] = useState<string | null>(null);
  const [showEq, setShowEq] = useState(false);
  const [sleepMin, setSleepMin] = useState<number | null>(null);
  const [dominantColor, setDominantColor] = useState<string>("#8b5cf6");
  const rafRef = useRef<number>(0);

  // Setup audio element / media session / file URL
  useEffect(() => {
    if (!currentFile || currentFile.type !== "audio") return;
    let url: string | null = null;
    const fileData = (currentFile as any).__file as File | undefined;
    if (fileData) {
      url = createObjectURL(fileData);
      if (audioRef.current) audioRef.current.src = url;
    } else if (currentFile.externalUrl) {
      if (audioRef.current) audioRef.current.src = currentFile.externalUrl;
    }
    // Cover
    if (currentFile.coverUrl) {
      setCoverUrl(currentFile.coverUrl);
      // extract dominant color
      extractDominant(currentFile.coverUrl).then(setDominantColor);
    } else {
      setCoverUrl(null);
      setDominantColor("#8b5cf6");
    }
    return () => {
      if (url) revokeObjectURL(url);
    };
  }, [currentFile?.id, currentFile?.externalUrl]);

  // Sync play/pause
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;
    if (isPlaying) {
      el.play().catch(() => usePlayerStore.getState().pause());
    } else {
      el.pause();
    }
  }, [isPlaying, currentFile?.id]);

  // Volume / mute
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.volume = muted ? 0 : volume;
    }
  }, [volume, muted]);

  // Playback rate
  useEffect(() => {
    if (audioRef.current) {
      audioRef.current.playbackRate = usePlayerStore.getState().playbackRate;
    }
  }, [usePlayerStore.getState().playbackRate]);

  // Time updates
  const onTimeUpdate = useCallback(() => {
    const el = audioRef.current;
    if (!el) return;
    usePlayerStore.setState({ currentTime: el.currentTime, duration: el.duration || 0 });
    // Sleep timer
    const st = usePlayerStore.getState().sleepTimer;
    if (st && Date.now() >= st) {
      el.pause();
      usePlayerStore.setState({ sleepTimer: null, isPlaying: false });
    }
  }, []);

  const onEnded = useCallback(() => {
    const s = usePlayerStore.getState();
    if (s.repeat === "one" && audioRef.current) {
      audioRef.current.currentTime = 0;
      audioRef.current.play();
    } else {
      s.next();
    }
  }, []);

  // Media Session API
  useEffect(() => {
    if (!("mediaSession" in navigator) || !currentFile) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: currentFile.title || currentFile.name,
      artist: currentFile.artist || "غير معروف",
      album: currentFile.album || "USE PLAYER",
      artwork: coverUrl ? [{ src: coverUrl, sizes: "512x512", type: "image/jpeg" }] : undefined,
    });
    navigator.mediaSession.setActionHandler("play", () => usePlayerStore.getState().play());
    navigator.mediaSession.setActionHandler("pause", () => usePlayerStore.getState().pause());
    navigator.mediaSession.setActionHandler("nexttrack", () => usePlayerStore.getState().next());
    navigator.mediaSession.setActionHandler("previoustrack", () => usePlayerStore.getState().prev());
    navigator.mediaSession.setActionHandler("seekto", (e) => {
      if (audioRef.current && e.seekTime !== undefined) {
        audioRef.current.currentTime = e.seekTime;
      }
    });
  }, [currentFile?.id, coverUrl]);

  // Visualizer
  useEffect(() => {
    const canvas = canvasRef.current;
    const audio = audioRef.current;
    if (!canvas || !audio) return;

    const setupCtx = () => {
      if (audioCtxRef.current) return;
      try {
        const AudioCtx = (window.AudioContext || (window as any).webkitAudioContext) as typeof AudioContext;
        const ctx = new AudioCtx();
        const src = ctx.createMediaElementSource(audio);
        const analyser = ctx.createAnalyser();
        analyser.fftSize = 128;
        src.connect(analyser);
        analyser.connect(ctx.destination);
        audioCtxRef.current = ctx;
        sourceRef.current = src;
        analyserRef.current = analyser;
      } catch (e) {
        console.warn("Audio context failed", e);
      }
    };

    const draw = () => {
      if (!canvas) return;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      const analyser = analyserRef.current;
      const dpr = window.devicePixelRatio || 1;
      const w = canvas.clientWidth;
      const h = canvas.clientHeight;
      if (canvas.width !== w * dpr || canvas.height !== h * dpr) {
        canvas.width = w * dpr;
        canvas.height = h * dpr;
        ctx.scale(dpr, dpr);
      }
      ctx.clearRect(0, 0, w, h);
      if (analyser && isPlaying) {
        const bufferLength = analyser.frequencyBinCount;
        const data = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(data);
        const barCount = 48;
        const barWidth = w / barCount - 2;
        for (let i = 0; i < barCount; i++) {
          const v = data[i * 2] / 255;
          const barHeight = v * h * 0.9;
          const [c1, c2] = COLOR_MIXES[colorMix] || COLOR_MIXES["violet-pink"];
          const grad = ctx.createLinearGradient(0, h, 0, h - barHeight);
          grad.addColorStop(0, c1);
          grad.addColorStop(1, c2);
          ctx.fillStyle = grad;
          ctx.fillRect(i * (barWidth + 2), h - barHeight, barWidth, barHeight);
        }
      } else {
        // idle bars
        const barCount = 48;
        const barWidth = w / barCount - 2;
        for (let i = 0; i < barCount; i++) {
          ctx.fillStyle = "rgba(255,255,255,0.1)";
          ctx.fillRect(i * (barWidth + 2), h - 3, barWidth, 3);
        }
      }
      rafRef.current = requestAnimationFrame(draw);
    };

    const start = () => {
      setupCtx();
      if (audioCtxRef.current?.state === "suspended") {
        audioCtxRef.current.resume();
      }
      rafRef.current = requestAnimationFrame(draw);
    };
    start();
    return () => cancelAnimationFrame(rafRef.current);
  }, [currentFile?.id, isPlaying, colorMix]);

  if (!currentFile || currentFile.type !== "audio") return null;

  const progress = duration > 0 ? (currentTime / duration) * 100 : 0;
  const [c1, c2] = COLOR_MIXES[colorMix] || COLOR_MIXES["violet-pink"];
  const title = currentFile.title || currentFile.name.replace(/\.[^.]+$/, "");
  const artist = currentFile.artist || "فنان غير معروف";

  return (
    <AnimatePresence>
      {fullPlayerOpen && (
        <motion.div
          initial={{ y: "100%" }}
          animate={{ y: 0 }}
          exit={{ y: "100%" }}
          transition={{ type: "spring", damping: 28, stiffness: 220 }}
          className="fixed inset-0 z-50 overflow-hidden flex flex-col"
          style={{
            background: `linear-gradient(180deg, ${dominantColor}50 0%, #0a0a0f 60%)`,
          }}
        >
          <audio
            ref={audioRef}
            onTimeUpdate={onTimeUpdate}
            onLoadedMetadata={onTimeUpdate}
            onEnded={onEnded}
            crossOrigin="anonymous"
          />
          {/* Top bar */}
          <div className="flex items-center justify-between p-4 pt-6">
            <button
              onClick={() => setFullPlayerOpen(false)}
              className="btn-press p-2 rounded-full glass-panel"
            >
              <Icon.ChevronRight size={22} />
            </button>
            <div className="text-center">
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                بيشتغل دلوقتي
              </p>
              <p className="text-sm font-semibold">USE PLAYER</p>
            </div>
            <button className="btn-press p-2 rounded-full glass-panel">
              <Icon.MoreVertical size={22} />
            </button>
          </div>

          {/* Vinyl disc + Cover */}
          <div className="flex-1 flex items-center justify-center px-8 py-4 overflow-hidden">
            <div className="relative w-full max-w-sm aspect-square">
              {/* Vinyl disc */}
              <motion.div
                animate={{ rotate: isPlaying ? 360 : 0 }}
                transition={{ duration: 12, repeat: Infinity, ease: "linear" }}
                className="absolute inset-0 rounded-full vinyl-disc"
                style={{
                  transformOrigin: "center",
                }}
              >
                {/* Grooves */}
                <div className="absolute inset-4 rounded-full border border-zinc-800/50" />
                <div className="absolute inset-8 rounded-full border border-zinc-800/40" />
                <div className="absolute inset-12 rounded-full border border-zinc-800/30" />
                {/* Center label with cover */}
                <div className="absolute inset-[30%] rounded-full overflow-hidden bg-zinc-900 border-4 border-zinc-950 flex items-center justify-center">
                  {coverUrl ? (
                    <img
                      src={coverUrl}
                      alt="cover"
                      className="w-full h-full object-cover rounded-full"
                      crossOrigin="anonymous"
                    />
                  ) : (
                    <div
                      className="w-full h-full flex items-center justify-center"
                      style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
                    >
                      <Icon.Music size={40} className="text-white/70" />
                    </div>
                  )}
                  <div className="absolute w-4 h-4 rounded-full bg-black" />
                </div>
              </motion.div>
            </div>
          </div>

          {/* Visualizer */}
          <canvas
            ref={canvasRef}
            className="w-full h-16 px-6"
          />

          {/* Title / Artist */}
          <div className="px-8 pt-4 pb-2 text-center">
            <h2 className="text-2xl font-black truncate">{title}</h2>
            <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
              {artist}
            </p>
            {currentFile.album && (
              <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>
                {currentFile.album}
              </p>
            )}
          </div>

          {/* Progress bar */}
          <div className="px-8 py-3">
            <div
              className="relative h-1 rounded-full cursor-pointer group"
              style={{ background: "rgba(255,255,255,0.15)" }}
              onClick={(e) => {
                const rect = (e.currentTarget as HTMLDivElement).getBoundingClientRect();
                const ratio = (e.clientX - rect.left) / rect.width;
                if (audioRef.current) {
                  audioRef.current.currentTime = ratio * duration;
                }
              }}
            >
              <motion.div
                className="absolute inset-y-0 left-0 rounded-full"
                style={{
                  width: `${progress}%`,
                  background: `linear-gradient(90deg, ${c1}, ${c2})`,
                }}
              />
              <div
                className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-white shadow-lg opacity-0 group-hover:opacity-100 transition-opacity"
                style={{ left: `calc(${progress}% - 6px)` }}
              />
            </div>
            <div
              className="flex justify-between text-xs mt-2"
              style={{ color: "var(--text-muted)" }}
            >
              <span>{formatDuration(currentTime)}</span>
              <span>{formatDuration(duration)}</span>
            </div>
          </div>

          {/* Controls */}
          <div className="px-8 py-2 flex items-center justify-between">
            <button
              onClick={toggleShuffle}
              className="btn-press p-2"
              style={{ color: shuffle ? c1 : "var(--text-secondary)" }}
            >
              <Icon.Shuffle size={20} />
            </button>
            <button onClick={prev} className="btn-press p-2">
              <Icon.SkipBack size={30} />
            </button>
            <button
              onClick={togglePlay}
              className="btn-press w-16 h-16 rounded-full flex items-center justify-center shadow-2xl"
              style={{
                background: `linear-gradient(135deg, ${c1}, ${c2})`,
                boxShadow: `0 8px 30px ${c1}70`,
              }}
            >
              {isPlaying ? <Icon.Pause size={30} /> : <Icon.Play size={30} className="mr-1" />}
            </button>
            <button onClick={next} className="btn-press p-2">
              <Icon.SkipForward size={30} />
            </button>
            <button
              onClick={toggleRepeat}
              className="btn-press p-2"
              style={{ color: repeat !== "off" ? c1 : "var(--text-secondary)" }}
            >
              {repeat === "one" ? <Icon.RepeatOne size={20} /> : <Icon.Repeat size={20} />}
            </button>
          </div>

          {/* Bottom toolbar */}
          <div className="px-8 py-4 flex items-center justify-between">
            <button
              onClick={toggleMute}
              className="btn-press p-2"
              style={{ color: "var(--text-secondary)" }}
            >
              {muted || volume === 0 ? <Icon.VolumeX size={20} /> : <Icon.Volume2 size={20} />}
            </button>
            <input
              type="range"
              min={0}
              max={1}
              step={0.01}
              value={muted ? 0 : volume}
              onChange={(e) => setVolume(parseFloat(e.target.value))}
              className="w-28"
            />
            <button
              onClick={() => setShowEq(!showEq)}
              className="btn-press p-2"
              style={{ color: "var(--text-secondary)" }}
            >
              <Icon.Sliders size={20} />
            </button>
            <button
              onClick={() => {
                const m = sleepMin ? null : 30;
                setSleepMin(m);
                setSleepTimer(m);
              }}
              className="btn-press p-2"
              style={{ color: sleepMin ? c1 : "var(--text-secondary)" }}
            >
              <Icon.Clock size={20} />
            </button>
            <button className="btn-press p-2" style={{ color: "var(--text-secondary)" }}>
              <Icon.Heart size={20} />
            </button>
          </div>

          {/* Equalizer overlay */}
          <AnimatePresence>
            {showEq && (
              <motion.div
                initial={{ y: "100%", opacity: 0 }}
                animate={{ y: 0, opacity: 1 }}
                exit={{ y: "100%", opacity: 0 }}
                className="absolute inset-x-0 bottom-0 glass-panel p-6 rounded-t-3xl"
                style={{ borderTop: "1px solid var(--border-medium)" }}
              >
                <Equalizer onClose={() => setShowEq(false)} />
              </motion.div>
            )}
          </AnimatePresence>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

// Mini player bar (bottom, always visible when audio playing)
export function MiniPlayerBar() {
  const currentFile = usePlayerStore((s) => s.currentFile);
  const isPlaying = usePlayerStore((s) => s.isPlaying);
  const setFullPlayerOpen = usePlayerStore((s) => s.setFullPlayerOpen);
  const togglePlay = usePlayerStore((s) => s.togglePlay);
  const next = usePlayerStore((s) => s.next);
  const colorMix = usePlayerStore((s) => s.colorMix);

  if (!currentFile || currentFile.type !== "audio") return null;
  const [c1, c2] = COLOR_MIXES[colorMix] || COLOR_MIXES["violet-pink"];
  const title = currentFile.title || currentFile.name.replace(/\.[^.]+$/, "");
  const artist = currentFile.artist || "غير معروف";

  return (
    <motion.div
      layout
      initial={{ y: 80, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      exit={{ y: 80, opacity: 0 }}
      className="fixed left-2 right-2 z-30 rounded-2xl glass-panel p-2 flex items-center gap-3 shadow-xl"
      style={{
        bottom: "calc(env(safe-area-inset-bottom, 0px) + 68px)",
        border: "1px solid var(--border-medium)",
      }}
      onClick={() => setFullPlayerOpen(true)}
    >
      <div className="w-11 h-11 rounded-lg overflow-hidden flex-shrink-0">
        {currentFile.coverUrl ? (
          <img src={currentFile.coverUrl} className="w-full h-full object-cover" />
        ) : (
          <div
            className="w-full h-full flex items-center justify-center"
            style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
          >
            <Icon.Music size={20} />
          </div>
        )}
      </div>
      <div className="flex-1 min-w-0">
        <p className="text-sm font-semibold truncate leading-tight">{title}</p>
        <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
          {artist}
        </p>
      </div>
      <button
        onClick={(e) => {
          e.stopPropagation();
          togglePlay();
        }}
        className="btn-press p-2"
      >
        {isPlaying ? <Icon.Pause size={22} /> : <Icon.Play size={22} />}
      </button>
      <button
        onClick={(e) => {
          e.stopPropagation();
          next();
        }}
        className="btn-press p-2"
      >
        <Icon.SkipForward size={22} />
      </button>
    </motion.div>
  );
}

async function extractDominant(url: string): Promise<string> {
  try {
    const img = new Image();
    img.crossOrigin = "anonymous";
    return new Promise((resolve) => {
      img.onload = () => {
        const canvas = document.createElement("canvas");
        const s = 50;
        canvas.width = s;
        canvas.height = s;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve("#8b5cf6");
        ctx.drawImage(img, 0, 0, s, s);
        const data = ctx.getImageData(0, 0, s, s).data;
        let r = 0,
          g = 0,
          b = 0,
          n = 0;
        for (let i = 0; i < data.length; i += 4 * 4) {
          r += data[i];
          g += data[i + 1];
          b += data[i + 2];
          n++;
        }
        r = Math.floor(r / n);
        g = Math.floor(g / n);
        b = Math.floor(b / n);
        resolve(`rgb(${r}, ${g}, ${b})`);
      };
      img.onerror = () => resolve("#8b5cf6");
      img.src = url;
    });
  } catch {
    return "#8b5cf6";
  }
}
