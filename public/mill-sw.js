/* Palm Oil Mill — keeps the dashboard pages on the phone so they open with no network.
   Data is NOT cached here (the app keeps it in IndexedDB); only pages + JS/CSS.
   The dashboard layout sends the list of the user's pages: { type: "PRECACHE", urls } */

const VERSION = "mill-v3";

self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("mill-") && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (event) => {
  if (event.data?.type !== "PRECACHE" || !Array.isArray(event.data.urls)) return;
  event.waitUntil(
    caches.open(VERSION).then((c) =>
      Promise.allSettled(
        event.data.urls.map((u) =>
          fetch(u, { credentials: "include" }).then((res) => (res.ok && !res.redirected ? c.put(u, res) : null)),
        ),
      ),
    ),
  );
});

const DASHBOARD = /^\/(owner|admin|production|clerk|operator|quality|cashier|accountant|viewer)(\/|$)/;

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // API + pictures: never cached here

  // JS / CSS / fonts built by Next: cache first (file names change on each deploy)
  if (url.pathname.startsWith("/_next/static/")) {
    event.respondWith(
      caches.match(req).then(
        (hit) =>
          hit ||
          fetch(req).then((res) => {
            if (res.ok) {
              const copy = res.clone();
              caches.open(VERSION).then((c) => c.put(req, copy));
            }
            return res;
          }),
      ),
    );
    return;
  }

  // dashboard pages (+ Next RSC requests): network first, phone copy when offline
  if (DASHBOARD.test(url.pathname)) {
    event.respondWith(
      fetch(req)
        .then((res) => {
          if (res.ok && !res.redirected) {
            const copy = res.clone();
            caches.open(VERSION).then((c) => c.put(req, copy));
          }
          return res;
        })
        .catch(async () => {
          const cache = await caches.open(VERSION);
          const hit = await cache.match(req, { ignoreSearch: true });
          if (hit) return hit;
          if (req.mode === "navigate") {
            const home = "/" + url.pathname.split("/")[1];
            return (await cache.match(home)) || Response.error();
          }
          return Response.error();
        }),
    );
  }
});
