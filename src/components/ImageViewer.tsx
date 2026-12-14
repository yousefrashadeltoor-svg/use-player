"use client";
import React, { useEffect, useRef, useState, useMemo } from "react";
import { motion, AnimatePresence } from "framer-motion";
import { Icon } from "./Icons";
import type { MediaFile } from "@/lib/db";
import { createObjectURL } from "@/lib/file-access";

interface Props {
  files: MediaFile[];
  index: number;
  onClose: () => void;
  onNavigate: (i: number) => void;
}

const FILTERS: { id: string; name: string; css: string; category: string }[] = [
  { id: "none", name: "بدون", css: "none", category: "أساسي" },
  { id: "grayscale", name: "أبيض وأسود", css: "grayscale(1)", category: "أساسي" },
  { id: "sepia", name: "سيبيا", css: "sepia(0.8)", category: "أساسي" },
  { id: "invert", name: "عكس الألوان", css: "invert(0.9)", category: "أساسي" },
  { id: "vivid", name: "زاهي", css: "saturate(1.8) contrast(1.1)", category: "ألوان" },
  { id: "fade", name: "باهت", css: "saturate(0.6) brightness(1.05)", category: "ألوان" },
  { id: "warm", name: "دافئ", css: "sepia(0.3) saturate(1.3) hue-rotate(-10deg)", category: "ألوان" },
  { id: "cool", name: "بارد", css: "saturate(1.2) hue-rotate(20deg) brightness(1.05)", category: "ألوان" },
  { id: "vintage", name: "فينتاج", css: "sepia(0.4) contrast(1.1) brightness(0.95)", category: "فني" },
  { id: "noir", name: "نوار", css: "grayscale(1) contrast(1.4) brightness(0.9)", category: "فني" },
  { id: "dream", name: "حالم", css: "blur(0.5px) saturate(1.2) brightness(1.1)", category: "فني" },
  { id: "sharp", name: "حاد", css: "contrast(1.3) saturate(1.1)", category: "فني" },
  { id: "dramatic", name: "درامي", css: "contrast(1.4) saturate(1.2) brightness(0.95)", category: "سينمائي" },
  { id: "cinema", name: "سينما", css: "contrast(1.2) saturate(0.85) brightness(0.95)", category: "سينمائي" },
  { id: "mono-blue", name: "أزرق أحادي", css: "grayscale(1) sepia(0.2) hue-rotate(180deg) saturate(2)", category: "مونو" },
];

