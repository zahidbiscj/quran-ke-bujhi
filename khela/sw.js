// the game moved to ../astagfirullah-game/ : an old installed copy lets go of its kept files and follows
addEventListener('install', () => skipWaiting());
addEventListener('activate', e => e.waitUntil((async () => { for (const n of await caches.keys()) if (n.startsWith('khela-')) await caches.delete(n); await registration.unregister(); for (const c of await clients.matchAll({ type: 'window', includeUncontrolled: true })) if (new URL(c.url).pathname.includes('/khela/')) c.navigate('../astagfirullah-game/').catch(() => { }) })()));
