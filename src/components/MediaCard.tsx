"use client";
import React from "react";
import { motion } from "framer-motion";
import { Icon } from "./Icons";
import type { MediaFile } from "@/lib/db";
import { formatDuration, formatBytes } from "@/lib/db";
import { usePlayerStore } from "@/lib/store";

interface Props {
  file: MediaFile;
  onClick?: () => void;
  onAction?: (action: string) => void;
  view?: "grid" | "list";
}

// Platform logos (official brand SVG paths)
export const PlatformLogo: Record<string, React.ReactNode> = {
  youtube: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="#FF0000">
      <path d="M23.5 6.2a3 3 0 0 0-2.1-2.1C19.5 3.5 12 3.5 12 3.5s-7.5 0-9.4.6A3 3 0 0 0 .5 6.2 31 31 0 0 0 0 12a31 31 0 0 0 .5 5.8 3 3 0 0 0 2.1 2.1c1.9.6 9.4.6 9.4.6s7.5 0 9.4-.6a3 3 0 0 0 2.1-2.1A31 31 0 0 0 24 12a31 31 0 0 0-.5-5.8zM9.6 15.6V8.4l6.2 3.6-6.2 3.6z" />
    </svg>
  ),
  spotify: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="#1DB954">
      <path d="M12 0a12 12 0 1 0 0 24 12 12 0 0 0 0-24zm5.4 17.3a.75.75 0 0 1-1 .2c-2.8-1.7-6.3-2.1-10.4-1.2a.75.75 0 0 1-.3-1.5c4.5-1.1 8.4-.6 11.5 1.3.3.2.4.7.2 1v.2zm1.4-3.2a.9.9 0 0 1-1.3.3c-3.2-2-8.1-2.5-11.9-1.4a.9.9 0 1 1-.5-1.8c4.3-1.3 9.7-.7 13.3 1.5.5.2.6.8.4 1.3v.1zm.1-3.4c-3.8-2.3-10.2-2.5-13.9-1.4a1.1 1.1 0 1 1-.6-2.1c4.2-1.2 11.2-1 15.6 1.6a1.1 1.1 0 0 1-1.1 1.9z" />
    </svg>
  ),
  soundcloud: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="#FF5500">
      <path d="M1.5 14.5a.5.5 0 0 0-1 0v3a.5.5 0 0 0 1 0v-3zm2-2a.5.5 0 0 0-1 0v5a.5.5 0 0 0 1 0v-5zm2-3a.5.5 0 0 0-1 0v8a.5.5 0 0 0 1 0v-8zm2-2a.5.5 0 0 0-1 0v10a.5.5 0 0 0 1 0v-10zm2-3v13a.5.5 0 0 0 .5.5h12a4 4 0 0 0 0-8 6 6 0 0 0-11.5-2.2V4.5z" />
    </svg>
  ),
  vimeo: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="#1AB7EA">
      <path d="M22 7.4c-.1 2-1.5 4.8-4.2 8.2-2.8 3.6-5.1 5.4-7 5.4-1.2 0-2.2-1.1-3-3.3l-1.6-6c-.6-2.2-1.3-3.3-2-3.3-.2 0-.7.3-1.6.9L1.5 8.1c1-1 2-1.9 3-2.9 1.4-1.2 2.4-1.8 3.1-1.9 1.6-.2 2.6.9 3 3.3.4 2.5.7 4.1.9 4.7.5 2 1 3 1.7 3 .5 0 1.2-.8 2.3-2.3 1-1.6 1.6-2.8 1.7-3.7.2-1.5-.4-2.3-1.8-2.3-.6 0-1.3.1-1.9.5l1.3-3.9c.7-.2 1.4-.3 2.2-.3 1.8 0 3.1.6 4 1.9.6.9 1 2.2 1 4z" />
    </svg>
  ),
  tiktok: (
    <svg viewBox="0 0 24 24" width="16" height="16" fill="currentColor">
      <path d="M19.6 6.6a6.4 6.4 0 0 1-3.8-1.3V15.5a5.7 5.7 0 1 1-5.7-5.7c.2 0 .4 0 .6.1v2.8a3 3 0 1 0 2.1 2.8V2h2.7a6.4 6.4 0 0 0 4.1 4.6z" />
    </svg>
  ),
};

