"use client";
import React from "react";
import { usePlayerStore } from "@/lib/store";
import { Icon } from "./Icons";

const PRESETS = [
  { id: "flat", name: "مسطح" },
  { id: "bass", name: "باس قوي" },
  { id: "treble", name: "طبقات عالية" },
  { id: "vocal", name: "صوت واضح" },
  { id: "rock", name: "روك" },
  { id: "pop", name: "بوب" },
  { id: "classical", name: "كلاسيك" },
  { id: "electronic", name: "إلكترونيك" },
  { id: "jazz", name: "جاز" },
];

export default function Equalizer({ onClose }: { onClose?: () => void }) {
  const { eqBands, eqEnabled, eqPreset, setEqEnabled, setEqBand, setEqPreset } =
    usePlayerStore();

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h3 className="text-lg font-bold flex items-center gap-2">
          <Icon.Sliders size={20} /> المعادل الصوتي
        </h3>
        <div className="flex items-center gap-3">
          <button
            onClick={onClose}
            className="p-2 rounded-full btn-press"
            style={{ background: "var(--bg-tertiary)" }}
          >
            <Icon.X size={18} />
          </button>
          <label className="flex items-center gap-2 text-sm">
            <span style={{ color: "var(--text-secondary)" }}>مُفعّل</span>
            <button
              onClick={() => setEqEnabled(!eqEnabled)}
              className="relative w-11 h-6 rounded-full transition-colors"
              style={{
                background: eqEnabled ? "var(--accent)" : "var(--bg-tertiary)",
              }}
            >
              <span
                className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
                style={{
                  right: eqEnabled ? "2px" : "22px",
                }}
              />
            </button>
          </label>
        </div>
      </div>

      {/* Presets */}
      <div className="flex gap-2 overflow-x-auto pb-3 mb-4 scrollbar-hidden">
        {PRESETS.map((p) => (
          <button
            key={p.id}
            onClick={() => setEqPreset(p.id)}
            className="px-3 py-1.5 rounded-full text-xs font-medium whitespace-nowrap btn-press transition-colors"
            style={{
              background:
                eqPreset === p.id ? "var(--accent)" : "var(--bg-tertiary)",
              color: eqPreset === p.id ? "#fff" : "var(--text-secondary)",
            }}
          >
            {p.name}
          </button>
        ))}
      </div>

      {/* EQ Bands */}
      <div className="flex items-end justify-between gap-2 h-40 px-2">
        {eqBands.map((band) => {
          const min = -12;
          const max = 12;
          const pct = ((band.gain - min) / (max - min)) * 100;
          return (
            <div key={band.freq} className="flex flex-col items-center gap-1 flex-1">
              <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                {band.gain > 0 ? "+" : ""}
                {band.gain.toFixed(0)}
              </span>
              <div
                className="relative w-5 rounded-full overflow-hidden"
                style={{
                  height: "100%",
                  background: "var(--bg-tertiary)",
                }}
              >
                <input
                  type="range"
                  min={min}
                  max={max}
                  step={1}
                  value={band.gain}
                  onChange={(e) => setEqBand(band.freq, parseInt(e.target.value))}
                  disabled={!eqEnabled}
                  className="absolute inset-0 opacity-0 cursor-pointer"
                  style={{ writingMode: "vertical-lr" as any }}
                />
                <div
                  className="absolute bottom-1/2 left-0 right-0 rounded-full transition-all"
                  style={{
                    height: `${pct / 2}%`,
                    background: eqEnabled
                      ? "linear-gradient(to top, var(--accent), var(--accent-2))"
                      : "var(--text-muted)",
                    opacity: eqEnabled ? 1 : 0.4,
                  }}
                />
                <div
                  className="absolute left-1/2 -translate-x-1/2 w-3 h-1 rounded-full bg-white"
                  style={{ bottom: `calc(${pct}% - 2px)` }}
                />
              </div>
              <span className="text-[10px]" style={{ color: "var(--text-muted)" }}>
                {band.freq >= 1000 ? `${band.freq / 1000}k` : band.freq}
              </span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
