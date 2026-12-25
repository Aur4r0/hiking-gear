// 版本与 index.html 中的静态资源保持一致。不同部署路径分别管理缓存。
const VERSION = "0.7.0";
const SCOPE = self.registration.scope;
const PREFIX = "trailgear:" + SCOPE + ":shell:";
const CACHE_NAME = PREFIX + VERSION;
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
].map(path => new URL(/\.(js|css)$/.test(path) ? path + "?v=" + VERSION : path, SCOPE).href);

async function cacheShell() {
  const cache = await caches.open(CACHE_NAME);
  await cache.addAll(APP_SHELL.map(url => new Request(url, { cache: "reload" })));
}

self.addEventListener("install", event => {
  event.waitUntil(cacheShell().then(() => self.skipWaiting()));
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key === "trailgear-v06-cache-v1" || (key.startsWith(PREFIX) && key !== CACHE_NAME)) {
        await caches.delete(key);
      }
    }
    await self.clients.claim();
  })());
});

self.addEventListener("message", event => {
  if (event.data?.type !== "check-shell") return;
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(CACHE_NAME);
      const entries = new Set((await cache.keys()).map(req => req.url));
      const complete = APP_SHELL.every(url => entries.has(url));
      if (!complete && event.data.retry) await cacheShell();
      event.ports[0].postMessage({ version: VERSION, ready: complete || event.data.retry });
    } catch {
      event.ports[0].postMessage({ ready: false });
    }
  })());
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET" || !req.url.startsWith(SCOPE)) return;
  const image = req.url.startsWith(SCOPE + "assets/");
  const key = req.mode === "navigate" ? req.url.split("?")[0] : req.url;
  if (!image && !APP_SHELL.includes(key)) return;
  // 不用网络上的单个新文件覆盖已安装版本，避免升级失败时混用两版脚本。
  event.respondWith((async () => {
    const cache = await caches.open(CACHE_NAME);
    const cached = await cache.match(key);
    if (cached) return cached;
    const response = await fetch(req);
    if (image && response.ok) await cache.put(req, response.clone()).catch(() => {});
    return response;
  })());
});
