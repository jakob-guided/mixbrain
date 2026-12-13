/* Sucht doppelt vergebene Namen auf oberster Ebene der Seite.

   Anlass: es gab zweimal `function spInit(form)` - einmal die
   Spotify-Einrichtung, einmal die neue Songsuche. In JavaScript gewinnt
   die spaetere stillschweigend. Der Uebergangs-Dialog rief also die
   Spotify-Funktion auf, die sofort abstuerzte, und die Suche hat nie
   einen einzigen Tastendruck gesehen. Kein Syntaxfehler, keine Warnung,
   und die Pruefungen liefen gruen, weil sie die Funktionen am Quelltext
   herausschneiden statt sie wie der Browser aufzuloesen.

   Aufruf: node pruefungen/namen.mjs [datei] */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const datei = process.argv[2] || path.join(hier, '..', '..', 'mixbrain.html');
const seite = fs.readFileSync(datei, 'utf8');
const skript = seite.slice(seite.indexOf('<script>'), seite.lastIndexOf('</script>'));

const gefunden = new Map();            // Name -> Zeilennummern
skript.split('\n').forEach((z, i) => {
  const m = /^(?:function|const|let|var)\s+([A-Za-z_$][\w$]*)\s*[(=]/.exec(z);
  if (!m) return;                      // nur Spalte 0 = oberste Ebene
  const name = m[1];
  if (!gefunden.has(name)) gefunden.set(name, []);
  gefunden.get(name).push(i + 1);
});

const doppelt = [...gefunden].filter(([, zs]) => zs.length > 1);
console.log('--- Namen auf oberster Ebene ---');
console.log('  ' + gefunden.size + ' Namen geprueft');
if (!doppelt.length){ console.log('  ok      keiner doppelt vergeben'); process.exit(0); }
for (const [name, zs] of doppelt)
  console.log('  FEHLER  „' + name + '“ steht ' + zs.length + ' mal (Zeilen im Skript: ' + zs.join(', ') + ')');
console.log('\n' + doppelt.length + ' Fehler – die spaetere Fassung gewinnt stillschweigend.');
process.exit(1);
