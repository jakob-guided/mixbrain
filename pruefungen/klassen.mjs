/* Sucht Klassen-Selektoren, die auf nichts zeigen.

   Anlass: nach dem Umbenennen stand im Code noch
   `form.querySelectorAll('.sp')`, waehrend das Markup laengst `class="pick"`
   hiess. querySelectorAll ohne Treffer ist kein Fehler - es gibt eine leere
   Liste zurueck. Die Schleife lief also nie, lautlos, und das Suchfeld bekam
   keinen Lauscher. Weder node --check noch die anderen Pruefungen sehen das.

   Aufruf: node pruefungen/klassen.mjs [datei] */
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';

const hier = path.dirname(fileURLToPath(import.meta.url));
const datei = process.argv[2] || path.join(hier, '..', '..', 'mixbrain.html');
const seite = fs.readFileSync(datei, 'utf8');

/* Alles, was irgendwo eine Klasse vergibt: class="…", classList.add('…'),
   className = '…', und die Stilvorlagen selbst. */
const vergeben = new Set();
for (const m of seite.matchAll(/class="([^"]*)"/g))
  for (const c of m[1].split(/[\s${}'"`()?:+]+/)) if (c && /^[a-zA-Z][\w-]*$/.test(c)) vergeben.add(c);
for (const m of seite.matchAll(/classList\.(?:add|remove|toggle|contains)\(([^)]*)\)/g))
  for (const c of m[1].matchAll(/['"]([\w-]+)['"]/g)) vergeben.add(c[1]);
for (const m of seite.matchAll(/className\s*=\s*['"]([^'"]*)['"]/g))
  for (const c of m[1].split(/\s+/)) if (c) vergeben.add(c);
for (const m of seite.matchAll(/^\s*\.([\w-]+)[\s,{:.]/gm)) vergeben.add(m[1]);

/* Alles, wonach der Code sucht: querySelector('.x'), closest('.x') … */
const gesucht = new Map();
const zeilen = seite.split('\n');
zeilen.forEach((z, i) => {
  for (const m of z.matchAll(/(?:querySelector|querySelectorAll|closest|matches)\(\s*'([^']*)'/g)){
    for (const c of m[1].matchAll(/\.([\w-]+)/g))
      if (!gesucht.has(c[1])) gesucht.set(c[1], i + 1);
  }
});

const tot = [...gesucht].filter(([c]) => !vergeben.has(c));
console.log('--- Klassen-Selektoren ---');
console.log('  ' + gesucht.size + ' gesucht, ' + vergeben.size + ' vergeben');
if (!tot.length){ console.log('  ok      jeder Selektor zeigt auf etwas'); process.exit(0); }
for (const [c, z] of tot) console.log('  FEHLER  „.' + c + '“ (Zeile ' + z + ') kommt im Markup nicht vor');
console.log('\n' + tot.length + ' tote Selektoren – querySelectorAll meldet das nicht.');
process.exit(1);
