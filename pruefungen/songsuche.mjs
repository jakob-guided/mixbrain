/* Prueft die Songsuche im Uebergangs-Dialog (spFinde).
   Liest den Code aus mixbrain.html. Aufruf: node pruefungen/songsuche.mjs */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');
const a = seite.indexOf('/* Der Suchkern');
const b = seite.indexOf('function spInit');
if (a < 0 || b < 0){ console.error('Suchkern nicht gefunden.'); process.exit(2); }
const { spFinde } = new Function(seite.slice(a, b) + '\nreturn { spFinde };')();

const songs = [
  { id: '1', title: 'Tell Me How You Want It', artist: 'Magdalena', key: '12A', bpm: 130 },
  { id: '2', title: 'Location',                artist: 'Dave',      key: 'Am',  bpm: 110 },
  { id: '3', title: 'Which One',               artist: 'octobersveryown' },
  { id: '4', title: 'Café del Mar',            artist: 'Energy 52' },
  { id: '5', title: 'Positive',                artist: 'Jamback' },
  { id: '6', title: 'Positive (Club Mix)',     artist: 'Jamback' },
  { id: '7', title: 'Ohne Interpret',          artist: '' },
];

let fehler = 0;
const pruefe = (was, text, soll, max) => {
  const ist = spFinde(songs, text, max).map(s => s.id).join(',') || '—';
  if (ist === (soll || '—')) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            ist: ' + ist + '\n            soll: ' + (soll || '—')); }
};

console.log('--- Songsuche ---');
pruefe('Titelanfang',                 'tell',            '1');
pruefe('mitten im Titel',             'how you want',    '1');
pruefe('ueber den Interpreten',       'magdalena',       '1');
pruefe('Woerter in anderer Folge',    'magdalena tell',  '1');
pruefe('Titel und Interpret gemischt','dave location',   '2');
pruefe('Grossschreibung egal',        'WHICH ONE',       '3');
pruefe('Akzent egal',                 'cafe del mar',    '4');
pruefe('mit Akzent getippt',          'café',            '4');
pruefe('mehrere Treffer, Reihenfolge','positive',        '5,6');
pruefe('Fassung gezielt',             'positive club',   '6');
pruefe('Song ohne Interpret',         'ohne interpret',  '7');
pruefe('nichts getippt gibt nichts',  '',                '');
pruefe('nur Leerzeichen',             '   ',             '');
pruefe('kein Treffer',                'gibtesnicht',     '');
pruefe('Obergrenze wird geachtet',    'positive',        '5', 1);

console.log('');
console.log(fehler ? fehler + ' Fehler' : 'alles richtig');

/* Wenn Jakobs Ausfuhr da ist: an den echten 5.045 Songs messen, wie schnell. */
const AUS = path.join(os.homedir(), 'Documents', 'Mixbrain');
const datei = fs.existsSync(AUS)
  ? fs.readdirSync(AUS).filter(f => f.startsWith('mixbrain-ausfuhr') && f.endsWith('.json')).sort().pop() : null;
if (datei){
  const echt = JSON.parse(fs.readFileSync(path.join(AUS, datei), 'utf8')).songs;
  const t0 = Date.now();
  let n = 0;
  for (const wort of ['tell', 'dave', 'positive', 'remix', 'a', 'kolter trapped'])
    n += spFinde(echt, wort).length;
  console.log('\nAn ' + echt.length + ' echten Songs: 6 Suchen in ' + (Date.now() - t0) + ' ms, ' + n + ' Treffer');
}
process.exit(fehler ? 1 : 0);
