"use client";
import { create } from "zustand";
import type { MediaFile, Playlist } from "./db";

export type RepeatMode = "off" | "one" | "all";
export type PlayerTheme = "default" | "cyberpunk" | "minimalist" | "retro" | "neu" | "glass" | "oneui";
export type ColorMix = string;
export type ViewName =
  | "home"
  | "music"
  | "videos"
  | "photos"
  | "documents"
  | "artists"
  | "albums"
  | "folders"
  | "playlists"
  | "links"
  | "assistant"
  | "storage"
  | "settings";

export interface EqualizerBand {
  freq: number;
  gain: number;
}

export interface VideoPlayerStyle {
  id: string;
  name: string;
  variant: "classic" | "modern" | "cinema" | "minimal" | "neon" | "retro";
}

interface PlayerState {
  // Playback
  currentFile: MediaFile | null;
  queue: MediaFile[];
  queueIndex: number;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  muted: boolean;
  shuffle: boolean;
  repeat: RepeatMode;
  sleepTimer: number | null; // timestamp when to stop
  playbackRate: number;
  // UI state
  fullPlayerOpen: boolean;
  videoFullscreen: boolean;
  showMiniPlayer: boolean;
  miniPlayerPos: { x: number; y: number };
  miniPiP: boolean;
  // Equalizer
  eqEnabled: boolean;
  eqBands: EqualizerBand[];
  eqPreset: string;
  // Filters
  currentFilter: string;
  filterIntensity: number;
  brightness: number;
  // Navigation
  currentView: ViewName;
  sidebarOpen: boolean;
  searchQuery: string;
  // Selected for operations
  selectedFiles: number[];
  // Theme
  theme: PlayerTheme;
  colorMix: ColorMix;
  videoPlayerStyle: VideoPlayerStyle;
  // AI
  assistantOpen: boolean;
  assistantExpanded: boolean;
  orbPos: { x: number; y: number };
  thinkingMode: boolean;
  // External
  externalUrl: string;
  externalModalOpen: boolean;
  // Import progress
  importing: boolean;
  importProgress: number;
  importCurrent: string;
  importTotal: number;
  // Actions
  setCurrentFile: (file: MediaFile | null) => void;
  setQueue: (queue: MediaFile[], index?: number) => void;
  playFile: (file: MediaFile, queue?: MediaFile[]) => void;
  togglePlay: () => void;
  pause: () => void;
  play: () => void;
  next: () => void;
  prev: () => void;
  seek: (time: number) => void;
  setVolume: (vol: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  toggleRepeat: () => void;
  setSleepTimer: (minutes: number | null) => void;
  setPlaybackRate: (rate: number) => void;
  setFullPlayerOpen: (v: boolean) => void;
  setVideoFullscreen: (v: boolean) => void;
  setShowMiniPlayer: (v: boolean) => void;
  setMiniPlayerPos: (pos: { x: number; y: number }) => void;
  setMiniPiP: (v: boolean) => void;
  setEqEnabled: (v: boolean) => void;
  setEqBand: (freq: number, gain: number) => void;
  setEqPreset: (preset: string) => void;
  setCurrentFilter: (f: string) => void;
  setFilterIntensity: (v: number) => void;
  setBrightness: (v: number) => void;
  setCurrentView: (view: ViewName) => void;
  setSidebarOpen: (v: boolean) => void;
  setSearchQuery: (q: string) => void;
  toggleSelected: (id: number) => void;
  clearSelected: () => void;
  setTheme: (t: PlayerTheme) => void;
  setColorMix: (c: ColorMix) => void;
  setVideoPlayerStyle: (s: VideoPlayerStyle) => void;
  setAssistantOpen: (v: boolean) => void;
  setAssistantExpanded: (v: boolean) => void;
  setOrbPos: (pos: { x: number; y: number }) => void;
  setThinkingMode: (v: boolean) => void;
  setExternalUrl: (url: string) => void;
  setExternalModalOpen: (v: boolean) => void;
  setImporting: (v: boolean) => void;
  setImportProgress: (p: number, current?: string, total?: number) => void;
}

const defaultEqBands: EqualizerBand[] = [
  { freq: 32, gain: 0 },
  { freq: 64, gain: 0 },
  { freq: 125, gain: 0 },
  { freq: 250, gain: 0 },
  { freq: 500, gain: 0 },
  { freq: 1000, gain: 0 },
  { freq: 2000, gain: 0 },
  { freq: 4000, gain: 0 },
  { freq: 8000, gain: 0 },
  { freq: 16000, gain: 0 },
];

export const usePlayerStore = create<PlayerState>((set, get) => ({
  currentFile: null,
  queue: [],
  queueIndex: 0,
  isPlaying: false,
  currentTime: 0,
  duration: 0,
  volume: 0.8,
  muted: false,
  shuffle: false,
  repeat: "off",
  sleepTimer: null,
  playbackRate: 1,
  fullPlayerOpen: false,
  videoFullscreen: false,
  showMiniPlayer: false,
  miniPlayerPos: { x: 20, y: 20 },
  miniPiP: false,
  eqEnabled: false,
  eqBands: defaultEqBands,
  eqPreset: "flat",
  currentFilter: "none",
  filterIntensity: 1,
  brightness: 1,
  currentView: "home",
  sidebarOpen: false,
  searchQuery: "",
  selectedFiles: [],
  theme: "default",
  colorMix: "violet-pink",
  videoPlayerStyle: { id: "modern", name: "Modern", variant: "modern" },
  assistantOpen: false,
  assistantExpanded: false,
  orbPos: { x: 20, y: 100 },
  thinkingMode: false,
  externalUrl: "",
  externalModalOpen: false,
  importing: false,
  importProgress: 0,
  importCurrent: "",
  importTotal: 0,

  setCurrentFile: (file) => set({ currentFile: file }),
  setQueue: (queue, index = 0) => set({ queue, queueIndex: index }),
  playFile: (file, queue) => {
    const newQueue = queue && queue.length > 0 ? queue : [file];
    const idx = newQueue.findIndex((f) => f.id === file.id) || 0;
    set({
      currentFile: file,
      queue: newQueue,
      queueIndex: idx,
      isPlaying: true,
      currentTime: 0,
      showMiniPlayer: file.type === "video" ? true : false,
      fullPlayerOpen: file.type === "audio" ? true : false,
    });
  },
  togglePlay: () => set({ isPlaying: !get().isPlaying }),
  pause: () => set({ isPlaying: false }),
  play: () => set({ isPlaying: true }),
  next: () => {
    const { queue, queueIndex, shuffle, repeat } = get();
    if (queue.length === 0) return;
    let nextIdx;
    if (shuffle) {
      nextIdx = Math.floor(Math.random() * queue.length);
    } else if (repeat === "one") {
      nextIdx = queueIndex;
    } else {
      nextIdx = queueIndex + 1;
      if (nextIdx >= queue.length) {
        if (repeat === "all") nextIdx = 0;
        else {
          set({ isPlaying: false });
          return;
        }
      }
    }
    set({
      currentFile: queue[nextIdx],
      queueIndex: nextIdx,
      currentTime: 0,
      isPlaying: true,
    });
  },
  prev: () => {
    const { queue, queueIndex, shuffle, currentTime } = get();
    if (queue.length === 0) return;
    if (currentTime > 3) {
      set({ currentTime: 0 });
      return;
    }
    let prevIdx;
    if (shuffle) {
      prevIdx = Math.floor(Math.random() * queue.length);
    } else {
      prevIdx = queueIndex - 1;
      if (prevIdx < 0) prevIdx = queue.length - 1;
    }
    set({
      currentFile: queue[prevIdx],
      queueIndex: prevIdx,
      currentTime: 0,
      isPlaying: true,
    });
  },
  seek: (time) => set({ currentTime: time }),
  setVolume: (vol) => set({ volume: Math.max(0, Math.min(1, vol)), muted: vol === 0 }),
  toggleMute: () => set({ muted: !get().muted }),
  toggleShuffle: () => set({ shuffle: !get().shuffle }),
  toggleRepeat: () => {
    const modes: RepeatMode[] = ["off", "all", "one"];
    const cur = modes.indexOf(get().repeat);
    set({ repeat: modes[(cur + 1) % 3] });
  },
  setSleepTimer: (minutes) =>
    set({ sleepTimer: minutes ? Date.now() + minutes * 60 * 1000 : null }),
  setPlaybackRate: (rate) => set({ playbackRate: rate }),
  setFullPlayerOpen: (v) => set({ fullPlayerOpen: v }),
  setVideoFullscreen: (v) => set({ videoFullscreen: v }),
  setShowMiniPlayer: (v) => set({ showMiniPlayer: v }),
  setMiniPlayerPos: (pos) => set({ miniPlayerPos: pos }),
  setMiniPiP: (v) => set({ miniPiP: v }),
  setEqEnabled: (v) => set({ eqEnabled: v }),
  setEqBand: (freq, gain) =>
    set({
      eqBands: get().eqBands.map((b) => (b.freq === freq ? { ...b, gain } : b)),
    }),
  setEqPreset: (preset) => {
    const presets: Record<string, number[]> = {
      flat: [0, 0, 0, 0, 0, 0, 0, 0, 0, 0],
      bass: [7, 6, 5, 3, 1, 0, 0, 0, 0, 0],
      treble: [0, 0, 0, 0, 0, 1, 3, 5, 6, 7],
      vocal: [-2, -1, 0, 2, 4, 4, 3, 2, 0, -1],
      rock: [5, 4, 3, 1, -1, 0, 2, 4, 5, 5],
      pop: [-1, 1, 3, 4, 4, 2, 0, -1, -1, -1],
      classical: [4, 3, 2, 0, -1, -1, 0, 2, 3, 4],
      electronic: [5, 4, 2, 0, -2, 1, 2, 4, 5, 6],
      jazz: [3, 2, 1, 2, -1, -1, 0, 1, 2, 3],
    };
    const gains = presets[preset] || presets.flat;
    set({
      eqPreset: preset,
      eqBands: get().eqBands.map((b, i) => ({ ...b, gain: gains[i] || 0 })),
    });
  },
  setCurrentFilter: (f) => set({ currentFilter: f }),
  setFilterIntensity: (v) => set({ filterIntensity: v }),
  setBrightness: (v) => set({ brightness: v }),
  setCurrentView: (view) => {
    set({ currentView: view, sidebarOpen: false, fullPlayerOpen: false });
  },
  setSidebarOpen: (v) => set({ sidebarOpen: v }),
  setSearchQuery: (q) => set({ searchQuery: q }),
  toggleSelected: (id) => {
    const cur = get().selectedFiles;
    if (cur.includes(id)) {
      set({ selectedFiles: cur.filter((x) => x !== id) });
    } else {
      set({ selectedFiles: [...cur, id] });
    }
  },
  clearSelected: () => set({ selectedFiles: [] }),
  setTheme: (t) => {
    set({ theme: t });
    document.documentElement.className = `theme-${t}`;
    if (typeof window !== "undefined") {
      localStorage.setItem("useplayer-theme", t);
    }
  },
  setColorMix: (c) => {
    set({ colorMix: c });
    if (typeof window !== "undefined") {
      localStorage.setItem("useplayer-colormix", c);
    }
  },
  setVideoPlayerStyle: (s) => {
    set({ videoPlayerStyle: s });
    if (typeof window !== "undefined") {
      localStorage.setItem("useplayer-videostyle", JSON.stringify(s));
    }
  },
  setAssistantOpen: (v) => set({ assistantOpen: v, assistantExpanded: v }),
  setAssistantExpanded: (v) => set({ assistantExpanded: v }),
  setOrbPos: (pos) => set({ orbPos: pos }),
  setThinkingMode: (v) => set({ thinkingMode: v }),
  setExternalUrl: (url) => set({ externalUrl: url }),
  setExternalModalOpen: (v) => set({ externalModalOpen: v }),
  setImporting: (v) => set({ importing: v }),
  setImportProgress: (p, current = "", total = 0) =>
    set({ importProgress: p, importCurrent: current, importTotal: total }),
}));
