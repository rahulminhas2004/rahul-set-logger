// Bump the version when changing any shell asset. Install the whole bundle
// together so a cold offline launch always has both the page and its script.
const PREFIX = "rahul-set-logger-";
const CACHE = PREFIX + "v2";
const ASSETS = ["./index.html", "./app.js", "./manifest.json", "./icon.svg"];
const root = self.registration.scope;
const files = new Set(ASSETS.map(path => new URL(path, root).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(ASSETS.map(path => new Request(new URL(path, root), {cache:"reload"})));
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
  event.respondWith(caches.open(CACHE).then(async cache =>
    (await cache.match(asset)) || fetch(event.request)
  ));
});
