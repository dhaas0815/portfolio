/* Service Worker – cached App-Shell + Daten für Offline-Nutzung */
var CACHE = 'portfolio-v1';
var APP_SHELL = [
  './',
  './index.html',
  './css/theme.css',
  './js/main.js',
  './js/store.js',
  './js/constants.js',
  './js/helpers.js',
  './js/api.js',
  './js/auth.js',
  './js/i18n.js',
  './js/theme.js',
  './js/router.js',
  './js/views/core.js',
  './js/views/ppm.js',
  './js/views/org.js',
  './i18n/de.json',
  './i18n/en.json',
  './config.json',
  './data/projects.json',
  './data/activity.json',
  './manifest.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png'
];

self.addEventListener('install', function (e) {
  e.waitUntil(
    caches.open(CACHE).then(function (c) { return c.addAll(APP_SHELL); })
      .then(function () { return self.skipWaiting(); })
  );
});

self.addEventListener('activate', function (e) {
  e.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.filter(function (k) { return k !== CACHE; }).map(function (k) { return caches.delete(k); }));
    }).then(function () { return self.clients.claim(); })
  );
});

self.addEventListener('fetch', function (e) {
  var url = new URL(e.request.url);
  /* GitHub API immer live */
  if (url.hostname === 'api.github.com') return;

  if (e.request.method === 'GET') {
    e.respondWith(
      caches.match(e.request).then(function (cached) {
        var fresh = fetch(e.request).then(function (resp) {
          if (resp.ok && url.origin === location.origin) {
            var clone = resp.clone();
            caches.open(CACHE).then(function (c) { c.put(e.request, clone); });
          }
          return resp;
        }).catch(function () { return cached; });
        return cached || fresh;
      })
    );
  }
});
