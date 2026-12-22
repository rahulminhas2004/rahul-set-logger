// Bump the version when changing cached asset paths. Network-first ensures online
// users get fresh updates on the first open while offline launches fall back to cache.
const PREFIX = "rahul-set-logger-";
const CACHE = PREFIX + "v3";
const ASSETS = [
  "./index.html",
  "./app.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];
const root = self.registration.scope;
const files = new Set(ASSETS.map(path => new URL(path, root).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(new URL(path, root), { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith(PREFIX) && name !== CACHE)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  const url = new URL(event.request.url);
  url.search = "";
  const asset = url.href === root ? new URL("./index.html", root).href : url.href;
  if (!files.has(asset)) return;
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    try {
      const fresh = await fetch(new Request(asset, { cache: "no-cache" }));
      if (fresh && fresh.ok) {
        await cache.put(asset, fresh.clone());
        return fresh;
      }
    } catch (_) {
      // Offline or transient failure: fall back to cached shell asset below.
    }
    const cached = await cache.match(asset);
    if (cached) return cached;
    return fetch(event.request);
  })());
});
