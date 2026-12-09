/* Mixbrain – Service Worker.
 *
 * Zweck ist nur der Rahmen: die Seite soll aufgehen, auch wenn das iPhone
 * gerade kein Netz hat. Die Daten liegen in der Datenbank und werden hier
 * bewusst NICHT zwischengespeichert – ein alter Stand, der sich als aktuell
 * ausgibt, wäre schlimmer als eine Seite, die ehrlich sagt, dass sie wartet.
 *
 * Für die Seite selbst gilt „erst das Netz": so landet eine neue Fassung
 * sofort, und nur wenn gar nichts geht, kommt die letzte aus dem Speicher.
 */
const CACHE = 'mixbrain-rahmen-v1';
const RAHMEN = ['./', './index.html', './manifest.webmanifest',
                './icon-192.png', './icon-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(RAHMEN)).then(() => self.skipWaiting()));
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
  e.respondWith((async () => {
    try {
      const frisch = await fetch(e.request);
      if (frisch && frisch.ok && RAHMEN.some(p => u.pathname.endsWith(p.replace('./', ''))))
        (await caches.open(CACHE)).put(e.request, frisch.clone());
      return frisch;
    } catch {
      const alt = await caches.match(e.request, { ignoreSearch: true });
      if (alt) return alt;
      throw new Error('offline und nichts im Speicher');
    }
  })());
});
