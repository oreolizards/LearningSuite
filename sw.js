// Service worker: lets the games open offline once they've been loaded once.
// Pages are fetched fresh when online (so updates show up) and fall back to the saved copy offline.
var CACHE = "learning-games-v4";
var ASSETS = [
  "./", "index.html", "sight-words.html", "alphabet.html", "prek-counting.html",
  "math-facts.html", "mult-div.html", "spelling.html", "phonics.html", "reading-log.html", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png"
];

self.addEventListener("install", function(e) {
  e.waitUntil(
    caches.open(CACHE).then(function(c) {
      // Add one at a time so a single missing file does not block the install.
      return Promise.all(ASSETS.map(function(a) { return c.add(a).catch(function() {}); }));
    }).then(function() { return self.skipWaiting(); })
  );
});

self.addEventListener("activate", function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(keys.filter(function(k) { return k !== CACHE; }).map(function(k) { return caches.delete(k); }));
    }).then(function() { return self.clients.claim(); })
  );
});

self.addEventListener("fetch", function(e) {
  var req = e.request;
  if (req.method !== "GET") return;
  var url = new URL(req.url);
  if (url.origin !== self.location.origin) return;   // database and photo-reader requests go straight through

  e.respondWith(
    new Promise(function(resolve) {
      var settled = false;
      var timer = setTimeout(function() {
        // Slow connection: show the saved copy if there is one.
        caches.match(req, { ignoreSearch: true }).then(function(hit) { if (hit && !settled) { settled = true; resolve(hit); } });
      }, 4000);
      fetch(req).then(function(res) {
        clearTimeout(timer);
        if (res && res.ok) {
          var copy = res.clone();
          caches.open(CACHE).then(function(c) { c.put(req, copy); });
        }
        if (!settled) { settled = true; resolve(res); }
      }).catch(function() {
        clearTimeout(timer);
        caches.match(req, { ignoreSearch: true }).then(function(hit) {
          if (settled) return;
          settled = true;
          resolve(hit || caches.match("index.html") || Response.error());
        });
      });
    })
  );
});
