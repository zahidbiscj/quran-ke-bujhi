// the game alone: kept whole on the phone, so it opens and plays without a network.
// VER is a hash of the files, written by ver.mjs; run it before publishing a change.
const PRE = 'astg-', VER = '6fe0347bd7', FILES = ['./', 'game.js', 'voice.js', 'net.bin', 'scene.js', 'sound.js', 'names.js', 'board.js', 'worklet.js', 'three.min.js', 'ar.woff2', 'hs5.woff2', 'hs7.woff2', 'manifest.webmanifest', 'icon-192.png', 'icon-180.png', 'icon-512.png', 'pano.webp', 'trees.webp', 'ground.webp', 'stone.webp', 'fall.webp'];
addEventListener('install', e => e.waitUntil(caches.open(PRE + VER).then(c => Promise.all(FILES.map(async f => { const r = await fetch(f, { cache: 'no-cache' }); if (!r.ok) throw Error(f); await c.put(new URL(f, location).href, r) }))).then(() => skipWaiting())));
// only this game's own old sets are removed, never the site's
addEventListener('activate', e => e.waitUntil(caches.keys().then(k => Promise.all(k.filter(n => n.startsWith(PRE) && n !== PRE + VER).map(n => caches.delete(n)))).then(() => clients.claim())));
addEventListener('fetch', e => { const r = e.request, u = new URL(r.url); if (r.method !== 'GET' || u.origin !== location.origin) return;
  const home = new URL('./', location).href; if (!u.href.startsWith(home)) return; const key = r.mode === 'navigate' ? home : u.origin + u.pathname;
  e.respondWith(caches.open(PRE + VER).then(c => c.match(key)).then(h => h || fetch(r))) });
