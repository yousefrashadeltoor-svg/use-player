# 🎵 USE PLAYER — by Joseph MR

**Ultra-powerful offline-first PWA media player** for Music, Video, Photos, PDF, and OCR, with a built-in Local AI Assistant (Egyptian Arabic dialect).

![USE PLAYER](public/icon-512.svg)

## ✨ Features

- 🎶 **Music Player** — Spotify-style full-screen player, rotating vinyl disc, Web Audio visualizer, 10-band Equalizer, presets, playback speed, sleep timer, Media Session API for background/lock-screen controls
- 🎬 **Video Player** — Gestures (seek-horizontal / volume-right / brightness-left), double-tap seek with cumulative feedback, draggable mini PiP, fullscreen, multiple player styles
- 🖼️ **Image Viewer** — 15+ filters with live thumbnails, zoom, rotate, export edited JPG
- 📄 **PDF Viewer** — Ultra-HD rendering via PDF.js with devicePixelRatio, selectable text layer, zoom, page jump, Tesseract.js OCR for Arabic + English
- 🤖 **Local AI Assistant** — Fully offline NLP that masters Egyptian Arabic slang (حط، شيل، رجع، يسطا، يعم، فاهم؟), multi-turn context, Thinking mode, disambiguation
- 📂 **File System Access API** — Direct access to local files/folders without copying to IDB (prevents memory crashes / Aw Snap!)
- 💾 **IndexedDB (Dexie) + OPFS** — Metadata storage only; persistent storage permission
- 📱 **PWA** — Service Worker (App Shell caching), installable on all platforms, offline-first
- 🎨 **7 Themes** (Default dark, Cyberpunk, Glass, Retro Vinyl, Minimalist, One UI, Neumorphism) + 8 color mixes with live mini-previews
- 📋 **Playlists** — Create, duplicate, reorder; artists/albums auto-grouped
- 🔗 **External Links** — YouTube, Spotify, SoundCloud, Vimeo, TikTok with brand logos; direct MP4/MP3/PDF URLs
- ⚠️ **Numeric Error Telemetry** — Every issue logged with unique code (ERR-xxxx), copy and send to AI for diagnosis
- 📊 **Storage Dashboard** — Shows usage, persistent storage status, folder permissions, cleanup tools

## 🛠️ Tech Stack

- Next.js 16 (App Router)
- React 19
- Zustand (state)
- Dexie (IndexedDB)
- Framer Motion (animations)
- PDF.js (PDF rendering)
- Tesseract.js (OCR)
- music-metadata (audio metadata)
- Web Audio API (visualizer + EQ)
- File System Access API
- Service Worker

## 🚀 Develop

```bash
npm install
npm run dev
```

## 📦 Build (static export for GitHub Pages)

```bash
npm run build
# output in ./out
```

## 🧑‍💻 Developer

**Joseph MR**

## 📝 License

MIT
