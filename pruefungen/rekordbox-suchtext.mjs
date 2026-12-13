/* Prueft, dass die Interpreten-Berichtigung den Rekordbox-Knopf nicht kaputtmacht.

   Der Knopf sucht in Rekordbox ueber den Titel und laedt die ERSTE Trefferzeile.
   Wird der Titel in Mixbrain gekuerzt ("Prospa - Don't Stop" -> "Don't Stop"),
   trifft die Suche unschaerfer -- gemessen: 6 Treffer statt 1. Darum gilt:

     1. rbId -> der Name aus Rekordbox' eigener Bibliothek
     2. sonst rbTitel -> der Titel, bevor Mixbrain ihn berichtigt hat
     3. sonst der heutige Titel

   Laeuft Jakobs Ausfuhr und Rekordbox-Bibliothek unter ~/Documents/Mixbrain,
   wird zusaetzlich an den echten Daten gemessen. Aufruf:
   node pruefungen/rekordbox-suchtext.mjs */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url));

/* Dieselbe Reihenfolge wie _suchtext() in rekordbox-button/rekordbox_laden.py */
const suchtext = (s, lib) =>
  (lib.get(String(s.rbId || '')) || {}).title || s.rbTitel || s.title || '';
const n = x => (x || '').toLowerCase().replace(/[^a-z0-9]/g, '');

let fehler = 0;
const pruefe = (was, ist, soll) => {
  if (ist === soll) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            ist: ' + ist + '\n            soll: ' + soll); }
};

console.log('--- welcher Name in die Rekordbox-Suche getippt wird ---');
const lib = new Map([['417734', { rbId: 417734, title: 'Magdalena - Tell Me How You Want It' }]]);
pruefe('mit rbId gewinnt Rekordbox eigener Name',
  suchtext({ rbId: 417734, title: 'Tell Me How You Want It', rbTitel: 'irgendwas' }, lib),
  'Magdalena - Tell Me How You Want It');
pruefe('ohne rbId zaehlt der Titel von vor der Berichtigung',
  suchtext({ title: "Don't Stop", rbTitel: "Prospa - Don't Stop" }, lib), "Prospa - Don't Stop");
pruefe('ohne beides der heutige Titel',
  suchtext({ title: 'Positive' }, lib), 'Positive');
pruefe('unbekannte rbId faellt zurueck',
  suchtext({ rbId: 999, title: 'Positive', rbTitel: 'Jamback - Positive' }, lib), 'Jamback - Positive');

/* An den echten Daten, falls vorhanden */
const AUS = path.join(os.homedir(), 'Documents', 'Mixbrain');
const ausfuhr = fs.existsSync(AUS)
  ? fs.readdirSync(AUS).filter(f => f.startsWith('mixbrain-ausfuhr') && f.endsWith('.json')).sort().pop()
  : null;
const rbDatei = path.join(AUS, 'rekordbox-bibliothek.json');
if (!ausfuhr || !fs.existsSync(rbDatei)){
  console.log('\n(Ausfuhr oder Rekordbox-Bibliothek nicht da -- echte Messung uebersprungen.)');
} else {
  const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');
  const dop = seite.indexOf('Doppelte Lieder zusammenlegen');
  const int = seite.indexOf('Interpret aus dem Titel holen');
  const src = seite.slice(seite.lastIndexOf('/*', dop), seite.indexOf('const dopZeile')) +
              seite.slice(seite.lastIndexOf('/*', int), seite.indexOf('let intVor'));
  const daten = JSON.parse(fs.readFileSync(path.join(AUS, ausfuhr), 'utf8'));
  const S = { songs: new Map(daten.songs.map(s => [s.id, s])) };
  const mod = new Function('S','put','del','changed',
    src + '\nreturn { findeInterpreten };')(S, async()=>{}, async()=>{}, ()=>{});
  const rb = JSON.parse(fs.readFileSync(rbDatei, 'utf8'));
  const echt = new Map((rb.tracks || rb).map(t => [String(t.rbId), t]));
  const vor = mod.findeInterpreten();
  let gleich = 0;
  for (const v of vor){
    const heute = suchtext(v.s, echt);
    const danach = suchtext({ ...v.s, title: v.titel, artist: v.artist,
                              rbTitel: v.s.rbTitel || v.s.title }, echt);
    if (n(heute) === n(danach)) gleich++;
    else console.log('  ANDERS  ' + (v.s.title || '').slice(0, 44));
  }
  console.log('\n--- an ' + S.songs.size + ' echten Songs gemessen ---');
  pruefe('kein Suchtext aendert sich (' + vor.length + ' Berichtigungen)', gleich, vor.length);
}

console.log('');
console.log(fehler ? fehler + ' Fehler' : 'alles richtig');
process.exit(fehler ? 1 : 0);
