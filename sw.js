/* ribattseke.co.za — cache-control service worker v20261202 */
var CACHE_VERSION = 'v20261202';

self.addEventListener('install', function(e) {
  self.skipWaiting();
});

self.addEventListener('activate', function(e) {
  e.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys.filter(function(k) { return k !== CACHE_VERSION; })
            .map(function(k) { return caches.delete(k); })
      );
    }).then(function() { return self.clients.claim(); })
  );
});

/* Network-first for HTML; cache-first not used — always fetch fresh */
self.addEventListener('fetch', function(e) {
  var url = e.request.url;
  /* Only intercept same-origin requests */
  if (!url.startsWith(self.location.origin)) return;
  /* For HTML pages and tab files: always network, fall back to cache */
  if (e.request.mode === 'navigate' || url.indexOf('.html') !== -1) {
    e.respondWith(
      fetch(e.request).then(function(res) {
        var clone = res.clone();
        caches.open(CACHE_VERSION).then(function(c) { c.put(e.request, clone); });
        return res;
      }).catch(function() {
        return caches.match(e.request);
      })
    );
  }
});
