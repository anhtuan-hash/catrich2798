import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(p,'utf8');
const main=read('src/main.jsx'), ttcm=read('src/components/GlobalTtcmNavigationTab.jsx'), css=read('src/components/TtcmStandaloneApp.css'), catalog=read('src/data/appVisibilityRegistry.js');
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

assert.match(ttcm,/ttcm-editorial-grid/);
assert.match(ttcm,/ttcm-editorial-rail/);
assert.match(ttcm,/const recentTeacherFiles = useMemo/);
assert.match(ttcm,/if \(!manager\) return \[\]/);
assert.match(css,/grid-template-columns:minmax\(245px,1.05fr\) minmax\(330px,1.5fr\) minmax\(190px,.85fr\)/);
assert.match(css,/data-mobile-detail-open='true'/);
assert.doesNotMatch(css,/\.hue-footer|\.brian-nav|\.bes-top-chrome/);
console.log('PASS TTCM editorial three-column workspace, role-scoped local projections and isolated styling');

assert.match(css,/Editorial V2: single scroll contract/);
assert.match(css,/\.ttcm-app-workspace\{display:flex!important;flex-direction:column!important;height:auto!important/);
assert.match(css,/\.ttcm-reader-list-scroll,\.ttcm-reader-detail-scroll\)\{flex:1 1 auto!important;min-height:0!important/);
assert.match(css,/#dashboard-personnel-v2 \.pgt-table-card\{overflow-x:auto!important/);
assert.match(css,/\.work-schedule-daily-list\{min-height:0!important;height:auto!important;overflow:visible!important/);
assert.match(jsxForScroll(), /data-ttcm-view=\{workspaceView\}/);
function jsxForScroll(){return ttcm;}
console.log('PASS TTCM shared typography, natural page scroll and independent reader scroll source contract');

assert.match(css,/Reader document flow: never crop/);
const documentFlow = css.slice(css.indexOf('/* Reader document flow:'));
assert.match(documentFlow,/\.ttcm-reader-detail-card\s*\{[^}]*height:auto!important;[^}]*overflow:visible!important;/s);
assert.match(documentFlow,/@media\(min-width:761px\)\{[\s\S]*?\.ttcm-editorial-grid\s*\{[^}]*height:auto!important;/);
assert.match(documentFlow,/\.ttcm-reader-detail-footer\s*\{[^}]*position:static!important;/s);
assert.match(documentFlow,/\.ttcm-reader-detail-scroll\s*\{[^}]*flex:1 1 0!important;[^}]*overflow-y:auto!important;/s);
console.log('PASS TTCM reader natural document flow and unclipped attachments contract');

assert.match(css,/Approved Swiss editorial V3/);
assert.match(css,/grid-template-columns:minmax\(0,1.05fr\) minmax\(0,1.6fr\) minmax\(0,1.05fr\)!important;grid-template-rows:auto!important;align-items:stretch!important/);
assert.match(ttcm,/const visibleFeedItems = feedExpanded \|\| selectedFeedIndex >= 5 \? filteredItems : filteredItems.slice\(0, 5\)/);
assert.match(ttcm,/visibleFeedItems.map/);
assert.match(ttcm,/selectedAttachments.map/);
assert.match(ttcm,/ttcm-reader-filter-select/);
console.log('PASS approved TTCM Swiss layout, expandable list, preserved full attachments and filters');
