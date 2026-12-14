"use client";
import React, { useEffect, useMemo, useState } from "react";
import { useLiveQuery } from "./useLiveQuery";
import { db, formatBytes, formatDuration, type MediaFile, type Playlist } from "@/lib/db";
import { usePlayerStore, type ViewName } from "@/lib/store";
import { MediaCard, PlaylistCard, PlatformLogo } from "./MediaCard";
import { ImportModal } from "./ImportManager";
import { Icon } from "./Icons";
import { motion, AnimatePresence } from "framer-motion";
import ImageViewer from "./ImageViewer";
import PDFViewer from "./PDFViewer";

export function Views() {
  const currentView = usePlayerStore((s) => s.currentView);
  return (
    <div className="flex-1 overflow-y-auto pb-32">
      <div className="max-w-6xl mx-auto p-4 sm:p-6">
        <AnimatePresence mode="wait">
          <motion.div
            key={currentView}
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -10 }}
            transition={{ duration: 0.25 }}
          >
            {currentView === "home" && <HomeView />}
            {currentView === "music" && <TypeView type="audio" title="الموسيقى" icon={<Icon.Music size={22} />} />}
            {currentView === "videos" && <TypeView type="video" title="الفيديوهات" icon={<Icon.Video size={22} />} />}
            {currentView === "photos" && <PhotosView />}
            {currentView === "documents" && <DocumentsView />}
            {currentView === "artists" && <ArtistsView />}
            {currentView === "albums" && <AlbumsView />}
            {currentView === "folders" && <FoldersView />}
            {currentView === "playlists" && <PlaylistsView />}
            {currentView === "links" && <LinksView />}
            {currentView === "assistant" && <AssistantInfoView />}
            {currentView === "storage" && <StorageView />}
            {currentView === "settings" && <SettingsView />}
          </motion.div>
        </AnimatePresence>
      </div>
    </div>
  );
}

/* ------------------------------ HOME ------------------------------ */
function HomeView() {
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const allFiles = useLiveQuery(() =>
    db.files.filter((f) => !f.deleted).toArray(),
    [],
  ) || [];

  const audioFiles = allFiles.filter((f) => f.type === "audio");
  const videoFiles = allFiles.filter((f) => f.type === "video");
  const recent = [...allFiles]
    .sort((a, b) => (b.lastPlayed || b.addedAt) - (a.lastPlayed || a.addedAt))
    .slice(0, 12);

  const filtered = useMemo(() => {
    if (!searchQuery.trim()) return allFiles;
    const q = searchQuery.toLowerCase();
    return allFiles.filter(
      (f) =>
        (f.title || "").toLowerCase().includes(q) ||
        f.name.toLowerCase().includes(q) ||
        (f.artist || "").toLowerCase().includes(q) ||
        (f.album || "").toLowerCase().includes(q)
    );
  }, [allFiles, searchQuery]);

  return (
    <div>
      <Header />
      {searchQuery ? (
        <Section title={`نتائج البحث: "${searchQuery}"`}>
          <Grid files={filtered} />
        </Section>
      ) : (
        <>
          <HeroStats total={allFiles.length} audio={audioFiles.length} video={videoFiles.length} />
          <Section title="المضافة حديثاً">
            <Grid files={recent} />
          </Section>
          <Section title="الموسيقى" actionHref="music" actionLabel="عرض الكل">
            <Grid files={audioFiles.slice(0, 8)} />
          </Section>
          <Section title="الفيديوهات" actionHref="videos" actionLabel="عرض الكل">
            <Grid files={videoFiles.slice(0, 8)} />
          </Section>
        </>
      )}
    </div>
  );
}

function HeroStats({ total, audio, video }: { total: number; audio: number; video: number }) {
  return (
    <div
      className="relative rounded-3xl p-6 sm:p-8 mb-6 overflow-hidden"
      style={{
        background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 30%, #0a0a0f), color-mix(in srgb, var(--accent-2) 30%, #0a0a0f))",
        border: "1px solid var(--border-medium)",
      }}
    >
      <div className="relative z-10">
        <p className="text-sm font-semibold" style={{ color: "var(--accent)" }}>USE PLAYER</p>
        <h1 className="text-3xl sm:text-4xl font-black mt-1">مرحباً بك 👋</h1>
        <p className="text-sm mt-2" style={{ color: "var(--text-secondary)" }}>
          مشغل وسائطك الشامل — يعمل أوفلاين، ويصل لملفاتك مباشرة.
        </p>
        <div className="grid grid-cols-3 gap-3 mt-5">
          <Stat label="إجمالي" value={total} />
          <Stat label="صوت" value={audio} accent />
          <Stat label="فيديو" value={video} accent2 />
        </div>
        <div className="mt-5">
          <ImportModal />
        </div>
      </div>
      <div className="absolute -left-20 -bottom-20 w-64 h-64 rounded-full opacity-20"
        style={{ background: "radial-gradient(circle, var(--accent), transparent 70%)" }} />
      <div className="absolute -right-10 -top-10 w-52 h-52 rounded-full opacity-20"
        style={{ background: "radial-gradient(circle, var(--accent-2), transparent 70%)" }} />
    </div>
  );
}

