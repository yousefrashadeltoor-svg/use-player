"use client";
import React from "react";
import { motion } from "framer-motion";
import { Icon, type IconName } from "./Icons";
import { usePlayerStore, type ViewName } from "@/lib/store";

interface NavItem {
  id: ViewName;
  icon: IconName;
  label: string;
}

const navItems: NavItem[] = [
  { id: "home", icon: "Home", label: "الرئيسية" },
  { id: "music", icon: "Music", label: "الموسيقى" },
  { id: "videos", icon: "Video", label: "الفيديو" },
  { id: "playlists", icon: "List", label: "قوائم التشغيل" },
  { id: "assistant", icon: "Bot", label: "المساعد" },
];

export function BottomNav() {
  const currentView = usePlayerStore((s) => s.currentView);
  const setCurrentView = usePlayerStore((s) => s.setCurrentView);

  return (
    <nav
      className="fixed bottom-0 left-0 right-0 z-40 glass-panel border-t z-50"
      style={{ borderColor: "var(--border-medium)" }}
    >
      <div className="max-w-4xl mx-auto px-2 py-2 flex items-center justify-around">
        {navItems.map((item) => {
          const active = currentView === item.id;
          const IconComp = Icon[item.icon];
          return (
            <button
              key={item.id}
              onClick={() => setCurrentView(item.id)}
              className="relative flex flex-col items-center gap-0.5 px-3 py-1.5 rounded-xl no-select btn-press"
              style={{
                color: active ? "var(--accent)" : "var(--text-secondary)",
              }}
            >
              {active && (
                <motion.div
                  layoutId="nav-indicator"
                  className="absolute inset-0 rounded-xl"
                  style={{
                    background: "var(--accent)",
                    opacity: 0.12,
                  }}
                  transition={{ type: "spring", stiffness: 300, damping: 30 }}
                />
              )}
              <IconComp size={22} />
              <span className="text-[10px] font-medium relative z-10">
                {item.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
}

// Sidebar for larger screens / menu
export function Sidebar() {
  const currentView = usePlayerStore((s) => s.currentView);
  const setCurrentView = usePlayerStore((s) => s.setCurrentView);
  const sidebarOpen = usePlayerStore((s) => s.sidebarOpen);
  const setSidebarOpen = usePlayerStore((s) => s.setSidebarOpen);

  const fullItems: Array<{ id: ViewName; icon: IconName; label: string }> = [
    { id: "home", icon: "Home", label: "الرئيسية" },
    { id: "music", icon: "Music", label: "الموسيقى" },
    { id: "videos", icon: "Video", label: "الفيديوهات" },
    { id: "photos", icon: "Image", label: "الصور" },
    { id: "documents", icon: "FileText", label: "المستندات و PDF" },
    { id: "artists", icon: "User", label: "الفنانون" },
    { id: "albums", icon: "Disc", label: "الألبومات" },
    { id: "folders", icon: "Folder", label: "المجلدات" },
    { id: "playlists", icon: "List", label: "قوائم التشغيل" },
    { id: "links", icon: "Link", label: "الروابط والمنصات" },
    { id: "assistant", icon: "Bot", label: "المساعد الذكي" },
    { id: "storage", icon: "HardDrive", label: "التخزين" },
    { id: "settings", icon: "Settings", label: "الإعدادات" },
  ];

  return (
    <>
      {sidebarOpen && (
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          onClick={() => setSidebarOpen(false)}
          className="fixed inset-0 bg-black/60 z-40 lg:hidden"
        />
      )}
      <motion.aside
        initial={false}
        animate={{
          x: sidebarOpen ? 0 : "100%",
          opacity: sidebarOpen ? 1 : 0,
        }}
        className="fixed top-0 right-0 bottom-0 w-72 glass-panel z-50 overflow-y-auto pt-20 pb-6 px-4 lg:static lg:translate-x-0 lg:opacity-100 lg:w-64 lg:pt-6"
        style={{
          borderLeft: "1px solid var(--border-medium)",
        }}
      >
        <div className="mb-6">
          <div className="flex items-center gap-3 mb-1">
            <div
              className="w-10 h-10 rounded-xl flex items-center justify-center font-black text-lg"
              style={{
                background: "linear-gradient(135deg, var(--accent), var(--accent-2))",
              }}
            >
              U
            </div>
            <div>
              <h1 className="text-lg font-black tracking-tight">USE PLAYER</h1>
              <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>
                by Joseph MR
              </p>
            </div>
          </div>
        </div>
        <div className="space-y-1">
          {fullItems.map((item) => {
            const active = currentView === item.id;
            const IconComp = Icon[item.icon];
            return (
              <button
                key={item.id}
                onClick={() => setCurrentView(item.id)}
                className="w-full flex items-center gap-3 px-3 py-2.5 rounded-xl text-sm font-medium no-select btn-press transition-colors"
                style={{
                  background: active ? "color-mix(in srgb, var(--accent) 15%, transparent)" : "transparent",
                  color: active ? "var(--accent)" : "var(--text-secondary)",
                }}
              >
                <IconComp size={18} />
                <span>{item.label}</span>
              </button>
            );
          })}
        </div>
      </motion.aside>
    </>
  );
}
