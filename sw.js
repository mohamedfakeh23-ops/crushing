/* Crushing app — the network always wins for the app shell; the cache is only the offline fallback.
   Bump CACHE on every build so an old cache can never serve an old index.html. */
var CACHE = 'crushing-2027-01-02-v426';
var SHELL = ['./', './index.html', './manifest.json', './icon-192.png', './icon-512.png', './icon-maskable-512.png', './apple-touch-icon.png'];

self.addEventListener('install', function (e) {
  self.skipWaiting();
  e.waitUntil(caches.open(CACHE).then(function (k) {
    return Promise.all(SHELL.map(function (u) {
      return k.add(new Request(u, {cache: 'reload'})).catch(function () {});
    }));
  }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) {
    return Promise.all(ks.map(function (n) {
      if (n === CACHE || n === 'cc-push') return null;   /* keep the last push record */
      return caches.delete(n);
    }));
  }).then(function () { return self.clients.claim(); }));
});

function isShell(req, url) {
  if (req.mode === 'navigate') return true;
  return /\/$|\/index\.html$/.test(url.pathname);
}

self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  var req = e.request, url;
  try { url = new URL(req.url); } catch (x) { return; }
  if (url.origin !== self.location.origin) return;      /* Drive, GitHub, the worker and ntfy are never cached */
  var shell = isShell(req, url);
  var target = req.url;
  if (shell) target += (target.indexOf('?') < 0 ? '?' : '&') + '_sw=' + Date.now();  /* no stale CDN copy */
  var net = shell
    ? fetch(target, {cache: 'no-store', credentials: 'same-origin'})
    : fetch(req);
  e.respondWith(net.then(function (r) {
    if (r && r.ok) {
      var c = r.clone();
      caches.open(CACHE).then(function (k) {
        k.put(shell ? './index.html' : req, c);
      }).catch(function () {});
    }
    return r;
  }).catch(function () {
    return caches.match(req, {ignoreSearch: true}).then(function (m) {
      if (m) return m;
      if (shell) return caches.match('./index.html', {ignoreSearch: true}).then(function (x) { return x || caches.match('./'); });
      return undefined;
    });
  }));
});

self.addEventListener('push', function (e) {
  var d = {title: 'تكسير جديد', body: '', url: './'};
  try {
    var j = e.data ? e.data.json() : null;
    if (j && j.title) { d.title = j.title; d.body = j.body || ''; d.url = j.url || './'; }
    else if (e.data) d.body = e.data.text() || '';
  } catch (x) {
    try { d.body = e.data ? e.data.text() : ''; } catch (y) {}
  }
  try{
    e.waitUntil(caches.open('cc-push').then(function(c){
      return c.put('./__lastpush', new Response(JSON.stringify({title:d.title,body:d.body,at:Date.now()}),{headers:{'Content-Type':'application/json'}}));
    }).catch(function(){}));
  }catch(x){}
  e.waitUntil(self.registration.showNotification(d.title, {
    body: d.body, icon: './icon-192.png', badge: './icon-192.png', dir: 'rtl', lang: 'ar',
    tag: 'crushing-' + Date.now(), renotify: true, data: {url: d.url || './'}
  }));
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || './';
  e.waitUntil(self.clients.matchAll({type: 'window', includeUncontrolled: true}).then(function (list) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].url && list[i].url.indexOf('crushing') >= 0) return list[i].focus();
    }
    return self.clients.openWindow(url);
  }));
});
