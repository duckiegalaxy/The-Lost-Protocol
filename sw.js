/*
 * Module: Progressive Web App Service Worker
 * Caches the static application shell during install, deletes outdated cache
 * generations on activation, serves HTML navigations network first with
 * offline fallback, and serves cached scripts and styles with revalidation.
 */

const CACHE = 'tlp-2026-12-28-ui-v83';
const CDN = /^https:\/\/(fonts\.googleapis\.com|fonts\.gstatic\.com|cdn\.jsdelivr\.net)\//;
const SHELL = [
  'index.html', 'webgame.html', 'bonus.html', 'auth.html', 'parent.html',
  'leaderboard.html', 'friends.html', 'admin.html', 'privacy.html', 'progress.html',
  'tutor.html', 'placement.html', 'history.html', 'archives.html', 'archives-02.html', 'archives-03.html', 'archives-04.html', 'archives-05.html', 
  'archives-06.html', 'archives-07.html', 'archives-08.html', 'archives-09.html', 'goblet.html', 'escape.html',
  'manifest.webmanifest',
  'css/style.css',
  'css/premium.css', 'css/facility.css', 'css/immersive.css', 'css/tlp-guide.css', 'css/play.css',
  'css/pages/game-layout.css', 'css/pages/protocol-plus.css', 'css/pages/about-us.css',
  'css/pages/archives.css', 'css/pages/history.css',
  'css/pages/admin.css', 'css/pages/auth.css', 'css/pages/placement.css', 'css/pages/bonus.css',
  'css/pages/friends.css', 'css/pages/home.css', 'css/pages/chat.css',
  'css/pages/tutor.css', 'css/pages/goblet.css',
  'css/pages/leaderboard.css', 'css/pages/parent.css', 'css/pages/webgame.css',
  'css/pages/explainers.css', 'css/pages/privacy.css', 'css/pages/progress.css', 'css/pages/wheel.css',
  'js/config.js', 'js/explainers.js', 'js/music.js', 'js/password.js',
  'js/script.js', 'js/story.js', 'js/streak.js', 'js/theme.js', 'js/tlp-auth.js',
  'js/tlp-common.js', 'js/tlp-presence.js', 'js/tlp-live.js', 'js/tlp-chat.js', 'js/tlp-arabic.js', 'js/tlp-avatar.js', 'js/tlp-economy.js',
  'js/tlp-voice.js', 'js/tlp-mic.js', 'js/tlp-guide.js', 'js/tlp-jr.js', 'js/tlp-dock.js', 'js/ar/site.js', 'js/ar/archives.js', 'js/ar/history.js', 'js/ar/tutor.js',
  'js/tlp-lifeline.js', 'js/tlp-coach.js', 'js/tlp-arena.js', 'js/tlp-look.js', 'js/tlp-background.js', 'js/tlp-wotd.js', 'js/tlp-extras.js',
  'js/vendor/qrcode.js', 'js/vendor/supabase.js', 'js/vendor/three.module.min.js', 'js/tlp-3d.js',
  'js/pages/admin.js', 'js/pages/auth.js', 'js/pages/placement.js', 'js/pages/bonus.js',
  'js/pages/friends.js', 'js/pages/leaderboard.js',
  'js/pages/parent.js', 'js/pages/progress.js', 'js/pages/webgame.js', 'js/pages/live-match.js',
  'js/pages/tutor.js', 'js/pages/archives.js', 'js/pages/history.js', 'js/tlp-seeded.js',
  'js/goblet-core.js', 'js/pages/goblet.js', 'js/pages/goblet-3d.js', 'js/escape-core.js', 'js/escape-ai.js', 'js/escape-rooms.js', 'js/pages/escape-cast.js', 'js/pages/escape-films.js', 'js/escape-daily.js', 'js/escape-script.js', 'js/escape-music.js', 'js/escape-words.js', 'js/pages/escape.js', 'css/pages/escape.css',
  'assets/history/era-1950s.svg', 'assets/history/era-ai.svg', 'assets/history/era-classic.svg', 'assets/history/era-mobile.svg', 'assets/history/era-origin.svg', 'assets/history/era-web.svg',
  'assets/brand/icon.svg', 'assets/brand/icon-192.png',
  'assets/brand/icon-512.png', 'assets/brand/maskable-512.png',
  'assets/brand/apple-touch-icon.png', 'assets/brand/favicon-32.png',
  'assets/brand/favicon-16.png'
];

self.addEventListener('install', (e) => {
  // Pages ask for "file.js?v=5", so the exact addresses are read from the pages themselves.
  e.waitUntil((async () => {
    const c = await caches.open(CACHE), pages = SHELL.filter((u) => u.endsWith('.html')), found = new Set();
    await c.addAll(pages);
    for (const u of pages) {
      const html = await (await c.match(u)).text();
      for (const m of html.matchAll(/(?:src|href)="((?:js|css)\/[^"]+\?v=\d+)"/g)) found.add(m[1]);
    }
    const plain = new Set([...found].map((u) => u.split('?')[0]));
    await c.addAll(SHELL.filter((u) => !pages.includes(u) && !plain.has(u)).concat([...found]));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// Cache successful same origin or CDN responses inside the active cache bucket.
function put(req, res) {
  if (res && (res.ok || res.type === 'opaque')) {
    const copy = res.clone();
    caches.open(CACHE).then((c) => c.put(req, copy)).catch(() => {});
  }
  return res;
}

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  if (CDN.test(req.url)) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((res) => put(req, res)).catch(() => hit);
        return hit || net;
      })
    );
    return;
  }
  if (url.origin !== location.origin) return;

  if (req.mode === 'navigate') {
    // The newest page wins when it answers quickly; a slow connection gets the saved one at once.
    const net = fetch(req).then((res) => put(req, res));
    const saved = () => caches.match(req, { ignoreSearch: true });
    e.waitUntil(net.catch(() => {}));
    e.respondWith(Promise.race([
      net.catch(() => saved().then((hit) => hit || caches.match('index.html'))),
      new Promise((done) => setTimeout(() => saved().then((hit) => { if (hit) done(hit); }), 2500))
    ]));
    return;
  }

  e.respondWith(
    caches.match(req).then((hit) => {
      // A numbered file never changes, so a saved copy needs no second download.
      if (hit && url.searchParams.has('v')) return hit;
      const net = fetch(req).then((res) => put(req, res)).catch(() => hit || caches.match(req, { ignoreSearch: true }).then((old) => old || Response.error()));
      return hit || net;
    })
  );
});