function Stat({ label, value, accent, accent2 }: { label: string; value: number; accent?: boolean; accent2?: boolean }) {
  return (
    <div className="glass-panel rounded-xl px-3 py-2.5">
      <p className="text-xl font-black" style={{
        color: accent ? "var(--accent)" : accent2 ? "var(--accent-2)" : "var(--text-primary)",
      }}>
        {value}
      </p>
      <p className="text-[11px]" style={{ color: "var(--text-muted)" }}>{label}</p>
    </div>
  );
}

function Section({ title, children, actionHref, actionLabel }: { title: string; children: React.ReactNode; actionHref?: ViewName; actionLabel?: string }) {
  const setCurrentView = usePlayerStore((s) => s.setCurrentView);
  return (
    <section className="mb-8">
      <div className="flex items-center justify-between mb-3">
        <h2 className="text-lg font-black">{title}</h2>
        {actionHref && (
          <button
            onClick={() => setCurrentView(actionHref)}
            className="text-xs font-semibold flex items-center gap-1 btn-press px-2 py-1 rounded-lg"
            style={{ color: "var(--accent)" }}
          >
            {actionLabel} <Icon.ChevronLeft size={14} />
          </button>
        )}
      </div>
      {children}
    </section>
  );
}

function Grid({ files }: { files: MediaFile[] }) {
  const playFile = usePlayerStore((s) => s.playFile);
  if (files.length === 0) {
    return <EmptyState message="لا توجد ملفات هنا بعد. ابدأ بإضافة ملفات أو مجلد." />;
  }
  return (
    <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
      {files.map((f) => (
        <MediaCard
          key={f.id}
          file={f}
          view="grid"
          onClick={() => playFile(f as any, files as any)}
          onAction={(a) => a === "play" && playFile(f as any, files as any)}
        />
      ))}
    </div>
  );
}

function Header() {
  const searchQuery = usePlayerStore((s) => s.searchQuery);
  const setSearchQuery = usePlayerStore((s) => s.setSearchQuery);
  const setSidebarOpen = usePlayerStore((s) => s.setSidebarOpen);
  return (
    <div className="flex items-center gap-3 mb-5">
      <button className="lg:hidden p-2 rounded-xl glass-panel btn-press" onClick={() => setSidebarOpen(true)}>
        <Icon.Menu size={20} />
      </button>
      <div className="flex-1 relative">
        <Icon.Search size={18} className="absolute right-3 top-1/2 -translate-y-1/2" />
        <input
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث عن ملف، فنان، ألبوم..."
          className="w-full py-2.5 pr-10 pl-4 rounded-xl text-sm outline-none"
          style={{
            background: "var(--bg-secondary)",
            border: "1px solid var(--border-subtle)",
            color: "var(--text-primary)",
          }}
        />
      </div>
    </div>
  );
}

