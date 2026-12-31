/* Prueft das automatische Anlegen neuer Rekordbox-Songs.
   Laedt importRbLibrary direkt aus mixbrain.html.
   Aufruf: node pruefungen/rekordbox-anlegen.mjs */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');

const src =
  seite.slice(seite.indexOf('const RB_STOP'), seite.indexOf('/* Songs aus den Sets deiner Lieblings-DJs')) +
  seite.slice(seite.lastIndexOf('/*', seite.indexOf('Doppelte Lieder zusammenlegen')), seite.indexOf('const dopZeile'));

let angelegt = [], geaendert = [];
const umfeld = {
  S: { songs: new Map() },
  ui: { bulk: false },
  put: async (coll, id, daten) => { (id ? geaendert : angelegt).push(daten); },
  pool: async (jobs) => { for (const j of jobs) await j(); },
  saveLocal: () => {}, changed: () => {}, MODE: 'local',
  nameKey: s => String((s.title || '') + '|' + (s.artist || '')).toLowerCase().replace(/[^a-z0-9|]/g, ''),
  toCamelot: k => k || '',
  datenDa: Promise.resolve(),   // in der Seite: Songs und Übergänge sind geladen
};
const mod = new Function(...Object.keys(umfeld),
  src + '\nreturn { importRbLibrary };')(...Object.values(umfeld));

let fehler = 0;
async function lauf(was, songs, tracks, sollAngelegt){
  angelegt = []; geaendert = [];
  umfeld.S.songs = new Map(songs.map((s, i) => [s.id || ('s' + i), { id: s.id || ('s' + i), ...s }]));
  await mod.importRbLibrary(tracks, true);
  const ist = angelegt.map(x => x.title).sort().join(' / ') || '—';
  const soll = sollAngelegt.slice().sort().join(' / ') || '—';
  if (ist === soll) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            angelegt: ' + ist + '\n            erwartet: ' + soll); }
}

const T = (title, artist, extra) => ({ title, artist: artist || '', bpm: 128, key: 'Am', ...extra });

console.log('--- was angelegt wird und was nicht ---');
await lauf('neuer Track kommt dazu', [], [T('Positive', 'Jamback')], ['Positive']);
await lauf('Rekordbox-Demo bleibt draussen', [], [T('Demo Track 1', 'Loopmasters')], []);
await lauf('echter Song namens Demo Track bleibt drin', [],
  [T('Demo Track 1', 'Boris Brejcha')], ['Demo Track 1']);
await lauf('derselbe Track zweimal im Paket: einmal anlegen', [],
  [T('Positive', 'Jamback'), T('Positive', 'Jamback')], ['Positive']);
await lauf('schon da: wird nicht angelegt',
  [{ title: 'Positive', artist: 'Jamback' }], [T('Positive', 'Jamback')], []);
await lauf('Label im Feld, Interpret im Titel: nicht nochmal anlegen',
  [{ title: 'Tell Me How You Want It', artist: 'Magdalena' }],
  [T('Magdalena - Tell Me How You Want It', 'Diynamic Music')], []);
/* Absichtlich so: eine Fassung mit demselben Kerntitel wird NICHT ein
   zweites Mal angelegt. An den echten Daten gemessen trifft das 25 von 834
   Tracks ("Lady Love" -> "Lady Love (Extended Mix)", "On The Floor (Radio
   Edit)" -> "On The Floor"), und bei 24 davon ist das Tempo identisch - es
   ist dasselbe Lied mit einem Zusatz im Dateinamen. Zwei Knoten daraus zu
   machen waere schlechter als einer. */
await lauf('Fassung desselben Liedes kommt nicht nochmal dazu',
  [{ title: 'Positive', artist: 'Jamback' }],
  [T('Positive (Club Mix)', 'Jamback')], []);
await lauf('anderes Lied desselben Interpreten kommt dazu',
  [{ title: 'Positive', artist: 'Jamback' }],
  [T('Higher Ground', 'Jamback')], ['Higher Ground']);

console.log('');
console.log(fehler ? fehler + ' Fehler' : 'alles richtig');
process.exit(fehler ? 1 : 0);
