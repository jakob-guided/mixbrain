/* Prueft die Regel, nach der doppelte Lieder zusammengelegt werden.
   Liest den Code direkt aus mixbrain.html, damit die Pruefung nicht gegen eine
   alte Kopie laeuft. Aufruf: node pruefungen/doppelte.mjs
   Der Teil, auf den es ankommt, ist die untere Haelfte: was NICHT zusammen darf.
   Ein uebersehenes Doppel faellt auf, zwei verschmolzene Fassungen nicht. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');
const start = seite.indexOf('Doppelte Lieder zusammenlegen');
if (start < 0) { console.error('Der Abschnitt steht nicht mehr in mixbrain.html.'); process.exit(2); }
const src = seite.slice(seite.lastIndexOf('/*', start), seite.indexOf('const dopZeile'));

let fehler = 0;

/* ---------- 1. Welche Lieder gelten als dasselbe ---------- */
{
const S = { songs: new Map(), trans: new Map(), sets: new Map(), playlists: new Map() };
const mod = new Function('S', src + '\nreturn { dupPaare, findeDoppel, besterSong, dupKern };')(S);

let n = 0, schlecht = 0;
/* erwartet: 'zusammen' · 'getrennt' · 'unsicher' (gefunden, aber nicht angekreuzt) */
function pruefe(was, a, b, erwartet){
  n++;
  S.songs = new Map([a, b].map((x, i) => [String(i), { id: String(i), ...x }]));
  const g = mod.findeDoppel();
  const ist = !g.length ? 'getrennt' : (g[0].unsicher ? 'unsicher' : 'zusammen');
  if (ist !== erwartet){
    schlecht++;
    console.log('  FEHLER  ' + was + '  → ' + ist + ', erwartet: ' + erwartet);
  } else console.log('  ok      ' + was);
}

console.log('--- soll zusammenfinden ---');
pruefe('nur Gross/Kleinschreibung', {artist:'Dom Dolla', title:'Tell Me How You Want It'}, {artist:'dom dolla', title:'tell me how you want it'}, 'zusammen');
pruefe('feat. im Titel vs im Interpret', {artist:'Central Cee', title:'CRG (feat. Dave)'}, {artist:'Central Cee feat. Dave', title:'CRG'}, 'zusammen');
pruefe('Akzent', {artist:'Beyoncé', title:'Halo'}, {artist:'Beyonce', title:'Halo'}, 'zusammen');
pruefe('& gegen and', {artist:'Simon & Garfunkel', title:'The Boxer'}, {artist:'Simon and Garfunkel', title:'The Boxer'}, 'zusammen');
pruefe('Leerzeichen und Punkt', {artist:'R.E.M.', title:'Losing  My Religion'}, {artist:'REM', title:'Losing My Religion'}, 'zusammen');
pruefe('gleiche ISRC, anderer Titel', {artist:'A', title:'Was ganz anderes', isrc:'DEA621500001'}, {artist:'A', title:'Original Name', isrc:'DEA621500001'}, 'zusammen');
pruefe('gleicher Rekordbox-Track', {artist:'A', title:'X', rbId:'991'}, {artist:'B', title:'Y', rbId:'991'}, 'zusammen');
pruefe('gleiche Laenge', {artist:'A', title:'Song', duration:214}, {artist:'A', title:'song', duration:216}, 'zusammen');

console.log('--- Interpret steckt im Titel (der Fall aus Jakobs Netz) ---');
pruefe('Titel traegt den Interpreten', {artist:'', title:'Magdalena - Tell Me How You Want It'}, {artist:'Magdalena', title:'Tell Me How You Want It'}, 'zusammen');
pruefe('beide so geschrieben', {artist:'', title:'Larry Latenight - Addicted'}, {artist:'', title:'larry latenight - addicted'}, 'zusammen');
pruefe('Label im Interpretenfeld (Jakobs echter Fall)', {artist:'Magdalena', title:'Tell Me How You Want It'}, {artist:'Diynamic Music', title:'Magdalena - Tell Me How You Want It'}, 'zusammen');
pruefe('Interpret doppelt vorangestellt', {artist:'Magdalena', title:'Magdalena - Tell Me How You Want It'}, {artist:'Magdalena', title:'Tell Me How You Want It'}, 'zusammen');

console.log('--- soll getrennt bleiben ---');
pruefe('Remix', {artist:'Fred again..', title:'Rumble'}, {artist:'Fred again..', title:'Rumble (Pete Remix)'}, 'getrennt');
pruefe('Radio Edit gegen Extended', {artist:'A', title:'Song (Radio Edit)'}, {artist:'A', title:'Song (Extended Mix)'}, 'getrennt');
pruefe('Live-Fassung', {artist:'A', title:'Song'}, {artist:'A', title:'Song - Live'}, 'getrennt');
pruefe('Bindestrich im Titel ist keine Fassung', {artist:'Jay-Z', title:'99 Problems - Live'}, {artist:'Jay-Z', title:'99 Problems'}, 'getrennt');
pruefe('verschiedene Interpreten im Titel', {artist:'', title:'Peggy Gou - Starry Night'}, {artist:'', title:'Jamie xx - Starry Night'}, 'getrennt');
pruefe('Laenge weit auseinander', {artist:'A', title:'Song', duration:200}, {artist:'A', title:'Song', duration:380}, 'getrennt');
pruefe('zwei verschiedene ISRC', {artist:'A', title:'Song', isrc:'DEA621500001'}, {artist:'A', title:'Song', isrc:'USRC17607839'}, 'getrennt');
pruefe('anderer Interpret', {artist:'A', title:'Song'}, {artist:'B', title:'Song'}, 'getrennt');
pruefe('Instrumental', {artist:'A', title:'Song'}, {artist:'A', title:'Song (Instrumental)'}, 'getrennt');
pruefe('Platzhalter ID', {artist:'', title:'ID'}, {artist:'', title:'ID'}, 'getrennt');
pruefe('zu kurzer Titel allein', {artist:'', title:'FWU'}, {artist:'', title:'fwu'}, 'getrennt');

console.log('--- gefunden, aber nicht angekreuzt ---');
pruefe('nur der Titel stimmt', {artist:'', title:'Unknown Track'}, {artist:'', title:'unknown track'}, 'unsicher');
pruefe('nur der Titel, laenger', {artist:'', title:'Everything She Wants'}, {artist:'', title:'everything she wants'}, 'unsicher');
pruefe('Titel allein, aber gleiche ISRC zaehlt mehr', {artist:'', title:'ID', isrc:'DEA621500001'}, {artist:'', title:'ID', isrc:'DEA621500001'}, 'zusammen');

console.log('');
console.log((n - schlecht) + ' von ' + n + ' richtig');
fehler += schlecht;
}

