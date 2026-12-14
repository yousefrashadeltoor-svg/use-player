"use client";
/**
 * File System Access API + OPFS utilities
 * Handles direct reading of local files without copying them into IndexedDB.
 */
import { db, logError, generateErrorCode, type MediaFile, type FolderRef } from "./db";

// We need to store FileSystemHandle objects in IndexedDB; Dexie supports structured clone.
// We re-query handles to verify permission each launch.

export async function verifyPermission(
  handle: FileSystemHandle,
  mode: "read" | "readwrite" = "read"
): Promise<boolean> {
  try {
    // @ts-ignore
    const opts: FileSystemHandlePermissionDescriptor = { mode };
    // @ts-ignore
    if ((await handle.queryPermission(opts)) === "granted") {
      return true;
    }
    // @ts-ignore
    return (await handle.requestPermission(opts)) === "granted";
  } catch {
    return false;
  }
}

export async function pickFolder(): Promise<FileSystemDirectoryHandle | null> {
  try {
    // @ts-ignore
    const handle = await window.showDirectoryPicker({
      id: "useplayer-root",
      mode: "read",
      startIn: "music",
    });
    const ok = await verifyPermission(handle, "read");
    if (!ok) return null;
    return handle;
  } catch (e: any) {
    if (e?.name !== "AbortError") {
      logError(generateErrorCode("fs", 1001), "Failed to pick folder", e?.message);
    }
    return null;
  }
}

export async function pickFiles(
  accept?: Record<string, string[]>
): Promise<File[]> {
  try {
    const input = document.createElement("input");
    input.type = "file";
    input.multiple = true;
    if (accept) {
      input.accept = Object.entries(accept)
        .flatMap(([, exts]) => exts)
        .join(",");
    }
    return new Promise((resolve) => {
      input.onchange = () => {
        const files = Array.from(input.files || []);
        resolve(files);
      };
      input.oncancel = () => resolve([]);
      input.click();
    });
  } catch (e: any) {
    logError(generateErrorCode("fs", 1002), "Failed to pick files", e?.message);
    return [];
  }
}

// Determine file type from extension / mime
export function classifyFile(file: File | { name: string; type?: string }): MediaFile["type"] {
  const name = file.name.toLowerCase();
  const mime = (file.type || "").toLowerCase();
  if (/\.(mp3|wav|flac|m4a|aac|ogg|opus|wma|aiff|alac)$/.test(name) || mime.startsWith("audio/"))
    return "audio";
  if (/\.(mp4|webm|mkv|mov|avi|wmv|flv|m4v|3gp|ogv)$/.test(name) || mime.startsWith("video/"))
    return "video";
  if (/\.(jpg|jpeg|png|gif|webp|avif|bmp|svg|tiff?|heic|heif)$/.test(name) || mime.startsWith("image/"))
    return "image";
  if (/\.pdf$/.test(name) || mime === "application/pdf") return "pdf";
  // Fallback
  if (mime.startsWith("audio/")) return "audio";
  if (mime.startsWith("video/")) return "video";
  if (mime.startsWith("image/")) return "image";
  if (mime.includes("pdf")) return "pdf";
  return "audio"; // default
}

// Recursively scan a directory handle with progress callback
export async function scanDirectory(
  dirHandle: FileSystemDirectoryHandle,
  onProgress?: (current: string, total: number) => void
): Promise<File[]> {
  const files: File[] = [];
  let count = 0;

  async function walk(dir: FileSystemDirectoryHandle, prefix = "") {
    // @ts-ignore - values() is available in modern browsers
    for await (const entry of (dir as any).values()) {
      if (entry.kind === "file") {
        try {
          const fileHandle = entry as FileSystemFileHandle;
          const file = await fileHandle.getFile();
          // Attach the handle for later persistence
          Object.defineProperty(file, "__handle", { value: fileHandle, enumerable: false });
          files.push(file);
          count++;
          if (onProgress) onProgress(prefix + file.name, count);
        } catch (e) {
          console.warn("Skip file", entry.name, e);
        }
      } else if (entry.kind === "directory") {
        await walk(entry as FileSystemDirectoryHandle, prefix + entry.name + "/");
      }
    }
  }

  await walk(dirHandle);
  return files;
}

// Store a folder reference and return id
export async function saveFolderRef(handle: FileSystemDirectoryHandle): Promise<string> {
  const id = `folder-${Date.now()}-${Math.random().toString(36).slice(2, 8)}`;
  const ref: FolderRef = {
    id,
    name: handle.name,
    handle,
    lastScanned: Date.now(),
    fileCount: 0,
  };
  await db.folders.put(ref);
  return id;
}

export async function loadFolderRefs(): Promise<FolderRef[]> {
  return db.folders.toArray();
}

// Given a stored FileSystemFileHandle, get the latest File object
export async function getFileFromHandle(handle: FileSystemFileHandle): Promise<File | null> {
  try {
    if (!(await verifyPermission(handle, "read"))) return null;
    return await handle.getFile();
  } catch {
    return null;
  }
}

