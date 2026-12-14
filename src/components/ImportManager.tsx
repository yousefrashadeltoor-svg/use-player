"use client";
import React, { useCallback, useState } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";
import {
  pickFiles,
  pickFolder,
  scanDirectory,
  classifyFile,
  extractAudioMetadata,
  generateImageThumbnail,
  extractAudioCover,
  saveFolderRef,
} from "@/lib/file-access";
import { db, type MediaFile } from "@/lib/db";
import { usePlayerStore } from "@/lib/store";

export function ImportModal() {
  const { importing, setImporting, setImportProgress, importProgress, importCurrent, importTotal } =
    usePlayerStore();

  const handleImportFiles = useCallback(async (type?: "audio" | "video" | "image" | "pdf") => {
    let accept: Record<string, string[]> | undefined;
    if (type === "audio") accept = { "audio/*": [".mp3", ".wav", ".flac", ".m4a", ".ogg"] };
    if (type === "video") accept = { "video/*": [".mp4", ".webm", ".mkv", ".mov"] };
    if (type === "image") accept = { "image/*": [".jpg", ".jpeg", ".png", ".webp", ".gif"] };
    if (type === "pdf") accept = { "application/pdf": [".pdf"] };
    const files = await pickFiles(accept);
    if (files.length === 0) return;
    setImporting(true);
    await processFiles(files);
    setImporting(false);
  }, []);

  const handleImportFolder = useCallback(async () => {
    const handle = await pickFolder();
    if (!handle) return;
    setImporting(true);
    setImportProgress(0, "جاري الفحص...", 0);
    const files = await scanDirectory(handle as any, (name, count) => {
      setImportProgress(0, `فحص: ${name}`, count);
    });
    await saveFolderRef(handle);
    await processFiles(files);
    setImporting(false);
  }, []);

  async function processFiles(files: File[]) {
    setImportProgress(0, "جاري المعالجة...", files.length);
    for (let i = 0; i < files.length; i++) {
      const f = files[i];
      setImportProgress(Math.round((i / files.length) * 100), f.name, files.length);
      try {
        const type = classifyFile(f);
        // Check existing
        const existing = await db.files
          .where("path")
          .equals(f.name + f.size)
          .first();
        if (existing) continue;

        let metadata: Partial<MediaFile> = {};
        let coverUrl: string | undefined;
        if (type === "audio") {
          const m = await extractAudioMetadata(f);
          metadata = m;
          coverUrl = m.coverUrl ?? undefined;
        } else if (type === "image") {
          const thumb = await generateImageThumbnail(f, 512);
          coverUrl = thumb ?? undefined;
        } else if (type === "video") {
          // Can't generate video thumb synchronously fast; do lazy later
        }

        const fileRecord: MediaFile = {
          name: f.name,
          path: f.name + f.size,
          type,
          size: f.size,
          mimeType: f.type,
          duration: metadata.duration,
          title: metadata.title,
          artist: metadata.artist,
          album: metadata.album,
          genre: metadata.genre,
          year: metadata.year,
          trackNumber: metadata.trackNumber,
          coverUrl,
          addedAt: Date.now(),
          playCount: 0,
        };
        // Attach the File object non-enumerable for later access via URL
        Object.defineProperty(fileRecord, "__file", { value: f, enumerable: false });
        await db.files.add(fileRecord);
      } catch (e) {
        console.warn("Error importing", f.name, e);
      }
    }
    setImportProgress(100, "تم!", files.length);
  }

  return (
    <>
      <div className="flex flex-wrap gap-2">
        <ImportButton icon={<Icon.Music size={16} />} label="ملفات صوت" onClick={() => handleImportFiles("audio")} />
        <ImportButton icon={<Icon.Video size={16} />} label="فيديوهات" onClick={() => handleImportFiles("video")} />
        <ImportButton icon={<Icon.Image size={16} />} label="صور" onClick={() => handleImportFiles("image")} />
        <ImportButton icon={<Icon.FileText size={16} />} label="PDF" onClick={() => handleImportFiles("pdf")} />
        <ImportButton icon={<Icon.Folder size={16} />} label="مجلد كامل" onClick={handleImportFolder} primary />
      </div>

      <AnimatePresence>
        {importing && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: 20 }}
            className="fixed inset-x-0 bottom-24 mx-4 glass-panel rounded-2xl p-4 z-40 max-w-md shadow-2xl"
            style={{ border: "1px solid var(--border-medium)", margin: "0 auto", left: 8, right: 8, bottom: 140 }}
          >
            <div className="flex items-center justify-between mb-2">
              <p className="text-sm font-semibold">جاري استيراد الملفات...</p>
              <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                {importProgress}%
              </p>
            </div>
            <div className="h-1.5 rounded-full overflow-hidden" style={{ background: "var(--bg-tertiary)" }}>
              <motion.div
                className="h-full rounded-full"
                style={{
                  width: `${importProgress}%`,
                  background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
                }}
              />
            </div>
            <p className="text-xs mt-2 truncate" style={{ color: "var(--text-secondary)" }}>
              {importCurrent}
            </p>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}

function ImportButton({
  icon,
  label,
  onClick,
  primary,
}: {
  icon: React.ReactNode;
  label: string;
  onClick: () => void;
  primary?: boolean;
}) {
  return (
    <button
      onClick={onClick}
      className="btn-press flex items-center gap-2 px-3 py-2 rounded-xl text-xs font-semibold transition-colors"
      style={{
        background: primary
          ? "linear-gradient(135deg, var(--accent), var(--accent-2))"
          : "var(--bg-tertiary)",
        color: primary ? "#fff" : "var(--text-primary)",
      }}
    >
      {icon}
      {label}
    </button>
  );
}
