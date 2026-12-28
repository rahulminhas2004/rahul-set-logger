// The app always opens from the saved copy, so a weak gym signal can never hold
// it up. Each open then checks for a newer copy in the background and tells the
// page when one is ready. Bump the version when the list of assets changes.
const PREFIX = "rahul-set-logger-";
const CACHE = PREFIX + "v12";
const MEDIA_CACHE = PREFIX + "3d-v2.0.0";
const MEDIA_PREFIXES = [
  "https://cdn.jsdelivr.net/gh/cihataykas/talktofit-3d-exercises@v2.0.0/data/",
  "https://cdn.jsdelivr.net/npm/three@0.188.0/"
];
const ASSETS = [
  "./index.html",
  "./app.js",
  "./form3d.js",
  "./manifest.json",
  "./icon.svg",
  "./icon-180.png",
  "./icon-192.png",
  "./icon-512.png"
];
const CHECK_DELAY_MS = 1500;
const CHECK_TIMEOUT_MS = 30000;
const root = self.registration.scope;
const urls = ASSETS.map(path => new URL(path, root).href);
const files = new Set(urls);

async function announceUpdate() {
  const pages = await self.clients.matchAll({ type: "window" });
  pages.forEach(page => page.postMessage({ type: "update-ready" }));
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE);
    await cache.addAll(urls.map(url => new Request(url, { cache: "reload" })));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const old = (await caches.keys()).filter(name => name.startsWith(PREFIX) && name !== CACHE && name !== MEDIA_CACHE);
    await Promise.all(old.map(name => caches.delete(name)));
    await self.clients.claim();
    // Up to v4 the page came from the network, so it is already current.
    if (old.some(name => !/v[1-4]$/.test(name))) await announceUpdate();
  })());
});

function sameBytes(a, b) {
  if (a.byteLength !== b.byteLength) return false;
  const x = new Uint8Array(a), y = new Uint8Array(b);
  return x.every((byte, i) => byte === y[i]);
}

// Replace the saved copy only when every file arrived, so the page and its
// script always come from the same version.
async function refresh() {
  const cache = await caches.open(CACHE);
  const signal = AbortSignal.timeout(CHECK_TIMEOUT_MS);
  const fresh = await Promise.all(urls.map(url => fetch(url, { cache: "no-cache", signal })));
  if (fresh.some(response => !response.ok)) return;
  const changed = (await Promise.all(urls.map(async (url, i) => {
    const saved = await cache.match(url);
    return !saved || !sameBytes(await saved.arrayBuffer(), await fresh[i].clone().arrayBuffer());
  }))).some(Boolean);
  if (!changed) return;
  await Promise.all(urls.map((url, i) => cache.put(url, fresh[i])));
  await announceUpdate();
}

let checking = null;
function checkForUpdate() {
  // The delay lets the page load its script from the copy it started with.
  checking = checking || new Promise(resolve => setTimeout(resolve, CHECK_DELAY_MS))
    .then(refresh)
    .catch(() => {})
    .finally(() => { checking = null; });
  return checking;
}

self.addEventListener("fetch", event => {
  if (event.request.method !== "GET") return;
  if (MEDIA_PREFIXES.some(prefix => event.request.url.startsWith(prefix))) {
    event.respondWith((async () => {
      const cache = await caches.open(MEDIA_CACHE);
      const saved = await cache.match(event.request);
      if (saved) return saved;
      const response = await fetch(event.request);
      if (response && response.ok) cache.put(event.request, response.clone()).catch(() => {});
      return response;
    })());
    return;
  }
  const url = new URL(event.request.url);
  url.search = "";
  url.hash = "";
  const asset = url.href === root ? new URL("./index.html", root).href : url.href;
  if (!files.has(asset)) return;
  if (event.request.mode === "navigate") event.waitUntil(checkForUpdate());
  event.respondWith((async () => {
    const saved = await (await caches.open(CACHE)).match(asset);
    return saved || fetch(event.request);
  })());
});