// Create object URL and track for revocation
const activeObjectUrls = new Set<string>();

export function createObjectURL(file: File | Blob): string {
  const url = URL.createObjectURL(file);
  activeObjectUrls.add(url);
  return url;
}

export function revokeObjectURL(url: string) {
  if (activeObjectUrls.has(url)) {
    URL.revokeObjectURL(url);
    activeObjectUrls.delete(url);
  }
}

export function revokeAllObjectUrls() {
  activeObjectUrls.forEach((u) => URL.revokeObjectURL(u));
  activeObjectUrls.clear();
}

// Extract audio cover via music-metadata (lazy loaded)
export async function extractAudioCover(file: File): Promise<string | null> {
  try {
    const mm = await import("music-metadata");
    const meta = await mm.parseBlob(file, { skipPostHeaders: true });
    const pic = meta.common.picture?.[0];
    if (pic) {
      const blob = new Blob([new Uint8Array(pic.data as any)], { type: pic.format });
      return createObjectURL(blob);
    }
    return null;
  } catch {
    return null;
  }
}

export async function extractAudioMetadata(file: File): Promise<Partial<MediaFile>> {
  try {
    const mm = await import("music-metadata");
    const meta = await mm.parseBlob(file, { skipPostHeaders: false });
    const pic = meta.common.picture?.[0];
    let coverUrl: string | undefined = undefined;
    if (pic) {
      const blob = new Blob([new Uint8Array(pic.data as any)], { type: pic.format });
      coverUrl = createObjectURL(blob);
    }
    const common = meta.common as any;
    return {
      title: common.title || file.name.replace(/\.[^.]+$/, ""),
      artist: common.artist || undefined,
      album: common.album || undefined,
      genre: common.genres?.[0] || undefined,
      year: common.year ? Number(common.year) : undefined,
      trackNumber: common.track?.no || undefined,
      duration: meta.format.duration || undefined,
      coverUrl,
    };
  } catch {
    return {
      title: file.name.replace(/\.[^.]+$/, ""),
    };
  }
}

// Read file as ArrayBuffer (useful for ffmpeg / export)
export async function readFileAsArrayBuffer(file: File): Promise<ArrayBuffer> {
  return await file.arrayBuffer();
}

// Generate thumbnail for images
export async function generateImageThumbnail(
  file: File,
  maxSize = 256
): Promise<string | null> {
  try {
    const url = createObjectURL(file);
    return new Promise((resolve) => {
      const img = new Image();
      img.onload = () => {
        const canvas = document.createElement("canvas");
        let { width, height } = img;
        if (width > height) {
          if (width > maxSize) {
            height = (height * maxSize) / width;
            width = maxSize;
          }
        } else {
          if (height > maxSize) {
            width = (width * maxSize) / height;
            height = maxSize;
          }
        }
        canvas.width = width;
        canvas.height = height;
        const ctx = canvas.getContext("2d");
        if (!ctx) return resolve(null);
        ctx.drawImage(img, 0, 0, width, height);
        URL.revokeObjectURL(url);
        resolve(canvas.toDataURL("image/jpeg", 0.85));
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        resolve(null);
      };
      img.src = url;
    });
  } catch {
    return null;
  }
}

// Video thumbnail (grab first frame)
export async function generateVideoThumbnail(
  file: File,
  seekTo = 0.1
): Promise<string | null> {
  return new Promise((resolve) => {
    try {
      const video = document.createElement("video");
      video.preload = "metadata";
      video.muted = true;
      video.playsInline = true;
      const url = createObjectURL(file);
      video.src = url;
      video.onloadeddata = () => {
        try {
          video.currentTime = Math.min(video.duration * seekTo, 1);
        } catch {}
      };
      video.onseeked = () => {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = video.videoWidth;
          canvas.height = video.videoHeight;
          const ctx = canvas.getContext("2d");
          if (!ctx) return resolve(null);
          ctx.drawImage(video, 0, 0, canvas.width, canvas.height);
          revokeObjectURL(url);
          resolve(canvas.toDataURL("image/jpeg", 0.85));
        } catch {
          resolve(null);
        }
      };
      video.onerror = () => {
        revokeObjectURL(url);
        resolve(null);
      };
    } catch {
      resolve(null);
    }
  });
}

// OPFS helper for private files
export async function opfsGetFile(path: string): Promise<File | null> {
  try {
    const root = await navigator.storage.getDirectory();
    const handle = await root.getFileHandle(path);
    return await handle.getFile();
  } catch {
    return null;
  }
}

export async function opfsWriteFile(path: string, data: Blob | BufferSource): Promise<void> {
  const root = await navigator.storage.getDirectory();
  const handle = await root.getFileHandle(path, { create: true });
  const writable = await handle.createWritable();
  await writable.write(data as any);
  await writable.close();
}

export async function opfsDeleteFile(path: string): Promise<void> {
  try {
    const root = await navigator.storage.getDirectory();
    await root.removeEntry(path);
  } catch {}
}
