import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { compactSecondaryCount } from '../src/utils/dashboardNewsLayout.js';

const read = (path) => readFileSync(new URL('../' + path, import.meta.url), 'utf8');
const hub = read('src/components/DashboardNewsHub.jsx');
const page = read('src/pages/WorkDashboard.jsx');
const css = read('src/styles/dashboard-newsroom-editorial-20261023.css');

assert.match(hub, /items\.slice\(1, 1 \+ secondaryCount\)/, 'Use additional real feed stories');
assert.match(hub, /ResizeObserver\(syncCount\)/, 'Update the number of headlines when the lead resizes');
for (const [height, desktop, expected] of [[0,true,3],[288,true,3],[460,true,4],[650,true,6],[768,true,8],[1000,true,9],[650,false,3]]) {
  assert.equal(compactSecondaryCount(height, desktop), expected);
}
assert.match(hub, /dnh dnh-editorial/, 'Dedicated scoped design class');
assert.doesNotMatch(hub, /dnh-image-backdrop/, 'No duplicate blurred news image');
const compact = hub.slice(hub.indexOf('!expanded ? <div className="dnh-grid">'), hub.indexOf(' : <div className="dnh-full">'));
assert.match(compact, /dnh-featured/);
assert.match(compact, /dnh-story/);
assert.doesNotMatch(compact, /dnh-story-summary/, 'Compact secondary headlines should not repeat full summaries');
assert.match(hub, /role="tablist"/, 'News channels remain available');
assert.match(hub, /setSelected\(item\)/, 'Focused article reader preserved');
assert.match(hub, /dnh-full-grid/, 'Expanded newsroom preserved');
assert.match(hub, /\/api\/news-feed/, 'Backend news feed preserved');
assert.match(hub, /\/api\/news-article/, 'Backend article reader preserved');

const imports = [...page.matchAll(/import '\.\.\/styles\/([^']+\.css)';/g)].map((m) => m[1]);
assert.equal(imports[6], 'dashboard-newsroom-editorial-20261023.css',
  'Newsroom still follows the six original editorial CSS layers');
assert.deepEqual(imports.slice(7), ['dashboard-hero-cms.css', 'dashboard-hero-minimal-20261023.css', 'dashboard-hero-typography.css', 'dashboard-align-homeroom-edges.css', 'dashboard-hue-editorial.css', 'dashboard-hero-hue-panorama.css', 'dashboard-thpt-workspace.css'],
  'Dashboard-specific Huế presentation follows layout and preserves the compact Newsroom rules');
const hue = read('src/styles/dashboard-hue-editorial.css');
assert.match(hue, /\.app-shell\[data-route="dashboard"\]\[data-hue-editorial="on"\] \.gd-hue-editorial .*\.dnh-grid/);
assert.doesNotMatch(hue, /grid-template-(columns|rows)\s*:/, 'Huế styles do not override Newsroom card geometry');
assert.match(css, /dnh\.dnh-editorial:not\(\.is-expanded\) \.dnh-grid/);
assert.match(css, /grid-template-columns: minmax\(0, 1\.14fr\) minmax\(0, \.86fr\)/);
assert.match(css, /grid-template-rows: auto minmax\(0, 1fr\)/);
assert.match(css, /max-height: clamp\(260px, 36vw, 540px\)/);
assert.match(css, /object-fit: contain/);
assert.doesNotMatch(css, /dnh-image-backdrop|filter:\s*blur\(/, 'No blurred duplicate layer');
assert.match(css, /grid-auto-rows: minmax\(96px, 1fr\)/);
assert.match(css, /\.dnh-story-summary\s*\{\s*display: none/);
assert.match(css, /@media \(max-width: 980px\)/);
assert.match(css, /@media \(max-width: 620px\)/);
assert.match(css, /max-height: 360px/, 'Responsive image height guard');
assert.match(css, /:focus-visible/);
assert.doesNotMatch(css, /(^|\n)\s*(html|body|\:root)\s*\{/m, 'No global style overrides');
assert.equal((css.match(/\{/g) || []).length, (css.match(/\}/g) || []).length, 'Newsroom CSS balanced');
console.log('PASS: adaptive readable secondary stories, adaptive original-ratio lead without blurred sidebars, scoped desktop/tablet/mobile rules, expanded reader preserved.');