/* ---------- 2. Was beim Zusammenlegen passiert ---------- */
{
const S = { songs: new Map(), trans: new Map(), sets: new Map(), playlists: new Map() };
const ui = { trail: [], sel: null };
const MODE = 'lokal';
const geschrieben = [];
async function put(kind, id, data){ geschrieben.push(kind); S[kind].set(id, { id, ...data }); return id; }
async function del(kind, id){ S[kind].delete(id); }
const withRetry = f => f(); const DB = null;
const changed = () => {}; const saveSetsLocal = () => {}; const saveLocal = () => {};
const mod = new Function('S','ui','MODE','put','del','withRetry','DB','changed','saveSetsLocal','saveLocal',
  src + '\nreturn { findeDoppel, legeDoppelZusammen, besterSong };')
  (S, ui, MODE, put, del, withRetry, DB, changed, saveSetsLocal, saveLocal);

S.songs = new Map(Object.entries({
  s1: { id:'s1', artist:'Dom Dolla', title:'Tell Me How You Want It', bpm:126, key:'8A', rbId:'77', notes:'sitzt gut' },
  s2: { id:'s2', artist:'dom dolla', title:'tell me how you want it', genre:'House' },
  s3: { id:'s3', artist:'Fred again..', title:'Rumble' },
}));
S.trans = new Map(Object.entries({
  t1: { id:'t1', from:'s3', to:'s2', status:'uebe',  rating:2 },
  t2: { id:'t2', from:'s3', to:'s1', status:'sitzt', rating:5 },
  t3: { id:'t3', from:'s1', to:'s2', status:'sitzt', rating:4 },
  t4: { id:'t4', from:'s2', to:'s3', status:'uebe',  rating:3 },
}));
S.sets = new Map([['set1', { id:'set1', title:'Freitag', songs:['s2','s3','s2'] }]]);
ui.trail = ['s2','s3'];

const g = mod.findeDoppel();
console.log('Gruppen gefunden:', g.length, '· Kopien darin:', g[0] && g[0].songs.length);
const r = await mod.legeDoppelZusammen(g);
console.log('Ergebnis:', JSON.stringify(r));

const f = [];
const pruef = (was, ist, soll) => { const ok = JSON.stringify(ist) === JSON.stringify(soll);
  if (!ok) f.push(was + ': ' + JSON.stringify(ist) + ' statt ' + JSON.stringify(soll));
  console.log((ok ? '  ok      ' : '  FEHLER  ') + was); };

pruef('Kopie ist weg', S.songs.has('s2'), false);
pruef('Bleibender ist da', S.songs.has('s1'), true);
pruef('Genre aus der Kopie uebernommen', S.songs.get('s1').genre, 'House');
pruef('eigene Werte unangetastet', S.songs.get('s1').bpm, 126);
pruef('Selbstschleife entfernt', S.trans.has('t3'), false);
pruef('doppelte Linie vereint (die bessere bleibt)', S.trans.has('t2') && !S.trans.has('t1'), true);
pruef('umgehaengte Linie zeigt richtig', (S.trans.get('t4')||{}).from, 's1');
pruef('Linien insgesamt', S.trans.size, 2);
pruef('Set zeigt auf den Bleibenden', S.sets.get('set1').songs, ['s1','s3','s1']);
pruef('Pfad mitgezogen', ui.trail, ['s1','s3']);

// Richtung: A→B und B→A sind zwei Wege und muessen beide ueberleben
S.songs = new Map(Object.entries({
  r1: { id:'r1', artist:'Magdalena', title:'Tell Me How You Want It', rbId:'7' },
  r2: { id:'r2', artist:'Diynamic Music', title:'Magdalena - Tell Me How You Want It' },
  r3: { id:'r3', artist:'Fred again..', title:'Rumble' },
}));
S.trans = new Map(Object.entries({
  h1: { id:'h1', from:'r1', to:'r3', status:'sitzt', rating:4 },          // hin
  h2: { id:'h2', from:'r3', to:'r2', status:'uebe',  rating:2, notes:'Echo Out' }, // zurueck, auf die Kopie
  h3: { id:'h3', from:'r3', to:'r1', status:'uebe',  rating:5, technique:'EQ-Swap' }, // faellt mit h2 zusammen
}));
S.sets = new Map(); ui.trail = [];
await mod.legeDoppelZusammen(mod.findeDoppel());
const wege = [...S.trans.values()].map(t => t.from + '>' + t.to).sort();
const bleibt = [...S.songs.keys()][0];
pruef('beide Richtungen ueberleben', wege, [bleibt + '>r3', 'r3>' + bleibt]);
const rueck = [...S.trans.values()].find(t => t.to === bleibt);
pruef('Bewertung der besseren Linie', rueck.rating, 5);
pruef('Technik der besseren bleibt', rueck.technique, 'EQ-Swap');
pruef('Notiz der anderen geht nicht verloren', String(rueck.notes || '').includes('Echo Out'), true);

// Der Interpret darf nach dem Zusammenlegen nicht doppelt dastehen
// Gewinnt die Kopie mit dem Label im Feld, muss trotzdem der Interpret
// durchkommen, den die andere Kopie kennt - sonst macht das Zusammenlegen
// den Eintrag schlechter, als er vorher war.
S.songs = new Map(Object.entries({
  a1: { id:'a1', artist:'Diynamic Music', title:'Magdalena - Tell Me How You Want It', rbId:'42', genre:'House', spUrl:'x' },
  a2: { id:'a2', artist:'Magdalena', title:'Tell Me How You Want It' },
}));
S.trans = new Map(); S.sets = new Map();
await mod.legeDoppelZusammen(mod.findeDoppel());
const uebrig = [...S.songs.values()][0];
pruef('nur noch ein Lied', S.songs.size, 1);
pruef('Interpret im Feld', uebrig.artist, 'Magdalena');
pruef('Titel ohne vorangestellten Interpreten', uebrig.title, 'Tell Me How You Want It');

console.log('\n' + (f.length ? f.length + ' FEHLER' : 'alles richtig'));
fehler += f.length;

}

process.exit(fehler ? 1 : 0);
