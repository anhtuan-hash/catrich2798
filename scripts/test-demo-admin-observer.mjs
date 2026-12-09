import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const ui=read('src/components/AdminObserverEntry.jsx');
const nav=read('src/components/GlobalCompactNavigation.jsx');
const main=read('src/main.jsx');
const sql=read('scripts/sql/av-admin-observer-readonly.sql');
assert.match(ui,/demo@accounts\.brianenglish\.studio/);
assert.match(nav,/demo@accounts\.brianenglish\.studio/);
assert.match(nav,/av-demo-observer-open/);
assert.match(ui,/addEventListener\('av-demo-observer-open'/);
assert.match(main,/VITE_ADMIN_OBSERVER_ENABLED === 'true'/);
assert.match(sql,/g\.observer_id = auth\.uid\(\)/);
assert.match(sql,/v\.username = 'demo'/);
assert.match(sql,/v\.must_change_password is false/);
assert.match(sql,/g\.active/);
assert.match(sql,/select v\.id,a\.id,false/);
assert.match(sql,/security invoker/);
assert.match(sql,/raise exception 'Observer module not allowed'/);
assert.doesNotMatch(ui,/\.(insert|upsert|update|delete)\s*\(/);
assert.doesNotMatch(ui,/localStorage|sessionStorage|setCurrentUser|dangerouslySetInnerHTML/);
assert.deepEqual([...new Set([...ui.matchAll(/\.rpc\('([^']+)'/g)].map(m=>m[1]))],['av_admin_observer_read']);
for(const key of ['gradebook','homeroom','ttcm','reports','learning-reports','lesson-check','question-bank','tests','work-hub','resources']){
 assert.ok(sql.includes("p_module = '"+key+"'"),key);
 assert.ok(ui.includes("'"+key+"'"),key);
}
console.log('DEMO observer static contract passed');
