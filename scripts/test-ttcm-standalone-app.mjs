import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const main=read('src/main.jsx'), ttcm=read('src/components/GlobalTtcmNavigationTab.jsx'), css=read('src/components/TtcmStandaloneApp.css'), gallery=read('src/components/TtcmDigitalGallery.css'), catalog=read('src/data/appVisibilityRegistry.js');
assert.match(main,/id="ttcm-app-host"/);
assert.doesNotMatch(main,/if \(routeOnly === 'work-hub'\)/);
assert.match(main,/authReady && canAccessRoute && currentRoute === 'work-hub'/);
assert.match(ttcm,/const panel = open && pageHost/);
assert.match(ttcm,/pageHost,\s*\)/);
assert.doesNotMatch(ttcm,/bes-ttcm-hub-open|className="ttcm-m3-layer"/);
assert.match(ttcm,/data-av-dashboard-size="true"/);
assert.match(css,/object-fit:contain/);
assert.match(catalog,/slug: 'ttcm-hub', route: 'work-hub'/);
assert.equal((ttcm.match(/subscribeTable\(\{ key: `ttcm-feed-/g)||[]).length,1);
assert.equal((ttcm.match(/subscribeTable\(\{ key: `ttcm-responses-/g)||[]).length,1);
for(const tab of ['feed','schedule','personnel','history']) assert.ok(ttcm.includes("setWorkspaceView('"+tab+"')"));
console.log('PASS TTCM standalone route, existing data owner, access host, four tabs and hero');

// The user approved Huế Digital Gallery instead of the original three-column mockup.
// Keep the same local data projections and shared schedule/personnel/document-flow guarantees.
assert.match(ttcm,/className="ttcm-gallery"/);
assert.match(ttcm,/className="ttcm-gallery-dock"/);
assert.match(ttcm,/const recentTeacherFiles = useMemo/);
assert.match(ttcm,/if \(!manager\) return \[\]/);
assert.match(gallery,/grid-template-areas: 'inbox reader' 'inbox dock'/);
assert.match(gallery,/grid-template-areas: 'inbox' 'reader' 'dock'/);
assert.doesNotMatch(css,/\.hue-footer|\.brian-nav|\.bes-top-chrome/);
assert.doesNotMatch(gallery,/\.hue-footer|\.brian-nav|\.bes-top-chrome|\.ttcm-app-hero/);
console.log('PASS approved gallery workspace, role-scoped local projections, isolated styling');

assert.match(css,/Editorial V2: single scroll contract/);
assert.match(css,/\.ttcm-app-workspace\{display:flex!important;flex-direction:column!important;height:auto!important/);
assert.match(css,/#dashboard-personnel-v2 \.pgt-table-card\{overflow-x:auto!important/);
assert.match(css,/\.work-schedule-daily-list\{min-height:0!important;height:auto!important;overflow:visible!important/);
assert.match(ttcm,/data-ttcm-view=\{workspaceView\}/);
assert.match(gallery,/width: 100%; min-width: 0; height: auto/);
assert.match(gallery,/\.ttcm-gallery-fulltext > div \{ white-space: pre-wrap/);
assert.match(gallery,/\.ttcm-gallery-shelf \{[^}]*overflow-x: auto/s);
assert.match(ttcm,/const visibleFeedItems = feedExpanded \|\| selectedFeedIndex >= 5 \? filteredItems : filteredItems.slice\(0, 5\)/);
assert.match(ttcm,/visibleFeedItems.map/);
assert.match(ttcm,/selectedAttachments.map/);
assert.match(ttcm,/value=\{filter\}/);
console.log('PASS natural document flow, expandable list, full attachments, all filters');
await import('./test-ttcm-reader-two-column-ui.mjs');
