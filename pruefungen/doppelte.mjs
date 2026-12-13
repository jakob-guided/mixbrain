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
const mod = new Function('S', src + '\nreturn { dupName, findeDoppel, besterSong, dupKern };')(S);

let n = 0, schlecht = 0;
function pruefe(was, a, b, sollZusammen){
  n++;
  S.songs = new Map([a, b].map((x, i) => [String(i), { id: String(i), ...x }]));
  const g = mod.findeDoppel();
  const ist = g.length === 1;
  if (ist !== sollZusammen){
    schlecht++;
    console.log('  FEHLER  ' + was + '  → ' + (ist ? 'zusammengelegt' : 'getrennt') + ', erwartet: ' + (sollZusammen ? 'zusammen' : 'getrennt'));
  } else console.log('  ok      ' + was);
}

console.log('--- soll zusammen ---');
pruefe('nur Gross/Kleinschreibung', {artist:'Dom Dolla', title:'Tell Me How You Want It'}, {artist:'dom dolla', title:'tell me how you want it'}, true);
pruefe('feat. im Titel vs im Interpret', {artist:'Central Cee', title:'CRG (feat. Dave)'}, {artist:'Central Cee feat. Dave', title:'CRG'}, true);
pruefe('Akzent', {artist:'Beyoncé', title:'Halo'}, {artist:'Beyonce', title:'Halo'}, true);
pruefe('& gegen and', {artist:'Simon & Garfunkel', title:'The Boxer'}, {artist:'Simon and Garfunkel', title:'The Boxer'}, true);
pruefe('Leerzeichen und Punkt', {artist:'R.E.M.', title:'Losing  My Religion'}, {artist:'REM', title:'Losing My Religion'}, true);
pruefe('gleiche ISRC, anderer Titel', {artist:'A', title:'Was ganz anderes', isrc:'DEA621500001'}, {artist:'A', title:'Original Name', isrc:'DEA621500001'}, true);
pruefe('gleicher Rekordbox-Track', {artist:'A', title:'X', rbId:'991'}, {artist:'B', title:'Y', rbId:'991'}, true);
pruefe('gleiche Laenge', {artist:'A', title:'Song', duration:214}, {artist:'A', title:'song', duration:216}, true);

console.log('--- soll getrennt bleiben ---');
pruefe('Remix', {artist:'Fred again..', title:'Rumble'}, {artist:'Fred again..', title:'Rumble (Pete Remix)'}, false);
pruefe('Radio Edit gegen Extended', {artist:'A', title:'Song (Radio Edit)'}, {artist:'A', title:'Song (Extended Mix)'}, false);
pruefe('Live-Fassung', {artist:'A', title:'Song'}, {artist:'A', title:'Song - Live'}, false);
pruefe('Laenge weit auseinander', {artist:'A', title:'Song', duration:200}, {artist:'A', title:'Song', duration:380}, false);
pruefe('zwei verschiedene ISRC', {artist:'A', title:'Song', isrc:'DEA621500001'}, {artist:'A', title:'Song', isrc:'USRC17607839'}, false);
pruefe('anderer Interpret', {artist:'A', title:'Song'}, {artist:'B', title:'Song'}, false);
pruefe('Platzhalter ohne Interpret', {artist:'', title:'ID'}, {artist:'', title:'ID'}, false);
pruefe('Titel ohne Interpret, gleicher Name', {artist:'', title:'Unknown Track'}, {artist:'', title:'unknown track'}, false);
pruefe('ohne Interpret, aber gleiche ISRC', {artist:'', title:'ID', isrc:'DEA621500001'}, {artist:'', title:'ID', isrc:'DEA621500001'}, true);
pruefe('Instrumental', {artist:'A', title:'Song'}, {artist:'A', title:'Song (Instrumental)'}, false);

console.log('\n' + (n - schlecht) + ' von ' + n + ' richtig');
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

console.log('\n' + (f.length ? f.length + ' FEHLER' : 'alles richtig'));
fehler += f.length;

}

process.exit(fehler ? 1 : 0);
