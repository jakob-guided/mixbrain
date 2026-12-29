/* Prueft, welches vorhandene Lied beim Uebernehmen eines Vorschlags gemeint ist.
   Liest den Code direkt aus mixbrain.html. Aufruf: node pruefungen/liedfinden.mjs
   Mit einer Ausfuhr als Argument laufen zusaetzlich die echten Vorschlaege mit. */
import fs from 'fs'; import path from 'path'; import { fileURLToPath } from 'url';
const seite = fs.readFileSync(path.join(path.dirname(fileURLToPath(import.meta.url)), '..', '..', 'mixbrain.html'), 'utf8');
const d = seite.indexOf('Doppelte Lieder zusammenlegen'), l = seite.indexOf('const LF_EGAL'), e = seite.indexOf('async function kandSong');
if (d < 0 || l < 0 || e < 0){ console.error('Abschnitt nicht gefunden'); process.exit(2); }
const S = { songs: new Map(), trans: new Map() };
const m = new Function('S', seite.slice(seite.lastIndexOf('/*', d), seite.indexOf('const dopZeile')) + '\n' + seite.slice(l, e) + '\nreturn { liedFinden, liedIndex };')(S);
let n = 0, schlecht = 0;
function pruefe(was, songs, such, soll, trans = []){
  n++;
  S.songs = new Map(songs.map(([title, artist], i) => [String(i), { id: String(i), title, artist }]));
  S.trans = new Map(trans.map(([from, to], i) => [String(i), { from: String(from), to: String(to) }]));
  const h = m.liedFinden({ title: such[0], artist: such[1] }), ist = h ? +h.id : null;
  if (ist !== soll){ schlecht++; console.log('  FEHLER  ' + was + ' → ' + ist + ', erwartet ' + soll); } else console.log('  ok      ' + was);
}
console.log('--- vorhandenes Lied nehmen ---');
pruefe('feat. fehlt im Vorschlag', [['Low (feat T-Pain)', 'Flo Rida']], ['Low', 'Flo Rida'], 0);
pruefe('Reihenfolge der Interpreten', [['Danza Kuduro (feat. Don Omar)', 'Lucenzo']], ['Danza Kuduro', 'Don Omar & Lucenzo'], 0);
pruefe('Radio Edit', [['Levels (Radio Edit)', 'Avicii']], ['Levels', 'Avicii'], 0);
pruefe('Untertitel', [['Lady (Hear Me Tonight)', 'Modjo']], ['Lady', 'Modjo'], 0);
pruefe('Ke$ha', [['Die Young', 'Ke$ha']], ['Die Young', 'Kesha'], 0);
pruefe('The vorweg', [['Rock That Body', 'The Black Eyed Peas']], ['Rock That Body', 'Black Eyed Peas'], 0);
pruefe('Interpret im Titel', [['Larry Latenight - Addicted', 'CircoLoco Records']], ['Addicted', 'Larry Latenight'], 0);
pruefe('Loveparade zusammen', [['Meet Her at the Loveparade (Radio Edit)', 'Da Hool']], ['Meet Her at the Love Parade', 'Da Hool'], 0);
pruefe('im Brain fehlt der Interpret', [['Y Que Fue', '']], ['Y Que Fue', 'Don Miguelo'], 0);
pruefe('im Vorschlag fehlt der Interpret', [['Kakalika', 'DopeNation']], ['Kakalika', ''], 0);
pruefe('Remix gleich benannt', [['Rumble (Pete Remix)', 'Fred again..']], ['Rumble (Pete Remix)', 'Fred again..'], 0);
pruefe('zwei Kopien: die mit Uebergaengen', [['Get Lucky', 'Daft Punk'], ['Get Lucky (feat. Pharrell Williams)', 'Daft Punk'], ['X Lied', 'Y']], ['Get Lucky', 'Daft Punk'], 1, [[1, 2]]);
console.log('--- nicht verwechseln ---');
pruefe('gleicher Titel, fremder Interpret', [['Lose My Breath', 'Alta.']], ['Lose My Breath', "Destiny's Child"], null);
pruefe('Remix ist nicht das Original', [['Gypsy Woman (ID Edit / Remix)', 'Crystal Waters']], ['Gypsy Woman', 'Crystal Waters'], null);
pruefe('Original ist nicht der Edit', [['Pump Up The Jam', 'Technotronic']], ['Pump Up The Jam (AYYBO Edit)', 'Technotronic'], null);
pruefe('Instrumental', [['S&M (instrumental)', 'Rihanna']], ['S&M', 'Rihanna'], null);
pruefe('nur die Stimme', [['Victory Lap (Only Vocal)', 'Skepta'], ['Victory Lap', 'Skepta']], ['Victory Lap', 'Skepta'], 1, [[0, 0]]);
pruefe('Titel nur enthalten', [["Can't Hold Us Down", 'Macklemore']], ["Can't Hold Us", 'Macklemore'], null);
pruefe('ohne Interpret, mehrere moeglich', [['Just The Way You Are', 'Milky'], ['Just the Way You Are', 'Bruno Mars']], ['Just the Way You Are', ''], null);
pruefe('ohne Interpret, kurzer Titel', [['Hello', 'Adele']], ['Hello', ''], null);
pruefe('kein Titel', [['Hello', 'Adele']], ['', 'Adele'], null);
console.log(`\n${n - schlecht} von ${n} richtig`);
if (process.argv[2]){
  const A = JSON.parse(fs.readFileSync(process.argv[2])); S.songs = new Map(A.songs.map(x => [x.id, x])); S.trans = new Map(A.transitions.map(x => [x.id, x]));
  const t = Date.now(), idx = m.liedIndex(); console.log('Index', Date.now() - t, 'ms fuer', S.songs.size);
  const da = new Set();
  for (const z of fs.readFileSync(process.argv[3], 'utf8').trim().split('\n')) for (const x of [JSON.parse(z).von, JSON.parse(z).nach]){
    const k = x.title + ' | ' + x.artist; if (da.has(k)) continue; da.add(k);
    const h = m.liedFinden(x, idx); console.log((h ? 'DA  ' : 'NEU ') + k + (h ? '  => ' + h.title + ' | ' + h.artist + ' (' + (idx.wege.get(h.id) || 0) + ')' : ''));
  }
}
process.exit(schlecht ? 1 : 0);
