/* Crushing app — opens offline, always tries the network first */
var C = 'crushing-3';
var PRE = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];
self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(C).then(function (k) {
    return Promise.all(PRE.map(function (u) {
      return k.add(new Request(u, {cache: 'reload'})).catch(function () {});
    }));
  }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (n) { return n === C ? null : caches.delete(n); }));
  }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  e.respondWith(
    fetch(e.request).then(function (r) {
      if (r && r.ok) { var c = r.clone(); caches.open(C).then(function (k) { k.put(e.request, c); }); }
      return r;
    }).catch(function () {
      return caches.match(e.request, {ignoreSearch: true}).then(function (m) {
        if (m) return m;
        if (e.request.mode === 'navigate') {
          return caches.match('./index.html').then(function (x) { return x || caches.match('./'); });
        }
        return undefined;
      });
    })
  );
});
