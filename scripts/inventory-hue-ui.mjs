import { readFileSync, readdirSync, statSync, writeFileSync } from 'node:fs';
import { dirname, extname, join, posix, resolve } from 'node:path';
import ts from 'typescript';
import { APPS, SPECIAL_TOOLS } from '../src/data/apps.js';
import { isRetiredApp } from '../src/data/retiredApps.js';

const root = resolve(import.meta.dirname, '..');
const read = file => readFileSync(resolve(root, file), 'utf8');
const walk = dir => readdirSync(resolve(root, dir), { withFileTypes: true })
  .flatMap(entry => entry.isDirectory() ? walk(posix.join(dir, entry.name)) : [posix.join(dir, entry.name)])
  .sort();

function resolveImport(from, specifier) {
  if (!specifier.startsWith('.') && !specifier.startsWith('/src/')) return;
  const base = specifier.startsWith('/src/') ? specifier.slice(1) : posix.normalize(join(dirname(from), specifier));
  return [base, ...['.js', '.jsx', '.ts', '.tsx', '.css', '.json'].map(ext => base + ext),
    ...['index.js', 'index.jsx', 'index.ts', 'index.tsx'].map(file => posix.join(base, file))]
    .find(candidate => statSync(resolve(root, candidate), { throwIfNoEntry: false })?.isFile());
}

const files = walk('src').filter(file => /\.[jt]sx?$/.test(file));
const direct = new Map();
const domBridges = [];
const overlays = [];
const jsx = [];
for (const file of files) {
  const source = read(file);
  const imports = ts.preProcessFile(source, true, true).importedFiles
    .map(({fileName}) => resolveImport(file, fileName)).filter(Boolean);
  direct.set(file, [...new Set(imports)].sort());

  const found = [];
  for (const [label, expression] of [
    ['portal', /\b(?:createPortal|ReactDOM\.createPortal)\s*\(/],
    ['dialog', /role\s*=\s*["'](?:alert)?dialog["']|<dialog\b|\baria-modal\b/],
    ['overlay/drawer', /\b(?:overlay|drawer|popover|tooltip|toast|backdrop)\b/i],
    ['conditional state', /\b(?:loading|emptyState|errorState|isEmpty|canManage|isAdmin|accessDenied)\b/],
  ]) {
    if (expression.test(source)) found.push(label);
  }
  if (/\.[jt]sx$/.test(file)) {
    jsx.push(file);
    if (found.length) overlays.push({ source: file, signals: found });
  } else if (/\b(?:createElement|innerHTML|insertAdjacentHTML|attachShadow)\b/.test(source)) {
    domBridges.push(file);
  }
}

const fromHTML = [...read('index.html').matchAll(/<(script|link)\b[^>]*?\b(?:src|href)=["']([^"']+)["']/g)]
  .map(([, , url]) => url)
  .filter(url => url.startsWith('/'))
  .map(url => url.split('?')[0].slice(1));
const queue = fromHTML.filter(file => file.startsWith('src/'));
const reachable = new Set();
while (queue.length) {
  const file = queue.pop();
  if (reachable.has(file)) continue;
  reachable.add(file);
  queue.push(...(direct.get(file) || []));
}

const main = read('src/main.jsx');
function collectConstants(symbol) {
  const declaration = main.match(new RegExp('const ' + symbol + ' = (?:new Set\\()?(\\[[^\\n]+\\])'));
  return [...(declaration?.[1] || '').matchAll(/'([^']+)'/g)].map(([, name]) => name);
}
const publicRoutes = new Set(collectConstants('PUBLIC_ROUTES'));
const retiredOnBrian = new Set(['attendance', 'slideshow', 'photo-slideshow', 'immersive-gallery',
  'gallery-create', 'museum-lab', 'nguyen-anh-tuan-bai-du-thi-stem-steam-day-hoc-so-2026-2027']);
const routes = collectConstants('ROUTES').map(route => ({
  path: '#/' + route,
  guard: retiredOnBrian.has(route) ? 'disabled by main-site policy'
    : publicRoutes.has(route) ? 'public route; host and role conditions may also apply' : 'authentication and permission checks',
  hasDirectRenderCondition: main.includes(`currentRoute === '${route}'`),
}));
routes.push({ path: '#/work-hub?view=schedule', guard: 'alias opening a dashboard portal' });
routes.push({ path: '#/tool/:slug', guard: 'runtime catalog, visibility and route permission checks' });

const catalog = [...APPS, ...SPECIAL_TOOLS].map(({slug, route, url, title, ...rest}) => ({
  slug: slug || null, route: route || null, title: title || rest.name || null,
  external: typeof url === 'string' && url.startsWith('http'),
  retired: isRetiredApp({slug, route, url, title, ...rest}) || retiredOnBrian.has(slug || route),
}));

const configuration = JSON.parse(read('vercel.json'));
const inventory = {
  provenance: 'Static source inventory. Signals and import reachability require browser and permission verification.',
  routes,
  routesAndRewrites: [...(configuration.redirects || []), ...(configuration.rewrites || [])].map(rule => rule.source),
  catalog,
  htmlEntryAssets: fromHTML.sort(),
  standaloneHtml: walk('public').filter(file => extname(file) === '.html'),
  importedStyles: [...reachable].filter(file => file.endsWith('.css')).sort(),
  jsx: jsx.map(source => ({ source, reachableFromHtmlEntries: reachable.has(source) })),
  overlays: overlays.map(entry => ({ ...entry, reachableFromHtmlEntries: reachable.has(entry.source) })),
  domBridges,
};
const output = process.argv[2];
if (!output) {
  console.log(JSON.stringify(inventory, null, 2));
} else {
  writeFileSync(output, JSON.stringify(inventory, null, 2) + '\n');
  console.log(JSON.stringify(Object.fromEntries(Object.entries(inventory)
    .filter(([, value]) => Array.isArray(value)).map(([key, value]) => [key, value.length]))));
}
