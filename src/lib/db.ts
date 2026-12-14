"use client";
import Dexie, { type Table } from "dexie";

export interface MediaFile {
  id?: number;
  name: string;
  path: string;
  type: "audio" | "video" | "image" | "pdf";
  size: number;
  duration?: number;
  mimeType?: string;
  fileHandle?: any; // FileSystemFileHandle
  folderHandleId?: string;
  // Audio metadata
  title?: string;
  artist?: string;
  album?: string;
  genre?: string;
  year?: number;
  trackNumber?: number;
  coverUrl?: string;
  // External link
  externalUrl?: string;
  platform?: "youtube" | "spotify" | "soundcloud" | "vimeo" | "tiktok" | "direct";
  // Timestamps
  addedAt: number;
  lastPlayed?: number;
  playCount: number;
  favorite?: boolean;
  deleted?: boolean;
  deletedAt?: number;
  // Blob cached? (thumbnails only, not full files)
  thumbnailBlob?: Blob;
}

export interface Playlist {
  id?: number;
  name: string;
  description?: string;
  coverUrl?: string;
  createdAt: number;
  updatedAt: number;
  itemIds: number[];
  isExternal?: boolean;
  externalUrl?: string;
}

export interface FolderRef {
  id?: string;
  name: string;
  handle: any; // FileSystemDirectoryHandle
  lastScanned: number;
  fileCount: number;
}

export interface Settings {
  key: string;
  value: any;
}

export interface AiMessage {
  id?: number;
  role: "user" | "assistant" | "system" | "thinking";
  content: string;
  timestamp: number;
  actions?: any[];
}

export interface CachedMedia {
  id?: string;
  url: string;
  type: string;
  blob: Blob;
  cachedAt: number;
}

export interface ErrorLog {
  id?: number;
  code: string;
  message: string;
  details?: string;
  context?: any;
  timestamp: number;
  resolved?: boolean;
}

class USEPlayerDB extends Dexie {
  files!: Table<MediaFile, number>;
  playlists!: Table<Playlist, number>;
  folders!: Table<FolderRef, string>;
  settings!: Table<Settings, string>;
  aiMessages!: Table<AiMessage, number>;
  cache!: Table<CachedMedia, string>;
  errors!: Table<ErrorLog, number>;

  constructor() {
    super("use-player-db");
    this.version(1).stores({
      files: "++id, name, type, path, artist, album, title, externalUrl, favorite, deleted, addedAt",
      playlists: "++id, name, createdAt",
      folders: "&id, name, lastScanned",
      settings: "&key",
      aiMessages: "++id, role, timestamp",
      cache: "&id, url, type, cachedAt",
      errors: "++id, code, timestamp, resolved",
    });
  }
}

export const db = new USEPlayerDB();

// Helper for persistent storage
export async function requestPersistentStorage(): Promise<boolean> {
  try {
    if (navigator.storage && navigator.storage.persist) {
      return await navigator.storage.persist();
    }
    return false;
  } catch {
    return false;
  }
}

export async function getStorageEstimate(): Promise<{
  usage: number;
  quota: number;
  persisted: boolean;
}> {
  try {
    const estimate = await navigator.storage.estimate();
    const persisted = await navigator.storage.persisted?.();
    return {
      usage: estimate.usage || 0,
      quota: estimate.quota || 0,
      persisted: !!persisted,
    };
  } catch {
    return { usage: 0, quota: 0, persisted: false };
  }
}

// Error telemetry
export function logError(code: string, message: string, details?: string, context?: any) {
  const err: ErrorLog = {
    code,
    message,
    details,
    context,
    timestamp: Date.now(),
    resolved: false,
  };
  db.errors.add(err).catch(console.error);
  return err;
}

export function generateErrorCode(prefix: string, num: number): string {
  return `ERR-${prefix.toUpperCase()}-${String(num).padStart(4, "0")}`;
}

// Format bytes
export function formatBytes(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB", "TB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + " " + sizes[i];
}

export function formatDuration(seconds: number): string {
  if (!isFinite(seconds) || seconds < 0) return "0:00";
  const h = Math.floor(seconds / 3600);
  const m = Math.floor((seconds % 3600) / 60);
  const s = Math.floor(seconds % 60);
  if (h > 0) {
    return `${h}:${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
  }
  return `${m}:${String(s).padStart(2, "0")}`;
}
