/* 電波がないときも開けるように、ページを控えておく。つながるときは必ず新しいほうを使う。 */
const CACHE = 'afk-dev-59';
const FILES = ['./', 'css/style.css', 'js/lang.js', 'js/data.js', 'js/ids.js', 'js/meta.js', 'js/brain.js', 'js/charms.js', 'js/card.js', 'art/title.webp', 'fonts/seed-400.woff2', 'fonts/seed-700.woff2', 'fonts/seed-800.woff2', 'js/log.js', 'js/auto.js', 'js/raise.js', 'js/help.js', 'js/terms.js', 'js/shot.js', 'js/faces.js', 'js/looks.js', 'js/scan.js', 'js/sets.js', 'js/share.js', 'js/keep.js', 'js/info.js', 'js/skills.js', 'js/trial.js', 'js/hub.js', 'js/heroes.js', 'js/place.js', 'js/eg.js', 'js/ult.js', 'js/film.js', 'js/shrink.js', 'js/group.js', 'js/stage.js', 'js/foeshot.js', 'js/app.js', 'js/tour.js', 'manifest.webmanifest', 'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
self.addEventListener('install', e => e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES)).then(() => self.skipWaiting())));
self.addEventListener('activate', e => e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k.startsWith('afk-dev-') && k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin || !u.pathname.startsWith(new URL('./', location).pathname)) return;
  e.respondWith(fetch(e.request, { cache: 'no-cache' }).then(r => {
    if (r.ok) { const copy = r.clone(); e.waitUntil(caches.open(CACHE).then(c => c.put(e.request, copy))); }
    return r;
  }).catch(() => caches.match(e.request, { ignoreSearch: true }).then(r => r || (e.request.mode === 'navigate' ? caches.match('./') : Response.error()))));
});
