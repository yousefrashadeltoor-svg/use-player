/**
 * USE PLAYER - Advanced Service Worker (YouTube-grade offline PWA)
 * Caches app shell, static assets, fonts, icons. Media files are NOT cached
 * (they're streamed from disk or network).
 */

const CACHE_VERSION = "useplayer-v1.0.0";
const STATIC_CACHE = `${CACHE_VERSION}-static`;
const RUNTIME_CACHE = `${CACHE_VERSION}-runtime`;

const APP_SHELL = [
  "/",
  "/manifest.json",
  "/icon-192.svg",
  "/icon-512.svg",
];

// Install: pre-cache app shell
self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(STATIC_CACHE).then((cache) => cache.addAll(APP_SHELL)).then(() => self.skipWaiting())
  );
});

// Activate: clean old caches
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith("useplayer-") && k !== STATIC_CACHE && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch strategy:
//  - Navigations: network-first, fallback to cached shell (for offline SPA)
//  - Static assets (_next/static, css, js, fonts, icons): stale-while-revalidate
//  - Cross-origin / api / media streams: network only (don't bloat cache)
self.addEventListener("fetch", (event) => {
  const request = event.request;
  const url = new URL(request.url);

  // Only handle GET
  if (request.method !== "GET") return;

  // Navigation: network first, fallback to cached "/"
  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          const clone = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(request, clone));
          return res;
        })
        .catch(() => caches.match("/").then((r) => r || caches.match("/")))
    );
    return;
  }

  // Same-origin static assets: stale-while-revalidate
  if (url.origin === self.location.origin) {
    const isStatic =
      url.pathname.startsWith("/_next/") ||
      url.pathname.startsWith("/static/") ||
      /\.(css|js|woff2?|ttf|otf|svg|png|ico|json)$/i.test(url.pathname);
    if (isStatic) {
      event.respondWith(
        caches.match(request).then((cached) => {
          const fetchPromise = fetch(request)
            .then((res) => {
              if (res && res.status === 200) {
                const clone = res.clone();
                caches.open(RUNTIME_CACHE).then((c) => c.put(request, clone));
              }
              return res;
            })
            .catch(() => cached);
          return cached || fetchPromise;
        })
      );
      return;
    }
  }

  // Everything else: try network, fall back to cache
  event.respondWith(
    fetch(request)
      .then((res) => {
        if (res && res.status === 200 && request.method === "GET") {
          const clone = res.clone();
          caches.open(RUNTIME_CACHE).then((c) => c.put(request, clone));
        }
        return res;
      })
      .catch(() => caches.match(request))
  );
});

// Message handler for cache/skip waiting
self.addEventListener("message", (event) => {
  if (event.data?.type === "SKIP_WAITING") self.skipWaiting();
  if (event.data?.type === "GET_VERSION") {
    event.source?.postMessage?.({ type: "VERSION", version: CACHE_VERSION });
  }
  if (event.data?.type === "CLEAR_CACHES") {
    event.waitUntil(
      caches.keys().then((keys) => Promise.all(keys.map((k) => caches.delete(k)))).then(() => {
        event.source?.postMessage?.({ type: "CACHES_CLEARED" });
      })
    );
  }
});
