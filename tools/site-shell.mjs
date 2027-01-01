// The header, navigation and shared <head> lines for every page, in one place.
//
// Pages carry marker pairs; syncShell() fills them in the source files, so a
// page also opens correctly without a build:
//   <!-- site:head --> ... <!-- /site:head -->
//   <!-- site:header map --> ... <!-- /site:header -->    (map | guides | community | none)
// `npm run build` runs it. To change the name, logo or menu, edit this file
// and build; never edit between the markers by hand.
import { existsSync, readdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';

export const NAME = 'PawSpots';
const MARK = '<svg width="18" height="18" viewBox="0 0 24 24" fill="#fff" aria-hidden="true"><ellipse cx="12" cy="15.8" rx="5.1" ry="4.3"/><circle cx="5.9" cy="10.8" r="2.1"/><circle cx="9.9" cy="7.6" r="2.25"/><circle cx="14.1" cy="7.6" r="2.25"/><circle cx="18.1" cy="10.8" r="2.1"/></svg>';

const icon = (d, s = 18) => `<svg width="${s}" height="${s}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;
const TABS = [
  ['map', '', 'Map', '<path d="M12 21s-7-5.5-7-11a7 7 0 0 1 14 0c0 5.5-7 11-7 11z"/><circle cx="12" cy="10" r="2.5"/>'],
  ['guides', 'guides/', 'Guides', '<path d="M4 5.5A2.5 2.5 0 0 1 6.5 3H20v15H6.5A2.5 2.5 0 0 0 4 20.5z"/><path d="M4 20.5V5.5M8 7h8M8 11h6"/>'],
  ['community', 'community/', 'Community', '<path d="M4 5h16v11H9l-5 4z"/>'],
];
const GLASS = icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>', 16);
const CLEAR = '<button class="clear" id="qclear" type="button" aria-label="Clear search" hidden>' + icon('<path d="M6 6l12 12M18 6 6 18"/>', 16) + '</button>';
const field = (id, label, hint, extra) => `${GLASS}<label class="sr-only" for="${id}">${label}</label><input id="${id}" placeholder="${hint}" autocomplete="off" autocorrect="off" spellcheck="false"${extra}>`;
const SEARCH = {
  map: () => `<div class="searchwrap"><div class="searchbox">${field('search', 'Search by city or ZIP code', 'City or ZIP', ' role="combobox" aria-expanded="false" aria-controls="suggest" aria-autocomplete="list"')}</div><div class="suggest" id="suggest" role="listbox" aria-label="Area suggestions"></div></div>`,
  guides: rel => `<form class="searchwrap" role="search" action="${rel}guides/"><div class="searchbox">${field('q', 'Search parks by name, state or town', 'Park, state or town', ' name="q" type="search"')}${CLEAR}</div></form>`,
  community: rel => `<form class="searchwrap" role="search" action="${rel}community/"><div class="searchbox">${field('q', 'Search community posts', 'Search posts', ' name="q" type="search"')}${CLEAR}</div></form>`,
  none: () => '',
};

export const head = rel => `<style>@media(prefers-reduced-motion:no-preference){@view-transition{navigation:auto}}</style>
<meta name="color-scheme" content="light">
<meta name="theme-color" content="#317a45">
<link rel="icon" href="${rel}favicon.svg" type="image/svg+xml">
<link rel="icon" href="${rel}favicon-32.png" sizes="32x32" type="image/png">
<link rel="apple-touch-icon" href="${rel}apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bricolage+Grotesque:opsz,wght@12..96,400..800&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${rel}site/site.css">
<link rel="stylesheet" href="${rel}account/account.css">
<script src="${rel}site/site.js" defer></script>
<script src="${rel}account/account.js" defer></script>
<script type="speculationrules">{"prefetch":[{"source":"document","where":{"selector_matches":".nav a:not([data-tab=map]), .gcard"},"eagerness":"moderate"},{"source":"document","where":{"selector_matches":".nav a[data-tab=map], .logo"},"eagerness":"conservative"}]}</script>`;

export const header = (section, rel) => `<header class="topbar">
  <a class="logo" href="${rel || './'}" aria-label="${NAME} home"><span class="mark">${MARK}</span><span class="word">${NAME}</span></a>
  <nav class="nav" aria-label="Site">
${TABS.map(([id, path, label, d]) => `    <a href="${rel + path || './'}" data-tab="${id}"${id === section ? ' aria-current="page"' : ''}>${icon(d)}${label}</a>`).join('\n')}
  </nav>
  ${SEARCH[section](rel)}
  <div class="pa-acct"><button type="button" class="pa-acctbtn" aria-haspopup="menu" aria-expanded="false" aria-label="Account">${icon('<circle cx="12" cy="8" r="4"/><path d="M4 21c0-4 3.6-7 8-7s8 3 8 7"/>')}</button></div>
</header>`;

export function fillShell(html, rel){
  return html
    .replace(/(<!-- site:head -->)[\s\S]*?(<!-- \/site:head -->)/, (_, a, b) => `${a}\n${head(rel)}\n${b}`)
    .replace(/(<!-- site:header (\w+) -->)[\s\S]*?(<!-- \/site:header -->)/, (_, a, s, b) => `${a}\n${header(s, rel)}\n${b}`);
}

export function pages(root = '.'){
  const sub = d => existsSync(join(root, d)) ? readdirSync(join(root, d), { recursive: true }).filter(f => f.endsWith('index.html')).map(f => join(root, d, f)) : [];
  return [join(root, 'index.html'), ...sub('guides'), ...sub('community'), ...sub('admin')];
}
export function syncShell(root = '.'){
  for (const f of pages(root)) {
    const rel = relative(dirname(f), root).replace(/\\/g, '/');
    const old = readFileSync(f, 'utf8'), now = fillShell(old, rel ? rel + '/' : '');
    if (now !== old) writeFileSync(f, now);
  }
}