export default function ImageViewer({ files, index, onClose, onNavigate }: Props) {
  const [filter, setFilter] = useState("none");
  const [intensity, setIntensity] = useState(1);
  const [brightness, setBrightness] = useState(1);
  const [zoom, setZoom] = useState(1);
  const [rotation, setRotation] = useState(0);
  const [showFilters, setShowFilters] = useState(false);
  const [imageUrl, setImageUrl] = useState<string | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const file = files[index];

  useEffect(() => {
    let url: string | null = null;
    const f = (file as any).__file as File | undefined;
    if (f) {
      url = createObjectURL(f);
      setImageUrl(url);
    } else if (file.coverUrl) {
      setImageUrl(file.coverUrl);
    }
    return () => {
      if (url) URL.revokeObjectURL(url);
    };
  }, [file?.id]);

  const currentFilterCss = useMemo(() => {
    if (filter === "none") return `brightness(${brightness})`;
    const preset = FILTERS.find((f) => f.id === filter);
    return `${preset?.css || "none"} brightness(${brightness}) opacity(${intensity})`;
  }, [filter, brightness, intensity]);

  const handleDownload = async () => {
    if (!imageUrl) return;
    // Apply filter to canvas then download
    const img = new Image();
    img.crossOrigin = "anonymous";
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.naturalWidth;
      canvas.height = img.naturalHeight;
      const ctx = canvas.getContext("2d");
      if (!ctx) return;
      ctx.filter = currentFilterCss;
      ctx.drawImage(img, 0, 0);
      canvas.toBlob((blob) => {
        if (!blob) return;
        const u = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = u;
        a.download = `useplayer-${file.name.replace(/\.[^.]+$/, "")}-edited.jpg`;
        a.click();
        URL.revokeObjectURL(u);
      }, "image/jpeg", 0.92);
    };
    img.src = imageUrl;
  };

  const categories = useMemo(() => {
    const groups: Record<string, typeof FILTERS> = {};
    FILTERS.forEach((f) => {
      if (!groups[f.category]) groups[f.category] = [];
      groups[f.category].push(f);
    });
    return groups;
  }, []);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-50 bg-black flex flex-col"
    >
      <canvas ref={canvasRef} className="hidden" />
      {/* Top bar */}
      <div className="flex items-center justify-between p-4 z-10 bg-gradient-to-b from-black/80 to-transparent">
        <button onClick={onClose} className="p-2 rounded-full bg-white/10 btn-press">
          <Icon.X size={20} />
        </button>
        <p className="text-sm font-semibold truncate max-w-[50%]">
          {file.title || file.name}
        </p>
        <div className="flex gap-2">
          <button onClick={handleDownload} className="p-2 rounded-full bg-white/10 btn-press">
            <Icon.Download size={20} />
          </button>
        </div>
      </div>

      {/* Image */}
      <div className="flex-1 flex items-center justify-center overflow-hidden p-4">
        {imageUrl && (
          <motion.img
            key={file.id}
            src={imageUrl}
            alt={file.name}
            initial={{ opacity: 0, scale: 0.9 }}
            animate={{ opacity: 1, scale: zoom, rotate: rotation }}
            transition={{ duration: 0.2 }}
            style={{ filter: currentFilterCss, maxWidth: "100%", maxHeight: "100%", objectFit: "contain" }}
            onClick={() => setShowFilters(!showFilters)}
          />
        )}
      </div>

      {/* Nav arrows */}
      {files.length > 1 && (
        <>
          <button
            onClick={() => onNavigate(Math.max(0, index - 1))}
            className="absolute right-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 btn-press"
            disabled={index === 0}
          >
            <Icon.ChevronRight size={24} />
          </button>
          <button
            onClick={() => onNavigate(Math.min(files.length - 1, index + 1))}
            className="absolute left-4 top-1/2 -translate-y-1/2 p-3 rounded-full bg-white/10 btn-press"
            disabled={index === files.length - 1}
          >
            <Icon.ChevronLeft size={24} />
          </button>
        </>
      )}

      {/* Bottom controls */}
      <div className="p-4 bg-gradient-to-t from-black/80 to-transparent">
        <div className="flex items-center justify-center gap-2 mb-3 flex-wrap">
          <CtrlBtn onClick={() => setZoom((z) => Math.min(3, z + 0.25))} icon={<Icon.ZoomIn size={18} />} label="تكبير" />
          <CtrlBtn onClick={() => setZoom((z) => Math.max(0.5, z - 0.25))} icon={<Icon.ZoomOut size={18} />} label="تصغير" />
          <CtrlBtn onClick={() => setRotation((r) => r - 90)} icon={<Icon.RefreshCw size={18} />} label="تدوير" />
          <CtrlBtn
            onClick={() => {
              setFilter("none");
              setIntensity(1);
              setBrightness(1);
              setZoom(1);
              setRotation(0);
            }}
            icon={<Icon.X size={18} />}
            label="إعادة"
          />
          <CtrlBtn
            onClick={() => setShowFilters(!showFilters)}
            icon={<Icon.Palette size={18} />}
            label="فلاتر"
            active={showFilters}
          />
        </div>

        <div className="flex items-center gap-2 max-w-md mx-auto">
          <Icon.Sun size={16} style={{ color: "var(--text-muted)" } as any} />
          <input
            type="range"
            min={0.5}
            max={1.5}
            step={0.05}
            value={brightness}
            onChange={(e) => setBrightness(parseFloat(e.target.value))}
            className="flex-1"
          />
          <span className="text-xs w-8 text-center" style={{ color: "var(--text-muted)" }}>
            {Math.round(brightness * 100)}%
          </span>
        </div>
      </div>

      {/* Filters panel */}
      <AnimatePresence>
        {showFilters && (
          <motion.div
            initial={{ y: "100%" }}
            animate={{ y: 0 }}
            exit={{ y: "100%" }}
            className="absolute left-0 right-0 bottom-0 glass-panel rounded-t-3xl p-4 max-h-[60%] overflow-y-auto"
            style={{ borderTop: "1px solid var(--border-medium)", background: "rgba(0,0,0,0.9)" }}
          >
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-bold flex items-center gap-2">
                <Icon.Palette size={18} /> الفلاتر
              </h3>
              <button onClick={() => setShowFilters(false)} className="p-2">
                <Icon.X size={18} />
              </button>
            </div>
            {Object.entries(categories).map(([cat, items]) => (
              <div key={cat} className="mb-4">
                <p className="text-xs mb-2" style={{ color: "var(--text-muted)" }}>{cat}</p>
                <div className="flex gap-2 overflow-x-auto scrollbar-hidden pb-2">
                  {items.map((f) => (
                    <button
                      key={f.id}
                      onClick={() => setFilter(f.id)}
                      className="flex-shrink-0 btn-press"
                    >
                      <div
                        className="w-16 h-16 rounded-lg overflow-hidden mb-1 border-2 transition-colors"
                        style={{
                          borderColor: filter === f.id ? "var(--accent)" : "transparent",
                        }}
                      >
                        {imageUrl && (
                          <img
                            src={imageUrl}
                            className="w-full h-full object-cover"
                            style={{ filter: f.css }}
                          />
                        )}
                      </div>
                      <p className="text-[10px] text-center">{f.name}</p>
                    </button>
                  ))}
                </div>
              </div>
            ))}
            {filter !== "none" && (
              <div className="flex items-center gap-2 mt-2">
                <span className="text-xs w-16" style={{ color: "var(--text-muted)" }}>الشدة</span>
                <input
                  type="range"
                  min={0}
                  max={1}
                  step={0.05}
                  value={intensity}
                  onChange={(e) => setIntensity(parseFloat(e.target.value))}
                  className="flex-1"
                />
              </div>
            )}
          </motion.div>
        )}
      </AnimatePresence>
    </motion.div>
  );
}

function CtrlBtn({ onClick, icon, label, active }: { onClick: () => void; icon: React.ReactNode; label: string; active?: boolean }) {
  return (
    <button
      onClick={onClick}
      className="flex flex-col items-center gap-0.5 p-2 rounded-xl btn-press"
      style={{
        background: active ? "var(--accent)" : "rgba(255,255,255,0.1)",
        color: active ? "#fff" : "var(--text-primary)",
      }}
    >
      {icon}
      <span className="text-[10px]">{label}</span>
    </button>
  );
}
