/* KWSMUN 7.0 delegate portal service worker.
 * Goal: the gate pass keeps opening when the campus Wi-Fi drops.
 * - Portal pages: network first, fall back to the last copy seen on this phone.
 * - Gate pass image, scripts, icons: served from cache once fetched.
 * - Nothing else is cached; the cache is wiped on sign-out and on the login page,
 *   so a shared phone never shows the previous delegate's pass.
 */
const CACHE = "kwsmun-portal-v3";

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((key) => key.startsWith("kwsmun-portal") && key !== CACHE).map((key) => caches.delete(key))),
    ).then(() => self.clients.claim()),
  );
});

const OFFLINE_HTML = `<!doctype html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Offline</title><body style="font-family:system-ui;background:#0A0B0E;color:#fff;display:grid;place-items:center;min-height:100vh;margin:0;text-align:center;padding:24px">
<div><h1 style="font-size:20px">You are offline</h1><p style="color:#9FB3D1">Open the portal once while on the campus Wi-Fi and your gate pass will be saved on this phone.</p></div>`;

// Sent by the portal after sign-in: keep a copy of every tab and what it needs
// to run, not only the screens the delegate happens to open before losing Wi-Fi.
// The committee screen is left out: a roll call must never be taken from a saved copy.
const PORTAL_PAGES = ["/portal", "/portal/meals", "/portal/schedule", "/portal/hostel", "/portal/resources"];

async function precache() {
  const cache = await caches.open(CACHE);
  const assets = new Set(["/icons/icon-192.png"]);
  for (const page of PORTAL_PAGES) {
    try {
      const response = await fetch(page, { credentials: "same-origin" });
      if (!response.ok || response.redirected) continue;
      const html = await response.clone().text();
      await cache.put(page, response);
      // Route folders such as "(app)" appear in these paths, and the page data
      // lists some files without the "/_next/" prefix.
      for (const match of html.matchAll(/(?:\/_next\/)?static\/(?:chunks|css|media)\/[^"'\\\s<>?]+\.(?:js|css|woff2)/g)) {
        assets.add(match[0].startsWith("/") ? match[0] : `/_next/${match[0]}`);
      }
      for (const match of html.matchAll(/\/api\/passes\/[A-Za-z0-9-]+/g)) assets.add(match[0]);
    } catch {
      return; // offline: keep what is already saved
    }
  }
  await Promise.all(
    [...assets].map(async (url) => {
      if (url.startsWith("/_next/static/") && (await cache.match(url, { ignoreVary: true }))) return;
      try {
        const response = await fetch(url);
        if (response.ok) await cache.put(url, response);
      } catch {
        /* try again next time */
      }
    }),
  );
}

self.addEventListener("message", (event) => {
  if (event.data === "precache") event.waitUntil(precache());
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  // A fresh login screen means a different person may be using this phone.
  if (url.pathname === "/portal/login") {
    event.waitUntil(caches.delete(CACHE));
    return;
  }

  const cacheable =
    url.pathname.startsWith("/_next/static/") ||
    url.pathname.startsWith("/icons/") ||
    /^\/api\/passes\/[A-Za-z0-9-]+$/.test(url.pathname);
  const isPortalPage =
    request.mode === "navigate" &&
    url.pathname.startsWith("/portal") &&
    url.pathname !== "/portal/committee";

  if (isPortalPage) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response.ok && !response.redirected) {
            const copy = response.clone();
            caches.open(CACHE).then((cache) => cache.put(request, copy));
          }
          return response;
        })
        .catch(async () => {
          const cache = await caches.open(CACHE);
          return (
            (await cache.match(request, { ignoreVary: true })) ||
            (await cache.match(url.pathname, { ignoreVary: true })) ||
            (await cache.match("/portal", { ignoreVary: true })) ||
            new Response(OFFLINE_HTML, { headers: { "Content-Type": "text/html; charset=utf-8" }, status: 503 })
          );
        }),
    );
    return;
  }

  if (cacheable) {
    event.respondWith(
      caches.open(CACHE).then(async (cache) => {
        const cached = await cache.match(request, { ignoreVary: true });
        const refresh = fetch(request)
          .then((response) => {
            if (response.ok) cache.put(request, response.clone());
            return response;
          })
          .catch(() => cached);
        return cached || refresh;
      }),
    );
  }
});
