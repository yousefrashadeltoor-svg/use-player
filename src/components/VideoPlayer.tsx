"use client";
import React, { useEffect, useRef, useState, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";
import { usePlayerStore } from "@/lib/store";
import { formatDuration } from "@/lib/db";
import { createObjectURL, revokeObjectURL } from "@/lib/file-access";

interface Props {
  // the media file; if null we use currentFile from store
}

export function VideoPlayer({}: Props) {
  const {
    currentFile,
    isPlaying,
    currentTime,
    duration,
    volume,
    muted,
    brightness,
    videoPlayerStyle,
    togglePlay,
    pause,
    play,
    seek,
    setVolume,
    toggleMute,
    next,
    prev,
    setBrightness,
    showMiniPlayer,
    setShowMiniPlayer,
    miniPiP,
    setMiniPiP,
    miniPlayerPos,
    setMiniPlayerPos,
  } = usePlayerStore();

  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const controlsTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const [showControls, setShowControls] = useState(true);
  const [showUpNext, setShowUpNext] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isScrubbing, setIsScrubbing] = useState(false);
  const [scrubPreview, setScrubPreview] = useState<number | null>(null);

  // Gesture state
  const gestureRef = useRef<{
    active: boolean;
    startX: number;
    startY: number;
    startTime: number;
    startVolume: number;
    startBrightness: number;
    side: "left" | "right" | null;
    mode: "seek" | "volume" | "brightness" | null;
    lastTap: number;
    tapCount: number;
  }>({
    active: false,
    startX: 0,
    startY: 0,
    startTime: 0,
    startVolume: 0.8,
    startBrightness: 1,
    side: null,
    mode: null,
    lastTap: 0,
    tapCount: 0,
  });

  const [gestureIndicator, setGestureIndicator] = useState<{
    kind: "volume" | "brightness" | "seek" | "doubleTap";
    value: number;
    side?: "left" | "right";
    seconds?: number;
  } | null>(null);

  const [videoUrl, setVideoUrl] = useState<string | null>(null);

  // Load the file
  useEffect(() => {
    if (!currentFile || currentFile.type !== "video") return;
    let url: string | null = null;
    const file = (currentFile as any).__file as File | undefined;
    if (file) {
      url = createObjectURL(file);
      setVideoUrl(url);
    } else if (currentFile.externalUrl) {
      setVideoUrl(currentFile.externalUrl);
    }
    return () => {
      if (url) revokeObjectURL(url);
    };
  }, [currentFile?.id, currentFile?.externalUrl]);

  // Sync video with store
  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    if (isPlaying) v.play().catch(() => pause());
    else v.pause();
  }, [isPlaying, videoUrl]);

  useEffect(() => {
    const v = videoRef.current;
    if (!v) return;
    v.volume = muted ? 0 : volume;
  }, [volume, muted]);

  useEffect(() => {
    if (videoRef.current) {
      videoRef.current.style.filter = `brightness(${brightness})`;
    }
  }, [brightness]);

  // Time/duration sync
  const onTimeUpdate = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    if (!isScrubbing) {
      usePlayerStore.setState({ currentTime: v.currentTime });
    }
  }, [isScrubbing]);

  const onLoadedMetadata = useCallback(() => {
    const v = videoRef.current;
    if (!v) return;
    usePlayerStore.setState({ duration: v.duration || 0 });
  }, []);

  const onEnded = useCallback(() => {
    next();
  }, [next]);

  // Fullscreen
  const toggleFullscreen = useCallback(() => {
    const el = containerRef.current;
    if (!el) return;
    if (!document.fullscreenElement) {
      el.requestFullscreen?.().then(() => setIsFullscreen(true)).catch(() => {});
    } else {
      document.exitFullscreen?.().then(() => setIsFullscreen(false)).catch(() => {});
    }
  }, []);

  useEffect(() => {
    const handler = () => setIsFullscreen(!!document.fullscreenElement);
    document.addEventListener("fullscreenchange", handler);
    return () => document.removeEventListener("fullscreenchange", handler);
  }, []);

  // Auto-hide controls
  const resetControlsTimeout = useCallback(() => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (isPlaying && !isScrubbing) {
      controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
    }
  }, [isPlaying, isScrubbing]);

  useEffect(() => {
    resetControlsTimeout();
  }, [resetControlsTimeout, isPlaying]);

  // Double-tap detection
  const handleDoubleTap = useCallback(
    (side: "left" | "right") => {
      const now = Date.now();
      const g = gestureRef.current;
      if (now - g.lastTap < 300 && g.side === side) {
        g.tapCount++;
      } else {
        g.tapCount = 1;
        g.side = side;
      }
      g.lastTap = now;
      const delta = 10 * g.tapCount;
      if (videoRef.current) {
        videoRef.current.currentTime = Math.max(
          0,
          Math.min(
            videoRef.current.duration,
            videoRef.current.currentTime + (side === "right" ? delta : -delta)
          )
        );
      }
      setGestureIndicator({
        kind: "doubleTap",
        value: g.tapCount,
        side,
        seconds: delta,
      });
      setTimeout(() => setGestureIndicator(null), 800);
    },
    []
  );

  // Gesture handlers
  const onTouchStart = useCallback((e: React.TouchEvent) => {
    const touch = e.touches[0];
    const el = containerRef.current;
    if (!el) return;
    const rect = el.getBoundingClientRect();
    const relX = touch.clientX - rect.left;
    const side: "left" | "right" = relX < rect.width / 2 ? "left" : "right";

    const now = Date.now();
    // double-tap detection (handled on touchend)
    gestureRef.current = {
      active: true,
      startX: touch.clientX,
      startY: touch.clientY,
      startTime: videoRef.current?.currentTime || 0,
      startVolume: usePlayerStore.getState().volume,
      startBrightness: usePlayerStore.getState().brightness,
      side,
      mode: null,
      lastTap: gestureRef.current.lastTap,
      tapCount: gestureRef.current.tapCount,
    };
    resetControlsTimeout();
  }, [resetControlsTimeout]);

  const onTouchMove = useCallback((e: React.TouchEvent) => {
    const g = gestureRef.current;
    if (!g.active || !videoRef.current) return;
    const touch = e.touches[0];
    const dx = touch.clientX - g.startX;
    const dy = touch.clientY - g.startY;
    const absX = Math.abs(dx);
    const absY = Math.abs(dy);

    if (!g.mode) {
      if (absX < 10 && absY < 10) return;
      if (absX > absY) g.mode = "seek";
      else g.mode = g.side === "right" ? "volume" : "brightness";
      setIsScrubbing(g.mode === "seek");
    }

    if (g.mode === "seek") {
      const sensitivity = videoRef.current.duration / 300;
      const newTime = Math.max(
        0,
        Math.min(videoRef.current.duration, g.startTime + dx * sensitivity)
      );
      setScrubPreview(newTime);
      setGestureIndicator({ kind: "seek", value: newTime });
    } else if (g.mode === "volume") {
      const delta = -dy / 200;
      const newVol = Math.max(0, Math.min(1, g.startVolume + delta));
      setVolume(newVol);
      setGestureIndicator({ kind: "volume", value: newVol });
    } else if (g.mode === "brightness") {
      const delta = -dy / 200;
      const newBr = Math.max(0.2, Math.min(1.5, g.startBrightness + delta));
      setBrightness(newBr);
      setGestureIndicator({ kind: "brightness", value: newBr, side: "left" });
    }
  }, [setVolume, setBrightness]);

  const onTouchEnd = useCallback(
    (e: React.TouchEvent) => {
      const g = gestureRef.current;
      const v = videoRef.current;
      if (!v) return;

      // If it was a tap (no movement), check for double-tap
      if (g.active && !g.mode) {
        const touch = e.changedTouches[0];
        const el = containerRef.current;
        if (el) {
          const rect = el.getBoundingClientRect();
          const relX = touch.clientX - rect.left;
          const side = relX < rect.width / 2 ? "left" : "right";
          handleDoubleTap(side);
        }
      }

      // Finalize seek
      if (g.mode === "seek" && scrubPreview !== null) {
        v.currentTime = scrubPreview;
        seek(scrubPreview);
        setScrubPreview(null);
      }

      setIsScrubbing(false);
      setGestureIndicator(null);
      gestureRef.current.active = false;
      gestureRef.current.mode = null;
      resetControlsTimeout();
    },
    [handleDoubleTap, scrubPreview, seek, resetControlsTimeout]
  );

  // Mouse support for desktop seek
  const onProgressMouseDown = useCallback((e: React.MouseEvent) => {
    e.preventDefault();
    const bar = e.currentTarget as HTMLDivElement;
    const move = (ev: MouseEvent) => {
      if (!videoRef.current) return;
      const r = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      setScrubPreview(ratio * (videoRef.current.duration || 0));
      setIsScrubbing(true);
    };
    const up = (ev: MouseEvent) => {
      if (!videoRef.current) return;
      const r = bar.getBoundingClientRect();
      const ratio = Math.max(0, Math.min(1, (ev.clientX - r.left) / r.width));
      const t = ratio * (videoRef.current.duration || 0);
      videoRef.current.currentTime = t;
      seek(t);
      setIsScrubbing(false);
      setScrubPreview(null);
      window.removeEventListener("mousemove", move);
      window.removeEventListener("mouseup", up);
    };
    move(e.nativeEvent);
    window.addEventListener("mousemove", move);
    window.addEventListener("mouseup", up);
  }, [seek]);

  // Draggable mini player (PIP-like)
  const pipDragRef = useRef<{ startX: number; startY: number; posX: number; posY: number } | null>(null);
  const onPipDragStart = useCallback((e: React.MouseEvent | React.TouchEvent) => {
    if (miniPiP) return;
    e.stopPropagation();
    const t = "touches" in e ? e.touches[0] : (e as React.MouseEvent);
    pipDragRef.current = {
      startX: t.clientX,
      startY: t.clientY,
      posX: miniPlayerPos.x,
      posY: miniPlayerPos.y,
    };
    const move = (ev: MouseEvent | TouchEvent) => {
      if (!pipDragRef.current) return;
      const tt = "touches" in ev ? ev.touches[0] : (ev as MouseEvent);
      const dx = tt.clientX - pipDragRef.current.startX;
      const dy = tt.clientY - pipDragRef.current.startY;
      setMiniPlayerPos({
        x: Math.max(8, Math.min(window.innerWidth - 280, pipDragRef.current.posX + dx)),
        y: Math.max(8, Math.min(window.innerHeight - 200, pipDragRef.current.posY + dy)),
      });
    };
    const up = () => {
      pipDragRef.current = null;
      window.removeEventListener("mousemove", move as any);
      window.removeEventListener("mouseup", up);
      window.removeEventListener("touchmove", move as any);
      window.removeEventListener("touchend", up);
    };
    window.addEventListener("mousemove", move as any);
    window.addEventListener("mouseup", up);
    window.addEventListener("touchmove", move as any, { passive: false });
    window.addEventListener("touchend", up);
  }, [miniPlayerPos, setMiniPlayerPos, miniPiP]);

  if (!currentFile || currentFile.type !== "video" || !videoUrl) return null;

  const title = currentFile.title || currentFile.name.replace(/\.[^.]+$/, "");
  const progress = duration > 0 ? ((scrubPreview ?? currentTime) / duration) * 100 : 0;
  const styleClass = `vp-style-${videoPlayerStyle.variant}`;

  return (
    <>
      {/* Draggable mini player */}
      <AnimatePresence>
        {showMiniPlayer && !isFullscreen && (
          <motion.div
            initial={{ scale: 0.9, opacity: 0 }}
            animate={{ scale: 1, opacity: 1 }}
            exit={{ scale: 0.9, opacity: 0 }}
            drag={false}
            dragMomentum={false}
            className="fixed z-40 w-64 rounded-xl overflow-hidden glass-panel shadow-2xl"
            style={{
              left: miniPlayerPos.x,
              top: miniPlayerPos.y,
              border: "1px solid var(--border-medium)",
            }}
          >
            <div
              className="h-36 bg-black relative cursor-move"
              onMouseDown={onPipDragStart}
              onTouchStart={onPipDragStart}
              onClick={() => {
                setMiniPiP(false);
                setShowMiniPlayer(false);
                if (containerRef.current?.requestFullscreen) {
                  containerRef.current.requestFullscreen();
                }
              }}
            >
              <video
                src={videoUrl}
                className="w-full h-full object-contain"
                autoPlay={isPlaying}
                muted
                playsInline
              />
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  togglePlay();
                }}
                className="absolute inset-0 flex items-center justify-center opacity-0 hover:opacity-100 bg-black/40 transition-opacity"
              >
                {isPlaying ? <Icon.Pause size={30} /> : <Icon.Play size={30} />}
              </button>
            </div>
            <div className="px-2 py-1.5 flex items-center gap-2">
              <div className="flex-1 min-w-0">
                <p className="text-xs font-semibold truncate">{title}</p>
              </div>
              <button
                onClick={(e) => {
                  e.stopPropagation();
                  setShowMiniPlayer(false);
                }}
                className="p-1"
              >
                <Icon.X size={14} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Full player */}
      <div
        ref={containerRef}
        className={`fixed inset-0 z-30 bg-black flex items-center justify-center ${styleClass}`}
        onMouseMove={resetControlsTimeout}
        onTouchStart={onTouchStart}
        onTouchMove={onTouchMove}
        onTouchEnd={onTouchEnd}
      >
        <video
          ref={videoRef}
          src={videoUrl}
          className="w-full h-full object-contain"
          playsInline
          onTimeUpdate={onTimeUpdate}
          onLoadedMetadata={onLoadedMetadata}
          onEnded={onEnded}
          onClick={() => {
            togglePlay();
            resetControlsTimeout();
          }}
          crossOrigin="anonymous"
        />

        {/* Up Next panel (swipe up in middle) */}
        <AnimatePresence>
          {showUpNext && (
            <motion.div
              initial={{ y: "100%" }}
              animate={{ y: 0 }}
              exit={{ y: "100%" }}
              className="absolute bottom-0 inset-x-0 glass-panel p-4 rounded-t-3xl z-20"
            >
              <div className="flex items-center justify-between mb-3">
                <h3 className="font-bold">تالي</h3>
                <button onClick={() => setShowUpNext(false)} className="p-1">
                  <Icon.X size={18} />
                </button>
              </div>
              <p className="text-sm" style={{ color: "var(--text-secondary)" }}>
                اسحب لأسفل للإخفاء. (سيتم تحسين هذا القسم بعرض قائمة الفيديوهات التالية في المكتبة)
              </p>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Gesture Indicator */}
        <AnimatePresence>
          {gestureIndicator && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0 }}
              className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-panel px-6 py-4 rounded-2xl z-30 pointer-events-none"
            >
              {gestureIndicator.kind === "volume" && (
                <div className="flex flex-col items-center gap-2">
                  <Icon.Volume2 size={28} />
                  <div className="w-24 h-1 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-white"
                      style={{ width: `${gestureIndicator.value * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-bold">
                    {Math.round(gestureIndicator.value * 100)}%
                  </span>
                </div>
              )}
              {gestureIndicator.kind === "brightness" && (
                <div className="flex flex-col items-center gap-2">
                  <Icon.Sun size={28} />
                  <div className="w-24 h-1 rounded-full bg-white/20 overflow-hidden">
                    <div
                      className="h-full bg-white"
                      style={{ width: `${(gestureIndicator.value / 1.5) * 100}%` }}
                    />
                  </div>
                  <span className="text-sm font-bold">
                    {Math.round(gestureIndicator.value * 100)}%
                  </span>
                </div>
              )}
              {gestureIndicator.kind === "seek" && (
                <div className="flex flex-col items-center gap-2">
                  <span className="text-2xl font-black tabular-nums">
                    {formatDuration(gestureIndicator.value)}
                  </span>
                </div>
              )}
              {gestureIndicator.kind === "doubleTap" && (
                <div className="flex flex-col items-center gap-1">
                  {gestureIndicator.side === "right" ? (
                    <Icon.FastForward size={32} />
                  ) : (
                    <Icon.Rewind size={32} />
                  )}
                  <span className="text-lg font-bold">
                    {gestureIndicator.side === "right" ? "+" : "-"}
                    {gestureIndicator.seconds} ث
                  </span>
                  {gestureIndicator.value > 1 && (
                    <span className="text-xs opacity-70">×{gestureIndicator.value}</span>
                  )}
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Top bar */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ y: -20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: -20, opacity: 0 }}
              className="absolute top-0 inset-x-0 p-4 flex items-center justify-between z-20 bg-gradient-to-b from-black/80 to-transparent"
            >
              <button
                onClick={() => {
                  if (document.fullscreenElement) document.exitFullscreen();
                  setShowMiniPlayer(true);
                }}
                className="p-2 rounded-full bg-black/40 btn-press"
              >
                <Icon.ChevronLeft size={22} />
              </button>
              <div className="flex-1 min-w-0 mx-3">
                <p className="text-sm font-semibold truncate text-white">{title}</p>
              </div>
              <div className="flex gap-2">
                <button
                  onClick={() => setShowUpNext(!showUpNext)}
                  className="p-2 rounded-full bg-black/40 btn-press"
                >
                  <Icon.List size={20} />
                </button>
                <button
                  onClick={() => setMiniPiP(!miniPiP)}
                  className="p-2 rounded-full bg-black/40 btn-press"
                >
                  <Icon.PictureInPicture size={20} />
                </button>
                <button
                  onClick={toggleFullscreen}
                  className="p-2 rounded-full bg-black/40 btn-press"
                >
                  {isFullscreen ? <Icon.ExitFullscreen size={20} /> : <Icon.Fullscreen size={20} />}
                </button>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Bottom controls */}
        <AnimatePresence>
          {showControls && (
            <motion.div
              initial={{ y: 20, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 20, opacity: 0 }}
              className="absolute bottom-0 inset-x-0 p-4 z-20 bg-gradient-to-t from-black/90 to-transparent"
            >
              {/* Progress bar */}
              <div
                className="relative h-1 rounded-full cursor-pointer mb-2 group"
                style={{ background: "rgba(255,255,255,0.25)" }}
                onMouseDown={onProgressMouseDown}
              >
                <div
                  className="absolute inset-y-0 left-0 rounded-full bg-red-500"
                  style={{ width: `${progress}%` }}
                />
                <div
                  className="absolute top-1/2 -translate-y-1/2 w-3 h-3 rounded-full bg-red-500 shadow-md group-hover:scale-125 transition-transform"
                  style={{ left: `calc(${progress}% - 6px)` }}
                />
                {scrubPreview !== null && (
                  <div
                    className="absolute -top-8 px-2 py-0.5 rounded bg-black/80 text-xs tabular-nums"
                    style={{ left: `calc(${progress}% - 22px)` }}
                  >
                    {formatDuration(scrubPreview)}
                  </div>
                )}
              </div>
              <div className="flex items-center justify-between text-xs text-white/80 mb-2">
                <span>{formatDuration(scrubPreview ?? currentTime)}</span>
                <span>{formatDuration(duration)}</span>
              </div>
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <button onClick={prev} className="p-2 btn-press">
                    <Icon.SkipBack size={24} />
                  </button>
                  <button
                    onClick={togglePlay}
                    className="p-3 btn-press"
                  >
                    {isPlaying ? <Icon.Pause size={34} /> : <Icon.Play size={34} className="mr-0.5" />}
                  </button>
                  <button onClick={next} className="p-2 btn-press">
                    <Icon.SkipForward size={24} />
                  </button>
                </div>
                <div className="flex items-center gap-3">
                  <button onClick={toggleMute} className="p-2 btn-press">
                    {muted || volume === 0 ? <Icon.VolumeX size={20} /> : <Icon.Volume2 size={20} />}
                  </button>
                  <input
                    type="range"
                    min={0}
                    max={1}
                    step={0.01}
                    value={muted ? 0 : volume}
                    onChange={(e) => setVolume(parseFloat(e.target.value))}
                    className="w-20"
                  />
                </div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </>
  );
}
