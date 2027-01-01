// Netlify build: copy the static site into dist/ so node_modules and the
// function source are not published as pages. Everything else is copied as is,
// so a new top-level folder ships without touching this file.
import { cpSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { syncShell } from './site-shell.mjs';

syncShell(); // header, menu and shared <head> lines on every page
const SKIP = new Set(['node_modules', 'netlify', 'dist', 'tests', 'tools', 'package.json', 'package-lock.json', 'netlify.toml']);
rmSync('dist', { recursive: true, force: true });
mkdirSync('dist');
for (const f of readdirSync('.')) if (!SKIP.has(f) && !f.startsWith('.')) cpSync(f, `dist/${f}`, { recursive: true });

// The API only accepts reviews of places on the map, so give it the list.
// The key must match placeKey() in account/account.js.
const src = readFileSync('index.html', 'utf8');
const block = src.slice(src.indexOf('/* PLACES:START */'), src.indexOf('/* PLACES:END */'));
const places = new Function(block + '; return PLACES;')();
const slug = s => String(s).toLowerCase().normalize('NFKD').replace(/[\u0300-\u036f]/g,'').replace(/&/g,' and ').replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'');
writeFileSync('netlify/places.json', JSON.stringify(Object.fromEntries(places.map(p => [`${slug(p.name)}--${slug(p.city)}`, [p.name, p.type]]))));
console.log(`dist/ ready, ${places.length} places`);
