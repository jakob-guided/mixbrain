/* Prueft die Regel, die den Interpreten aus dem Titel holt.
   Liest den Code direkt aus mixbrain.html. Aufruf: node pruefungen/interpreten.mjs

   Die Faelle stammen aus Jakobs echten Daten. Der untere Block ist der
   wichtige: dort steht, was die Regel NICHT anfassen darf. Einfach am
   Bindestrich zu trennen waere bei etwa der Haelfte falsch gewesen. */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
const hier = path.dirname(fileURLToPath(import.meta.url));
const seite = fs.readFileSync(path.join(hier, '..', '..', 'mixbrain.html'), 'utf8');

const dopStart = seite.indexOf('Doppelte Lieder zusammenlegen');
const intStart = seite.indexOf('Interpret aus dem Titel holen');
if (dopStart < 0 || intStart < 0){ console.error('Abschnitt fehlt in mixbrain.html.'); process.exit(2); }
const src = seite.slice(seite.lastIndexOf('/*', dopStart), seite.indexOf('const dopZeile')) +
            seite.slice(seite.lastIndexOf('/*', intStart), seite.indexOf('let intVor'));

const S = { songs: new Map(), trans: new Map(), sets: new Map(), playlists: new Map() };
const mod = new Function('S','put','del','changed',
  src + '\nreturn { findeInterpreten };')(S, async () => {}, async () => {}, () => {});

let n = 0, schlecht = 0;
/* umfeld = weitere Lieder, aus denen die Regel ihre Belege zieht */
function pruefe(was, song, umfeld, erwartet){
  n++;
  const alle = [{ id: 'x', ...song }, ...umfeld.map((u, i) => ({ id: 'u' + i, ...u }))];
  S.songs = new Map(alle.map(s => [s.id, s]));
  const v = mod.findeInterpreten().find(v => v.s.id === 'x');
  const ist = v ? v.artist + ' | ' + v.titel : 'unangetastet';
  if (ist !== erwartet){
    schlecht++;
    console.log('  FEHLER  ' + was + '\n            ist:      ' + ist + '\n            erwartet: ' + erwartet);
  } else console.log('  ok      ' + was);
}

const JAMBACK = [{ artist: 'Jamback', title: 'Irgendwas anderes' }];

console.log('--- soll berichtigt werden (echte Faelle aus dem Brain) ---');
pruefe('Label im Feld, Interpret im Titel',
  { artist: 'CircoLoco Records', title: 'Jamback - Positive' }, JAMBACK, 'Jamback | Positive');
pruefe('SoundCloud-Nutzername im Feld',
  { artist: 'oguzhanakbal', title: 'Blaze - Lovelee Dae' }, [{ artist: 'Blaze', title: 'X' }], 'Blaze | Lovelee Dae');
pruefe('Playlistname im Feld',
  { artist: "Songs That Aren't On Spotify", title: 'Justin Bieber - Beauty And A Beat' },
  [{ artist: 'Justin Bieber', title: 'X' }], 'Justin Bieber | Beauty And A Beat');
pruefe('Remixer im Feld, Interpret im Titel',
  { artist: 'Riordan', title: 'Luuk Van Dijk - Disco Tetris (Riordan Remix)' },
  [{ artist: 'Luuk Van Dijk', title: 'X' }], 'Luuk Van Dijk | Disco Tetris (Riordan Remix)');
pruefe('Gedankenstrich statt Bindestrich',
  { artist: 'Toolroom Records', title: 'Weiss – Feel My Needs (Purple Disco Machine Remix)' },
  [{ artist: 'Weiss', title: 'X' }], 'Weiss | Feel My Needs (Purple Disco Machine Remix)');
pruefe('Interpret doppelt vorangestellt',
  { artist: 'Marc Gallego', title: 'GORDO x Kyla - GORDO x Kyla - Do you mind (remix)' },
  [{ artist: 'GORDO x Kyla', title: 'X' }], 'GORDO x Kyla | Do you mind (remix)');
pruefe('Feld stimmt schon, Titel wiederholt es',
  { artist: 'FEZZO', title: 'FEZZO - Kids' }, [], 'FEZZO | Kids');

console.log('--- darf NICHT angefasst werden (sonst wird es falsch) ---');
pruefe('Titel zuerst, Interpret hinten',
  { artist: 'Gor', title: 'Children - Robert Miles' }, [], 'unangetastet');
pruefe('Titel und Fassung',
  { artist: 'Dominica', title: 'Gotta Let You Go - Club Mix' }, [], 'unangetastet');
pruefe('Titel und Label',
  { artist: 'H.o.s.h.', title: 'The Valve - Diynamic' }, [], 'unangetastet');
pruefe('Titel und Label, Feld war richtig',
  { artist: 'Dennis Ferrer', title: 'Sinfonia Della Notte - Strictly Rhythm (2009)' }, [], 'unangetastet');
pruefe('Titel und Remix-Klammer',
  { artist: '(un)released 4', title: 'So Good - (JØRD Remix)' }, [], 'unangetastet');
pruefe('langer Titel, Zusatz hinten',
  { artist: 'DJ Koze', title: 'Drone me up, Flashy (&ME Remix) - Snippet' }, [], 'unangetastet');
pruefe('Titel und Plattenfirma',
  { artist: 'DJ Mujava', title: 'Township Funk - Warp' }, [], 'unangetastet');
pruefe('gar kein Bindestrich',
  { artist: 'CircoLoco Records', title: 'Positive' }, JAMBACK, 'unangetastet');

console.log('');
console.log((n - schlecht) + ' von ' + n + ' richtig');
process.exit(schlecht ? 1 : 0);
