/* Mixbrain – Service Worker.
 *
 * Zweck ist nur der Rahmen: die Seite soll aufgehen, auch wenn das iPhone
 * gerade kein Netz hat. Die Daten liegen in der Datenbank und werden hier
 * bewusst NICHT zwischengespeichert – ein alter Stand, der sich als aktuell
 * ausgibt, wäre schlimmer als eine Seite, die ehrlich sagt, dass sie wartet.
 *
 * Für die Seite selbst gilt „erst das Netz". Und zwar wirklich das Netz:
 * GitHub Pages schickt `cache-control: max-age=600` mit, also behält der
 * Browser jede Datei zehn Minuten. Ein schlichtes fetch() fragt diesen
 * Zwischenspeicher mit – „erst das Netz" holte dann doch nur den alten
 * Stand, und auf dem iPhone klebte die alte Fassung fest. Darum `no-store`
 * für die Rahmendateien: die kommen vom Server oder gar nicht.
 */
const CACHE = 'mixbrain-rahmen-v2';
const RAHMEN = ['./', './index.html', './manifest.webmanifest',
                './icon-192.png', './icon-512.png'];

const istRahmen = pfad => RAHMEN.some(p => pfad.endsWith(p.replace('./', '')))
                       || pfad.endsWith('/mixbrain/') || pfad.endsWith('/');

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE)
    .then(c => c.addAll(RAHMEN.map(p => new Request(p, { cache: 'reload' }))))
    .then(() => self.skipWaiting())
    .catch(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== CACHE) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  // Nur die eigenen Dateien. Alles andere (Datenbank, Bilder von außen) geht
  // unangetastet ins Netz – sonst läge hier irgendwann fremder Kram herum.
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const rahmen = istRahmen(u.pathname);
  e.respondWith((async () => {
    try {
      const frisch = await fetch(e.request, rahmen ? { cache: 'no-store' } : undefined);
      if (frisch && frisch.ok && rahmen)
        (await caches.open(CACHE)).put(e.request, frisch.clone());
      return frisch;
    } catch {
      const alt = await caches.match(e.request, { ignoreSearch: true });
      if (alt) return alt;
      throw new Error('offline und nichts im Speicher');
    }
  })());
});
