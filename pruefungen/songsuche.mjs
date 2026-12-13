/* Prueft die Songsuche im Uebergangs-Dialog.

   Sie benutzt denselben Kern wie die Suche oben in "Mixen" (fold +
   matchScore). Diese Pruefung liest beides aus mixbrain.html, damit sie
   mitwandert, wenn dort etwas geaendert wird.

   Aufruf: node pruefungen/songsuche.mjs */
import fs from 'fs';
import os from 'os';
import path from 'path';
import { fileURLToPath } from 'url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');

/* Schneidet ab einem Anfang bis zur passenden schliessenden Klammer. */
function stueck(anfang, klammer){
  const i = seite.indexOf(anfang);
  if (i < 0){ console.error('nicht gefunden: ' + anfang); process.exit(2); }
  if (!klammer){                      // einzeilige const-Zuweisung bis zum ;
    const j = seite.indexOf(';\n', i);
    return seite.slice(i, j + 1);
  }
  let tiefe = 0, j = seite.indexOf('{', i);
  for (let k = j; k < seite.length; k++){
    if (seite[k] === '{') tiefe++;
    else if (seite[k] === '}' && --tiefe === 0) return seite.slice(i, k + 1);
  }
  console.error('Klammer nicht geschlossen: ' + anfang); process.exit(2);
}

const code = [
  stueck('const fold = s =>'),
  stueck('function lev(a, b, max){', true),
  stueck('function matchScore(s, q){', true),
  stueck('function pickTreffer(songs, text, max){', true),
  stueck('const pickText = s => {', true),
].join('\n');
const { pickTreffer, pickText } = new Function('fmtBpm',
  code + '\nreturn { pickTreffer, pickText };')(n => String(Math.round(n * 10) / 10));

const songs = [
  { id: '1', title: 'Tell Me How You Want It', artist: 'Magdalena', key: '12A', bpm: 130 },
  { id: '2', title: 'Location',                artist: 'Dave',      key: 'Am',  bpm: 110 },
  { id: '3', title: 'Which One',               artist: 'octobersveryown' },
  { id: '4', title: 'Café del Mar',            artist: 'Energy 52' },
  { id: '5', title: 'Positive',                artist: 'Jamback',   key: '9A',  bpm: 128 },
  { id: '6', title: 'Positive (Club Mix)',     artist: 'Jamback' },
  { id: '7', title: 'Astraea (Laolu Remix)',   artist: 'Ephemerals' },
];

let fehler = 0;
const ersterIst = (was, text, soll) => {
  const tr = pickTreffer(songs, text);
  const ist = tr.length ? tr[0].s.id : '—';
  if (ist === soll) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            ist:  ' + ist + '\n            soll: ' + soll); }
};
const zaehlt = (was, text, soll) => {
  const ist = pickTreffer(songs, text).length;
  if (ist === soll) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            ist:  ' + ist + '\n            soll: ' + soll); }
};

console.log('--- Suchen und auswaehlen ---');
ersterIst('Titelanfang',                  'tell',           '1');
ersterIst('wenige Buchstaben reichen',    'astr',           '7');
ersterIst('mitten im Titel',              'how you want',   '1');
ersterIst('ueber den Interpreten',        'magdalena',      '1');
ersterIst('Titel und Interpret gemischt', 'location dave',  '2');
ersterIst('Grossschreibung egal',         'WHICH ONE',      '3');
ersterIst('Akzent egal',                  'cafe del mar',   '4');
ersterIst('mit Akzent getippt',           'café',           '4');
// Das ist der Grund, warum der Dialog dieselbe Suche benutzt wie "Mixen":
ersterIst('Tippfehler wird verziehen',    'magdelena',      '1');
ersterIst('Tippfehler im Titel',          'lokation',       '2');
ersterIst('mit BPM und Tonart zuerst',    'positive',       '5');
zaehlt   ('beide Fassungen kommen',       'positive',        2);
zaehlt   ('nichts getippt gibt nichts',   '',                0);
zaehlt   ('nur Leerzeichen',              '   ',             0);
zaehlt   ('kein Treffer',                 'xylophonkonzert', 0);

console.log('\n--- Name im Feld ---');
const zeigt = (was, song, soll) => {
  const ist = pickText(song);
  if (ist === soll) console.log('  ok      ' + was);
  else { fehler++; console.log('  FEHLER  ' + was + '\n            ist:  ' + ist + '\n            soll: ' + soll); }
};
zeigt('alles bekannt',  songs[0], 'Tell Me How You Want It – Magdalena (12A, 130)');
zeigt('nur Tempo',      { title: 'X', artist: 'Y', bpm: 128 }, 'X – Y (128)');
zeigt('nur Tonart',     { title: 'X', artist: 'Y', key: '9A' }, 'X – Y (9A)');
// Der Fall, ueber den Jakob gestolpert ist: frueher stand hier "(?, -)".
zeigt('weder noch',     songs[6], 'Astraea (Laolu Remix) – Ephemerals');
zeigt('ohne Interpret', { title: 'Nur Titel' }, 'Nur Titel');
zeigt('nichts bekannt', {}, '');

console.log('');
console.log(fehler ? fehler + ' Fehler' : 'alles richtig');

/* An Jakobs echten Songs messen: findet sie, und wie schnell. */
const AUS = path.join(os.homedir(), 'Documents', 'Mixbrain');
const datei = fs.existsSync(AUS)
  ? fs.readdirSync(AUS).filter(f => f.startsWith('mixbrain-ausfuhr') && f.endsWith('.json')).sort().pop() : null;
if (datei){
  const echt = JSON.parse(fs.readFileSync(path.join(AUS, datei), 'utf8')).songs;
  const t0 = Date.now();
  const proben = ['astr', 'tell me how', 'magdelena', 'kolter', 'dj koze', 'cafe'];
  const zeilen = proben.map(w => {
    const tr = pickTreffer(echt, w);
    return '  ' + (w + ' ').padEnd(14, '.') + ' ' + (tr.length ? tr[0].s.title : '(nichts)');
  });
  console.log('\nAn ' + echt.length + ' echten Songs, erster Treffer:');
  console.log(zeilen.join('\n'));
  console.log('  ' + proben.length + ' Suchen in ' + (Date.now() - t0) + ' ms');
}
process.exit(fehler ? 1 : 0);
