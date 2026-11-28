/* 猫猫夜灯 · 离线缓存
   只在 HTTPS 或 localhost 下生效；局域网 HTTP 访问时浏览器会自动跳过。 */
const CACHE = "cat-nightlight-2026-11-29-6";
const ASSETS = [
  "./",
  "./index.html",
  "./css/style.css?v=20261129-6",
  "./js/app.js?v=20261129-6",
  "./manifest.webmanifest",
  "./assets/fonts/ZCOOLKuaiLe-subset.ttf",
  "./assets/fonts/LXGWWenKai-subset.ttf",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/icon-maskable-512.png",
  "./assets/cats/skin-orange.png",
  "./assets/cats/skin-calico.png",
  "./assets/cats/skin-tabby.png",
  "./assets/cats/skin-cow.png",
  "./assets/cats/skin-sesame.png",
  "./assets/cats/skin-white.png",
  "./assets/cats/skin-blue.png",
  "./assets/cats/skin-silver.png",
  "./assets/cats/skin-ragdoll.png",
  "./assets/cats/action-sit.png",
  "./assets/cats/action-groom.png",
  "./assets/cats/action-wave.png",
  "./assets/cats/action-belly.png",
  "./assets/cats/action-cheer.png",
  "./assets/cats/action-look.png",
  "./assets/cats/action-fish.png",
  "./assets/cats/action-ball.png",
  "./assets/audio/rain-loop.m4a",
  "./assets/audio/day-loop.m4a",
  "./assets/audio/gramophone.m4a"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key !== CACHE).map((key) => caches.delete(key)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (url.pathname.endsWith("/version.json")) {
    event.respondWith(
      fetch(request, { cache: "no-store" }).catch(
        () => new Response(JSON.stringify({ version: "" }), {
          headers: { "Content-Type": "application/json" }
        })
      )
    );
    return;
  }

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((response) => {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
          return response;
        })
        .catch(() => caches.match("./index.html"))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      if (cached) return cached;
      return fetch(request).then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      });
    })
  );
});