export function MediaCard({ file, onClick, onAction, view = "grid" }: Props) {
  const currentFile = usePlayerStore((s) => s.currentFile);
  const isCurrent = currentFile?.id === file.id;
  const coverUrl =
    file.coverUrl ||
    (file.type === "audio"
      ? null
      : file.type === "video"
      ? null
      : file.type === "image"
      ? null
      : null);

  const typeColors: Record<string, [string, string]> = {
    audio: ["var(--accent)", "var(--accent-2)"],
    video: ["#ef4444", "#f97316"],
    image: ["#10b981", "#06b6d4"],
    pdf: ["#ef4444", "#f59e0b"],
  };
  const [c1, c2] = typeColors[file.type] || typeColors.audio;

  const typeIcon = {
    audio: <Icon.Music size={view === "grid" ? 32 : 18} />,
    video: <Icon.Video size={view === "grid" ? 32 : 18} />,
    image: <Icon.Image size={view === "grid" ? 32 : 18} />,
    pdf: <Icon.FileText size={view === "grid" ? 32 : 18} />,
  }[file.type];

  if (view === "list") {
    return (
      <motion.div
        whileHover={{ backgroundColor: "rgba(255,255,255,0.04)" }}
        onClick={onClick}
        className="flex items-center gap-3 p-2.5 rounded-xl cursor-pointer group"
        style={{
          background: isCurrent ? "color-mix(in srgb, var(--accent) 15%, transparent)" : "transparent",
        }}
      >
        <div
          className="w-11 h-11 rounded-lg overflow-hidden flex items-center justify-center text-white flex-shrink-0"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
        >
          {coverUrl ? (
            <img src={coverUrl} className="w-full h-full object-cover" />
          ) : (
            typeIcon
          )}
        </div>
        <div className="flex-1 min-w-0">
          <div className="flex items-center gap-2">
            <p className="text-sm font-semibold truncate">
              {file.title || file.name}
            </p>
            {file.platform && PlatformLogo[file.platform]}
            {file.favorite && <Icon.Heart size={12} className="text-red-500 fill-red-500" />}
          </div>
          <p className="text-xs truncate" style={{ color: "var(--text-secondary)" }}>
            {file.artist || file.album || formatBytes(file.size)}
            {file.duration ? ` • ${formatDuration(file.duration)}` : ""}
          </p>
        </div>
        {onAction && (
          <button
            onClick={(e) => {
              e.stopPropagation();
              onAction("menu");
            }}
            className="p-2 opacity-0 group-hover:opacity-100 btn-press"
          >
            <Icon.MoreVertical size={16} />
          </button>
        )}
      </motion.div>
    );
  }

  return (
    <motion.div
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="group cursor-pointer no-select"
    >
      <div
        className="relative aspect-square rounded-2xl overflow-hidden mb-2 shadow-lg"
        style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
      >
        {coverUrl ? (
          <img
            src={coverUrl}
            className="w-full h-full object-cover group-hover:scale-105 transition-transform duration-500"
          />
        ) : (
          <div className="w-full h-full flex items-center justify-center text-white/80">
            {typeIcon}
          </div>
        )}
        <div className="absolute inset-0 bg-gradient-to-t from-black/60 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
        <button
          className="absolute bottom-2 left-2 w-10 h-10 rounded-full flex items-center justify-center btn-press opacity-0 group-hover:opacity-100 translate-y-2 group-hover:translate-y-0 transition-all shadow-xl text-white"
          style={{ background: `linear-gradient(135deg, ${c1}, ${c2})` }}
          onClick={(e) => {
            e.stopPropagation();
            onAction?.("play");
          }}
        >
          <Icon.Play size={18} className="mr-0.5" />
        </button>
        {file.platform && (
          <div className="absolute top-2 right-2 bg-black/60 backdrop-blur-sm rounded-full p-1.5">
            {PlatformLogo[file.platform]}
          </div>
        )}
        {file.favorite && (
          <div className="absolute top-2 left-2 text-red-500">
            <Icon.Heart size={16} className="fill-red-500" />
          </div>
        )}
        {isCurrent && (
          <div className="absolute top-2 left-2 bg-green-500 text-white text-[10px] font-bold px-2 py-0.5 rounded-full">
            شغال
          </div>
        )}
      </div>
      <p className="text-xs font-semibold truncate px-1">
        {file.title || file.name}
      </p>
      <p className="text-[11px] truncate px-1" style={{ color: "var(--text-secondary)" }}>
        {file.artist || (file.type === "audio" ? "صوت" : file.type === "video" ? "فيديو" : file.type === "pdf" ? "PDF" : "صورة")}
      </p>
    </motion.div>
  );
}

export function PlaylistCard({
  item,
  onClick,
}: {
  item: { id?: number; name: string; coverUrl?: string; itemIds: number[]; updatedAt: number };
  onClick?: () => void;
}) {
  return (
    <motion.div
      whileHover={{ y: -4 }}
      whileTap={{ scale: 0.97 }}
      onClick={onClick}
      className="group cursor-pointer"
    >
      <div
        className="relative aspect-square rounded-2xl overflow-hidden mb-2 shadow-lg"
        style={{
          background:
            "linear-gradient(135deg, var(--accent), var(--accent-2), var(--accent-3))",
        }}
      >
        {item.coverUrl ? (
          <img src={item.coverUrl} className="w-full h-full object-cover" />
        ) : (
          <div className="w-full h-full grid grid-cols-2 grid-rows-2">
            {[0, 1, 2, 3].map((i) => (
              <div
                key={i}
                className="flex items-center justify-center"
                style={{
                  background: `hsl(${(i * 80) % 360}, 60%, 40%)`,
                }}
              >
                <Icon.Music size={20} className="text-white/70" />
              </div>
            ))}
          </div>
        )}
        <div className="absolute bottom-2 right-2 px-2 py-0.5 rounded-full bg-black/60 text-[10px] font-bold">
          {item.itemIds.length} ملف
        </div>
      </div>
      <p className="text-sm font-bold truncate px-1">{item.name}</p>
      <p className="text-[11px] px-1" style={{ color: "var(--text-secondary)" }}>
        قائمة تشغيل
      </p>
    </motion.div>
  );
}
