/**
 * TrailGear v0.4 — Offline PWA Service Worker
 * Network-first for code/HTML (so updates arrive immediately when online),
 * Cache-first for local gear photos and brand logos (instant offline rendering).
 */
const CACHE_NAME = "trailgear-v06-cache-v1";
const APP_SHELL = [
  "./",
  "./index.html",
  "./styles.css",
  "./app.js",
  "./data.js",
  "./brand-logos.js",
  "./webgl-core.js",
  "./3d-scenes.js",
  "./manifest.webmanifest",
  "./js/validation.js",
  "./js/weight.js",
  "./js/storage.js",
  "./js/migration.js",
  "./js/personal-gear.js",
  "./js/packing-list.js",
  "./js/requirements.js",
  "./js/compare.js",
  "./js/export.js",
  "./js/recommendation.js",
  "./js/shared-gear.js",
  "./js/gpx.js",
  "./js/decision.js",
  "./js/lifecycle.js"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(APP_SHELL)).catch(() => {})
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Cache-first for static images/logos
  if (url.pathname.includes("/assets/")) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req).then((resp) => {
          if (resp && resp.status === 200) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy));
          }
          return resp;
        });
      })
    );
    return;
  }

  // Network-first with offline fallback for HTML/JS/CSS
  event.respondWith(
    fetch(req)
      .then((resp) => {
        if (resp && resp.status === 200) {
          const copy = resp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(req, copy));
        }
        return resp;
      })
      .catch(() => caches.match(req))
  );
});
