const CACHE_NAME = "workout-companion-v14.58"; // Full 93-exercise tablet QA fixes: breath summary, modal fit, mode-switch preset reset, 27 phase titles/holds & bulgarian equipment
const STATIC_ASSETS = [
  "./",
  "./index.html",
  "./manifest.json",
  "./favicon.png",
  "./assets/icon-192.png",
  "./assets/icon-512.png",
  "./assets/muscle_map_base.webp"
];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const u of STATIC_ASSETS) {
        try {
          await cache.add(new Request(u, { cache: "reload" }));
        } catch (err) {}
      }
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener("message", (e) => {
  if (!e.data || e.data.type !== "PRECACHE_ASSETS" || !Array.isArray(e.data.urls)) return;
  const urls = e.data.urls
    .filter(u => u && !String(u).includes("/assets/videos/") && !String(u).endsWith(".mp4"))
    .slice(0, 200);
  e.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const u of urls) {
        try {
          const hit = await cache.match(u);
          if (!hit) {
            const resp = await fetch(u);
            if (resp && resp.status === 200) await cache.put(u, resp);
          }
        } catch (err) {}
      }
    })
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys().then((keys) => {
      return Promise.all(
        keys.map((k) => {
          if (k !== CACHE_NAME) return caches.delete(k);
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (e) => {
  if (e.request.method !== "GET") return;
  const url = new URL(e.request.url);

  // Ignore cross-origin API calls or Apps Script requests from SW caching
  if (url.origin !== self.location.origin) {
    return;
  }

  // Videos (MP4): excluded from precache; bypass SW Cache API on HTTP Range (206) requests so playback/looping works reliably
  if (url.pathname.includes("/assets/videos/") || url.pathname.endsWith(".mp4")) {
    if (e.request.headers.has("range")) {
      return;
    }
    e.respondWith(
      fetch(e.request)
        .then((resp) => {
          if (resp && resp.status === 200) {
            const toCache = resp.clone();
            caches.open(CACHE_NAME).then((c) => c.put(e.request, toCache));
          }
          return resp;
        })
        .catch(() => caches.match(e.request))
    );
    return;
  }

  // Stale-while-revalidate for static illustrations & assets (instant load + background freshness)
  if (url.pathname.includes("/assets/") || url.pathname.includes("/data/") || url.pathname.endsWith(".png") || url.pathname.endsWith(".webp")) {
    e.respondWith(
      caches.match(e.request).then((cached) => {
        const fetchPromise = fetch(e.request).then((resp) => {
          if (resp && resp.status === 200) {
            const toCache = resp.clone();
            e.waitUntil(caches.open(CACHE_NAME).then((c) => c.put(e.request, toCache)));
          }
          return resp;
        }).catch(() => cached);
        return cached || fetchPromise;
      })
    );
    return;
  }

  // Network-first with offline cache fallback for app shell / HTML
  e.respondWith(
    fetch(e.request)
      .then((networkResp) => {
        if (networkResp && networkResp.status === 200) {
          const toCache = networkResp.clone();
          caches.open(CACHE_NAME).then((c) => c.put(e.request, toCache));
        }
        return networkResp;
      })
      .catch(() => {
        return caches.match(e.request).then((cached) => {
          if (cached) return cached;
          if (e.request.mode === "navigate") {
            return caches.match("./index.html");
          }
          return Response.error();
        });
      })
  );
});