/* ------------------------------ TYPE VIEW ------------------------------ */
function TypeView({ type, title, icon }: { type: MediaFile["type"]; title: string; icon: React.ReactNode }) {
  const files = useLiveQuery(
    () => db.files.filter((f) => f.type === type && !f.deleted).toArray(),
    [type]
  ) || [];
  const [view, setView] = useState<"grid" | "list">("grid");
  const playFile = usePlayerStore((s) => s.playFile);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div
            className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
          >
            {icon}
          </div>
          <div>
            <h1 className="text-2xl font-black">{title}</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{files.length} ملف</p>
          </div>
        </div>
        <div className="flex items-center gap-2">
          <ImportModal />
          <div className="flex rounded-lg p-1" style={{ background: "var(--bg-tertiary)" }}>
            <button
              onClick={() => setView("grid")}
              className="p-1.5 rounded btn-press"
              style={{ color: view === "grid" ? "var(--accent)" : "var(--text-secondary)" }}
            >
              <Icon.Grid size={16} />
            </button>
            <button
              onClick={() => setView("list")}
              className="p-1.5 rounded btn-press"
              style={{ color: view === "list" ? "var(--accent)" : "var(--text-secondary)" }}
            >
              <Icon.Columns size={16} />
            </button>
          </div>
        </div>
      </div>

      {files.length === 0 ? (
        <EmptyState message={`لا توجد ملفات ${title} بعد.`} />
      ) : view === "grid" ? (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {files.map((f) => (
            <MediaCard
              key={f.id}
              file={f}
              onClick={() => playFile(f as any, files as any)}
              onAction={(a) => a === "play" && playFile(f as any, files as any)}
            />
          ))}
        </div>
      ) : (
        <div className="rounded-2xl overflow-hidden" style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}>
          {files.map((f, i) => (
            <div key={f.id}>
              <MediaCard
                file={f}
                view="list"
                onClick={() => playFile(f as any, files as any)}
              />
              {i < files.length - 1 && (
                <div className="mx-3 h-px" style={{ background: "var(--border-subtle)" }} />
              )}
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ PHOTOS ------------------------------ */
function PhotosView() {
  const files = useLiveQuery(
    () => db.files.filter((f) => f.type === "image" && !f.deleted).toArray(),
    []
  ) || [];
  const [viewerIndex, setViewerIndex] = useState<number | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg, #10b981, #06b6d4)" }}>
            <Icon.Image size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-black">الصور</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{files.length} صورة</p>
          </div>
        </div>
        <ImportModal />
      </div>
      {files.length === 0 ? (
        <EmptyState message="لا توجد صور بعد." />
      ) : (
        <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-2">
          {files.map((f, i) => (
            <button
              key={f.id}
              onClick={() => setViewerIndex(i)}
              className="aspect-square rounded-xl overflow-hidden hover:opacity-90 btn-press"
            >
              {f.coverUrl ? (
                <img src={f.coverUrl} className="w-full h-full object-cover" />
              ) : (
                <div className="w-full h-full flex items-center justify-center" style={{ background: "var(--bg-tertiary)" }}>
                  <Icon.Image size={24} style={{ color: "var(--text-muted)" } as any} />
                </div>
              )}
            </button>
          ))}
        </div>
      )}
      <AnimatePresence>
        {viewerIndex !== null && (
          <ImageViewer
            files={files}
            index={viewerIndex}
            onClose={() => setViewerIndex(null)}
            onNavigate={setViewerIndex}
          />
        )}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------ DOCUMENTS ------------------------------ */
function DocumentsView() {
  const files = useLiveQuery(
    () => db.files.filter((f) => f.type === "pdf" && !f.deleted).toArray(),
    []
  ) || [];
  const [viewingPdf, setViewingPdf] = useState<MediaFile | null>(null);

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-xl flex items-center justify-center text-white"
            style={{ background: "linear-gradient(135deg, #ef4444, #f59e0b)" }}>
            <Icon.FileText size={20} />
          </div>
          <div>
            <h1 className="text-2xl font-black">المستندات و PDF</h1>
            <p className="text-xs" style={{ color: "var(--text-muted)" }}>{files.length} ملف</p>
          </div>
        </div>
        <ImportModal />
      </div>
      {files.length === 0 ? (
        <EmptyState message="لا توجد ملفات PDF بعد." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {files.map((f) => (
            <MediaCard
              key={f.id}
              file={f}
              onClick={() => setViewingPdf(f)}
              onAction={(a) => a === "play" && setViewingPdf(f)}
            />
          ))}
        </div>
      )}
      <AnimatePresence>
        {viewingPdf && <PDFViewer file={viewingPdf} onClose={() => setViewingPdf(null)} />}
      </AnimatePresence>
    </div>
  );
}

/* ------------------------------ ARTISTS ------------------------------ */
function ArtistsView() {
  const files = useLiveQuery(
    () => db.files.filter((f) => f.type === "audio" && !f.deleted).toArray(),
    []
  ) || [];
  const artists = useMemo(() => {
    const map = new Map<string, MediaFile[]>();
    for (const f of files) {
      const key = f.artist || "غير معروف";
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return Array.from(map.entries()).map(([name, files]) => ({ name, files }));
  }, [files]);
  const playFile = usePlayerStore((s) => s.playFile);

  return (
    <div>
      <h1 className="text-2xl font-black mb-4 flex items-center gap-2">
        <Icon.User size={22} /> الفنانون
      </h1>
      {artists.length === 0 ? (
        <EmptyState message="لا يوجد فنانون بعد." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {artists.map((a) => {
            const cover = a.files.find((f) => f.coverUrl)?.coverUrl;
            return (
              <motion.button
                key={a.name}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => playFile(a.files[0] as any, a.files as any)}
                className="text-center"
              >
                <div
                  className="relative aspect-square rounded-full overflow-hidden mb-2 shadow-lg mx-auto"
                  style={{
                    background: cover ? undefined : "linear-gradient(135deg, var(--accent), var(--accent-2))",
                    maxWidth: 180,
                  }}
                >
                  {cover ? (
                    <img src={cover} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Icon.User size={40} className="text-white/70" />
                    </div>
                  )}
                </div>
                <p className="text-sm font-bold truncate">{a.name}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {a.files.length} أغنية
                </p>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ ALBUMS ------------------------------ */
function AlbumsView() {
  const files = useLiveQuery(
    () => db.files.filter((f) => f.type === "audio" && !f.deleted).toArray(),
    []
  ) || [];
  const albums = useMemo(() => {
    const map = new Map<string, MediaFile[]>();
    for (const f of files) {
      const key = (f.album || "ألبومات منفردة") + "||" + (f.artist || "");
      if (!map.has(key)) map.set(key, []);
      map.get(key)!.push(f);
    }
    return Array.from(map.entries()).map(([k, files]) => {
      const [album, artist] = k.split("||");
      return { name: album, artist, files };
    });
  }, [files]);
  const playFile = usePlayerStore((s) => s.playFile);

  return (
    <div>
      <h1 className="text-2xl font-black mb-4 flex items-center gap-2">
        <Icon.Disc size={22} /> الألبومات
      </h1>
      {albums.length === 0 ? (
        <EmptyState message="لا توجد ألبومات بعد." />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {albums.map((a) => {
            const cover = a.files.find((f) => f.coverUrl)?.coverUrl;
            return (
              <motion.button
                key={a.name + a.artist}
                whileHover={{ y: -4 }}
                whileTap={{ scale: 0.97 }}
                onClick={() => playFile(a.files[0] as any, a.files as any)}
                className="text-start"
              >
                <div
                  className="relative aspect-square rounded-2xl overflow-hidden mb-2 shadow-lg"
                  style={{
                    background: cover
                      ? undefined
                      : "linear-gradient(135deg, var(--accent), var(--accent-2), var(--accent-3))",
                  }}
                >
                  {cover ? (
                    <img src={cover} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center">
                      <Icon.Disc size={40} className="text-white/70" />
                    </div>
                  )}
                </div>
                <p className="text-sm font-bold truncate">{a.name}</p>
                <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>
                  {a.artist} • {a.files.length} أغنية
                </p>
              </motion.button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ FOLDERS ------------------------------ */
function FoldersView() {
  const folders = useLiveQuery(() => db.folders.toArray(), []) || [];
  const setCurrentView = usePlayerStore((s) => s.setCurrentView);
  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Icon.Folder size={22} /> المجلدات
        </h1>
        <ImportModal />
      </div>
      {folders.length === 0 ? (
        <div className="rounded-2xl p-8 text-center" style={{ background: "var(--bg-secondary)" }}>
          <Icon.Folder size={40} className="mx-auto mb-3" style={{ color: "var(--text-muted)" } as any} />
          <p className="text-sm mb-2">لا توجد مجلدات مُضافة بعد.</p>
          <p className="text-xs mb-4" style={{ color: "var(--text-muted)" }}>
            عند إضافة مجلد، سوف يحتفظ USE PLAYER بإذن الوصول المباشر للملفات من مكانها الأصلي (بدون نسخها).
          </p>
        </div>
      ) : (
        <div className="space-y-2">
          {folders.map((f) => (
            <div
              key={f.id}
              className="flex items-center gap-3 p-3 rounded-xl"
              style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}
            >
              <div
                className="w-11 h-11 rounded-lg flex items-center justify-center text-white"
                style={{ background: "linear-gradient(135deg, var(--accent-3), var(--accent))" }}
              >
                <Icon.Folder size={20} />
              </div>
              <div className="flex-1">
                <p className="text-sm font-semibold">{f.name}</p>
                <p className="text-xs" style={{ color: "var(--text-muted)" }}>
                  {f.fileCount} ملف • آخر فحص: {new Date(f.lastScanned).toLocaleDateString("ar-EG")}
                </p>
              </div>
              <button
                onClick={() => setCurrentView("home")}
                className="px-3 py-1.5 rounded-lg text-xs font-semibold btn-press"
                style={{ background: "var(--bg-tertiary)" }}
              >
                تصفح
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ PLAYLISTS ------------------------------ */
function PlaylistsView() {
  const playlists = useLiveQuery(() => db.playlists.toArray(), []) || [];
  const files = useLiveQuery(() => db.files.toArray(), []) || [];
  const playFile = usePlayerStore((s) => s.playFile);
  const [showCreate, setShowCreate] = useState(false);
  const [newName, setNewName] = useState("");

  const createPlaylist = async () => {
    if (!newName.trim()) return;
    const pl: Playlist = {
      name: newName.trim(),
      createdAt: Date.now(),
      updatedAt: Date.now(),
      itemIds: [],
    };
    await db.playlists.add(pl);
    setNewName("");
    setShowCreate(false);
  };

  return (
    <div>
      <div className="flex items-center justify-between mb-4">
        <h1 className="text-2xl font-black flex items-center gap-2">
          <Icon.List size={22} /> قوائم التشغيل
        </h1>
        <button
          onClick={() => setShowCreate(!showCreate)}
          className="btn-press flex items-center gap-1 px-3 py-2 rounded-xl text-sm font-semibold text-white"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
        >
          <Icon.Plus size={16} /> قائمة جديدة
        </button>
      </div>
      {showCreate && (
        <div className="rounded-2xl p-4 mb-4 flex gap-2" style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}>
          <input
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="اسم القائمة..."
            className="flex-1 px-3 py-2 rounded-lg text-sm outline-none"
            style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
            onKeyDown={(e) => e.key === "Enter" && createPlaylist()}
          />
          <button
            onClick={createPlaylist}
            className="px-4 py-2 rounded-lg text-sm font-semibold"
            style={{ background: "var(--accent)", color: "#fff" }}
          >
            إنشاء
          </button>
        </div>
      )}
      {playlists.length === 0 ? (
        <EmptyState message="لا توجد قوائم تشغيل بعد. أنشئ واحدة!" />
      ) : (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
          {playlists.map((pl) => {
            const items = files.filter((f) => pl.itemIds.includes(f.id!));
            return (
              <PlaylistCard
                key={pl.id}
                item={pl as any}
                onClick={() => {
                  if (items.length > 0) playFile(items[0] as any, items as any);
                }}
              />
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ LINKS ------------------------------ */
function LinksView() {
  const links = useLiveQuery(
    () =>
      db.files.filter((f) => !!f.externalUrl && !f.deleted).toArray(),
    []
  ) || [];
  const [url, setUrl] = useState("");
  const playFile = usePlayerStore((s) => s.playFile);

  const addLink = async () => {
    if (!url.trim()) return;
    try {
      const u = new URL(url);
      const host = u.hostname.replace(/^www\./, "");
      let platform: MediaFile["platform"] = "direct";
      let type: MediaFile["type"] = "video";
      if (host.includes("youtube.com") || host.includes("youtu.be")) {
        platform = "youtube";
        type = "video";
      } else if (host.includes("spotify.com")) {
        platform = "spotify";
        type = "audio";
      } else if (host.includes("soundcloud.com")) {
        platform = "soundcloud";
        type = "audio";
      } else if (host.includes("vimeo.com")) {
        platform = "vimeo";
        type = "video";
      } else if (host.includes("tiktok.com")) {
        platform = "tiktok";
        type = "video";
      } else {
        const ext = u.pathname.split(".").pop()?.toLowerCase() || "";
        if (["mp3", "wav", "flac", "m4a"].includes(ext)) type = "audio";
        else if (["mp4", "webm", "mov"].includes(ext)) type = "video";
        else if (ext === "pdf") type = "pdf";
      }
      const file: MediaFile = {
        name: `رابط ${platform} - ${Date.now()}`,
        path: u.toString(),
        type,
        size: 0,
        externalUrl: u.toString(),
        platform,
        addedAt: Date.now(),
        playCount: 0,
      };
      await db.files.add(file);
      setUrl("");
    } catch (e) {
      alert("رابط غير صالح");
    }
  };

  return (
    <div>
      <h1 className="text-2xl font-black mb-4 flex items-center gap-2">
        <Icon.Link size={22} /> الروابط والمنصات
      </h1>
      <div
        className="rounded-2xl p-4 mb-4 flex flex-col sm:flex-row gap-2"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}
      >
        <input
          value={url}
          onChange={(e) => setUrl(e.target.value)}
          placeholder="الصق رابط YouTube / Spotify / SoundCloud / Vimeo / TikTok / MP4 / MP3 / PDF..."
          className="flex-1 px-3 py-2.5 rounded-xl text-sm outline-none"
          style={{ background: "var(--bg-tertiary)", color: "var(--text-primary)" }}
          onKeyDown={(e) => e.key === "Enter" && addLink()}
        />
        <button
          onClick={addLink}
          className="px-4 py-2.5 rounded-xl text-sm font-semibold btn-press text-white"
          style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
        >
          <Icon.Plus size={16} className="inline-block ml-1" />
          إضافة
        </button>
      </div>
      <div className="mb-4 flex flex-wrap gap-3">
        {(["youtube", "spotify", "soundcloud", "vimeo", "tiktok"] as const).map((p) => (
          <div key={p} className="flex items-center gap-2 px-3 py-1.5 rounded-full glass-panel text-xs">
            {PlatformLogo[p] || <Icon.ExternalLink size={14} />}
            <span className="capitalize">{p}</span>
          </div>
        ))}
      </div>
      {links.length === 0 ? (
        <EmptyState message="لا توجد روابط محفوظة." />
      ) : (
        <div className="space-y-1">
          {links.map((l) => (
            <div
              key={l.id}
              className="flex items-center gap-3 p-3 rounded-xl cursor-pointer"
              style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}
              onClick={() => playFile(l as any, links as any)}
            >
              <div
                className="w-10 h-10 rounded-lg flex items-center justify-center"
                style={{ background: "var(--bg-tertiary)" }}
              >
                {l.platform && PlatformLogo[l.platform] ? PlatformLogo[l.platform] : <Icon.Link size={18} />}
              </div>
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold truncate">{l.platform} • {l.type}</p>
                <p className="text-xs truncate" style={{ color: "var(--text-muted)" }}>{l.externalUrl}</p>
              </div>
              <Icon.Play size={18} />
            </div>
          ))}
        </div>
      )}
    </div>
  );
}

/* ------------------------------ ASSISTANT INFO ------------------------------ */
function AssistantInfoView() {
  return (
    <div className="text-center py-8">
      <div
        className="w-20 h-20 mx-auto rounded-full flex items-center justify-center mb-4 animate-float-orb"
        style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
      >
        <Icon.Bot size={40} className="text-white" />
      </div>
      <h1 className="text-2xl font-black mb-2">المساعد الذكي المحلي</h1>
      <p className="text-sm max-w-md mx-auto" style={{ color: "var(--text-secondary)" }}>
        اضغط على الكرة العائدة في الزاوية لفتح الشات. المساعد بيفهم العربية المصرية بكل لهجتها، ويعمل أوفلاين 100%.
      </p>
    </div>
  );
}

/* ------------------------------ STORAGE ------------------------------ */
function StorageView() {
  const [estimate, setEstimate] = useState<{ usage: number; quota: number; persisted: boolean }>({
    usage: 0,
    quota: 0,
    persisted: false,
  });
  const [folders, setFolders] = useState<any[]>([]);
  const [totalFiles, setTotalFiles] = useState(0);

  useEffect(() => {
    async function load() {
      const nav = await import("@/lib/db");
      const est = await nav.getStorageEstimate();
      setEstimate(est);
      const f = await db.folders.toArray();
      setFolders(f);
      const count = await db.files.count();
      setTotalFiles(count);
    }
    load();
  }, []);

  const usagePct = estimate.quota > 0 ? (estimate.usage / estimate.quota) * 100 : 0;

  return (
    <div>
      <h1 className="text-2xl font-black mb-4 flex items-center gap-2">
        <Icon.HardDrive size={22} /> التخزين والصلاحيات
      </h1>
      <div className="grid gap-4 md:grid-cols-2">
        <InfoCard title="حالة التخزين المستمر (Persistent Storage)">
          <div className="flex items-center gap-2 mb-2">
            {estimate.persisted ? (
              <span className="text-green-400 flex items-center gap-1 text-sm"><Icon.Check size={16} /> مُفعّل (بياناتك محمية من مسح المتصفح)</span>
            ) : (
              <span className="text-yellow-400 text-sm">غير مُفعّل. اضغط لطلب التفعيل.</span>
            )}
          </div>
          <button
            onClick={async () => {
              const { requestPersistentStorage } = await import("@/lib/db");
              await requestPersistentStorage();
              const est = await (await import("@/lib/db")).getStorageEstimate();
              setEstimate(est);
            }}
            className="px-3 py-1.5 rounded-lg text-xs font-semibold btn-press"
            style={{ background: "var(--bg-tertiary)" }}
          >
            طلب التفعيل
          </button>
        </InfoCard>

        <InfoCard title="المساحة المستخدمة">
          <p className="text-xs mb-2" style={{ color: "var(--text-secondary)" }}>
            {formatBytes(estimate.usage)} مستخدم من {formatBytes(estimate.quota)}
          </p>
          <div className="h-2 rounded-full overflow-hidden mb-2" style={{ background: "var(--bg-tertiary)" }}>
            <div
              className="h-full rounded-full"
              style={{
                width: `${usagePct}%`,
                background: "linear-gradient(90deg, var(--accent), var(--accent-2))",
              }}
            />
          </div>
          <p className="text-lg font-black">{usagePct.toFixed(1)}%</p>
        </InfoCard>

        <InfoCard title="الملفات المفهرسة">
          <p className="text-3xl font-black">{totalFiles}</p>
          <p className="text-xs" style={{ color: "var(--text-muted)" }}>
            عدد الملفات في قاعدة البيانات المحلية (الملفات نفسها موجودة في مكانها على جهازك، لم يتم نسخها).
          </p>
        </InfoCard>

        <InfoCard title="المجلدات المصرح بها">
          {folders.length === 0 ? (
            <p className="text-sm" style={{ color: "var(--text-muted)" }}>لا توجد مجلدات.</p>
          ) : (
            <ul className="space-y-1 text-sm">
              {folders.map((f) => (
                <li key={f.id} className="flex items-center gap-2">
                  <Icon.Folder size={14} /> {f.name}
                </li>
              ))}
            </ul>
          )}
        </InfoCard>

        <InfoCard title="تنظيف / إدارة" wide>
          <div className="flex flex-wrap gap-2">
            <button
              onClick={async () => {
                if (confirm("مسح كل الكاش؟")) {
                  if ("caches" in window) {
                    const keys = await caches.keys();
                    await Promise.all(keys.map((k) => caches.delete(k)));
                  }
                  alert("تم مسح الكاش. أعد تحميل الصفحة.");
                }
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold btn-press"
              style={{ background: "var(--bg-tertiary)" }}
            >
              مسح كاش التطبيق
            </button>
            <button
              onClick={async () => {
                if (confirm("مسح سجل المساعد الذكي؟")) {
                  await db.aiMessages.clear();
                  alert("تم المسح.");
                }
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold btn-press"
              style={{ background: "var(--bg-tertiary)" }}
            >
              مسح سجل المساعد
            </button>
            <button
              onClick={async () => {
                if (confirm("حذف كل الملفات المفهرسة؟ (لن يتم حذف الملفات الأصلية من جهازك)")) {
                  await db.files.clear();
                  setTotalFiles(0);
                }
              }}
              className="px-3 py-2 rounded-lg text-xs font-semibold btn-press text-red-400"
              style={{ background: "var(--bg-tertiary)" }}
            >
              حذف كل الفهرسة
            </button>
          </div>
        </InfoCard>
      </div>
    </div>
  );
}

function InfoCard({ title, children, wide }: { title: string; children: React.ReactNode; wide?: boolean }) {
  return (
    <div
      className="rounded-2xl p-4"
      style={{
        background: "var(--bg-secondary)",
        border: "1px solid var(--border-subtle)",
        gridColumn: wide ? "1 / -1" : undefined,
      }}
    >
      <h3 className="text-sm font-bold mb-2">{title}</h3>
      {children}
    </div>
  );
}

/* ------------------------------ SETTINGS ------------------------------ */
function SettingsView() {
  const {
    theme, setTheme, colorMix, setColorMix, videoPlayerStyle, setVideoPlayerStyle,
    thinkingMode, setThinkingMode,
  } = usePlayerStore();

  const themes = [
    { id: "default", name: "الافتراضي الداكن" },
    { id: "cyberpunk", name: "سايمبربانك" },
    { id: "glass", name: "زجاجي" },
    { id: "retro", name: "ريترو فينيل" },
    { id: "minimalist", name: "مينيمال فاتح" },
    { id: "oneui", name: "One UI" },
    { id: "neu", name: "نيومورفيك" },
  ] as const;

  const mixes = [
    { id: "violet-pink", label: "بنفسجي-وردي", colors: ["#8b5cf6", "#ec4899"] },
    { id: "cyan-blue", label: "سماوي-أزرق", colors: ["#06b6d4", "#3b82f6"] },
    { id: "orange-red", label: "برتقالي-أحمر", colors: ["#f97316", "#ef4444"] },
    { id: "green-teal", label: "أخضر-زبرجد", colors: ["#10b981", "#14b8a6"] },
    { id: "gold-purple", label: "ذهبي-بنفسجي", colors: ["#eab308", "#a855f7"] },
    { id: "sunset", label: "غروب", colors: ["#f43f5e", "#f59e0b"] },
    { id: "ocean", label: "محيط", colors: ["#0ea5e9", "#6366f1"] },
    { id: "forest", label: "غابة", colors: ["#22c55e", "#0f766e"] },
  ] as const;

  const vpStyles = [
    { id: "modern", name: "حديث", variant: "modern" },
    { id: "classic", name: "كلاسيكي", variant: "classic" },
    { id: "cinema", name: "سينما", variant: "cinema" },
    { id: "minimal", name: "مينيمال", variant: "minimal" },
    { id: "neon", name: "نيون", variant: "neon" },
    { id: "retro", name: "ريترو", variant: "retro" },
  ] as const;

  return (
    <div>
      <h1 className="text-2xl font-black mb-4 flex items-center gap-2">
        <Icon.Settings size={22} /> الإعدادات
      </h1>

      <SettingsGroup title="الثيمات (تغيير شكل الواجهة)" icon={<Icon.Palette size={18} />}>
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-4 gap-3">
          {themes.map((t) => (
            <button
              key={t.id}
              onClick={() => setTheme(t.id as any)}
              className="rounded-xl p-3 btn-press text-start"
              style={{
                background: theme === t.id ? "color-mix(in srgb, var(--accent) 20%, transparent)" : "var(--bg-secondary)",
                border: `1px solid ${theme === t.id ? "var(--accent)" : "var(--border-subtle)"}`,
              }}
            >
              <div
                className={`theme-${t.id} relative rounded-lg h-20 mb-2 overflow-hidden flex items-center justify-center`}
                style={{ background: "var(--bg-tertiary)", border: "1px solid var(--border-subtle)" }}
              >
                <div
                  className="w-12 h-12 rounded-full"
                  style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}
                />
              </div>
              <p className="text-xs font-semibold">{t.name}</p>
            </button>
          ))}
        </div>
      </SettingsGroup>

      <SettingsGroup title="ميكسات الألوان" icon={<Icon.Sliders size={18} />}>
        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {mixes.map((m) => (
            <button
              key={m.id}
              onClick={() => setColorMix(m.id as any)}
              className="rounded-xl p-3 btn-press text-start"
              style={{
                background: colorMix === m.id ? "color-mix(in srgb, var(--accent) 15%, transparent)" : "var(--bg-secondary)",
                border: `1px solid ${colorMix === m.id ? "var(--accent)" : "var(--border-subtle)"}`,
              }}
            >
              <div
                className="h-10 rounded-lg mb-2 flex items-center justify-center"
                style={{ background: `linear-gradient(135deg, ${m.colors[0]}, ${m.colors[1]})` }}
              />
              <p className="text-xs font-semibold">{m.label}</p>
            </button>
          ))}
        </div>
      </SettingsGroup>

      <SettingsGroup title="شكل مشغل الفيديو" icon={<Icon.Video size={18} />}>
        <div className="flex flex-wrap gap-2">
          {vpStyles.map((s) => (
            <button
              key={s.id}
              onClick={() => setVideoPlayerStyle(s as any)}
              className="px-4 py-2 rounded-xl text-sm font-semibold btn-press"
              style={{
                background: videoPlayerStyle.id === s.id ? "var(--accent)" : "var(--bg-tertiary)",
                color: videoPlayerStyle.id === s.id ? "#fff" : "var(--text-primary)",
              }}
            >
              {s.name}
            </button>
          ))}
        </div>
      </SettingsGroup>

      <SettingsGroup title="المساعد الذكي" icon={<Icon.Bot size={18} />}>
        <ToggleRow
          label="وضع التفكير (Thinking)"
          description="يعرض خطوات التحليل قبل تنفيذ الأمر."
          checked={thinkingMode}
          onChange={setThinkingMode}
        />
      </SettingsGroup>

      <SettingsGroup title="عن التطبيق" icon={<Icon.Info size={18} />}>
        <div
          className="rounded-2xl p-5 text-center relative overflow-hidden"
          style={{
            background: "linear-gradient(135deg, color-mix(in srgb, var(--accent) 20%, transparent), color-mix(in srgb, var(--accent-2) 20%, transparent))",
            border: "1px solid var(--border-medium)",
          }}
        >
          <div className="w-16 h-16 mx-auto rounded-2xl flex items-center justify-center mb-3 text-3xl font-black text-white"
            style={{ background: "linear-gradient(135deg, var(--accent), var(--accent-2))" }}>
            U
          </div>
          <h2 className="text-2xl font-black">USE PLAYER</h2>
          <p className="text-sm mt-1" style={{ color: "var(--text-secondary)" }}>
            Ultra-powerful offline media player
          </p>
          <p className="mt-3 text-sm font-bold" style={{ color: "var(--accent)" }}>
            المطور الرسمي: Joseph MR
          </p>
          <div className="flex flex-wrap justify-center gap-2 mt-4 text-[11px]">
            {[
              "Next.js 16", "React 19", "Dexie (IndexedDB)", "Web Audio API",
              "File System Access API", "PDF.js", "Tesseract.js OCR",
              "Framer Motion", "Service Worker / PWA", "Local NLP AI",
              "FFmpeg.wasm (export)", "WebCodecs", "Zustand",
            ].map((t) => (
              <span
                key={t}
                className="px-2 py-1 rounded-full glass-panel"
              >
                {t}
              </span>
            ))}
          </div>
        </div>
      </SettingsGroup>
    </div>
  );
}

function SettingsGroup({ title, icon, children }: { title: string; icon: React.ReactNode; children: React.ReactNode }) {
  return (
    <section className="mb-6">
      <h2 className="text-sm font-bold mb-3 flex items-center gap-2" style={{ color: "var(--text-secondary)" }}>
        {icon} {title}
      </h2>
      <div
        className="rounded-2xl p-4"
        style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}
      >
        {children}
      </div>
    </section>
  );
}

function ToggleRow({
  label, description, checked, onChange,
}: { label: string; description?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className="flex items-center justify-between py-1">
      <div>
        <p className="text-sm font-semibold">{label}</p>
        {description && <p className="text-xs mt-0.5" style={{ color: "var(--text-muted)" }}>{description}</p>}
      </div>
      <button
        onClick={() => onChange(!checked)}
        className="relative w-11 h-6 rounded-full transition-colors"
        style={{ background: checked ? "var(--accent)" : "var(--bg-tertiary)" }}
      >
        <span
          className="absolute top-0.5 w-5 h-5 rounded-full bg-white transition-all"
          style={{ right: checked ? "2px" : "22px" }}
        />
      </button>
    </div>
  );
}

/* ------------------------------ EMPTY ------------------------------ */
function EmptyState({ message }: { message: string }) {
  return (
    <div
      className="rounded-2xl p-10 text-center"
      style={{ background: "var(--bg-secondary)", border: "1px solid var(--border-subtle)" }}
    >
      <Icon.Disc size={40} className="mx-auto mb-3" style={{ color: "var(--text-muted)" } as any} />
      <p className="text-sm" style={{ color: "var(--text-secondary)" }}>{message}</p>
    </div>
  );
}
