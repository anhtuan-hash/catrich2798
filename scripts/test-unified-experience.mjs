import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {currentSharedVersion,defaultSharedVersion,nextSharedVersion} from '../src/features/timetable/syncClient.mjs';
import {sessionForRequest} from '../src/utils/sessionForRequest.mjs';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const rows=[
 {id:'old',week_label:'TKB TUẦN 02 - Ngày áp dụng: 21/12/2026',week_id:'2',exported_at:'2026-12-25T00:00:00Z'},
 {id:'old-new',week_label:'TKB TUẦN 02 - Ngày áp dụng: 21/12/2026',week_id:'2',exported_at:'2026-12-25T01:00:00Z'},
 {id:'next',week_label:'TKB TUẦN 03 - Ngày áp dụng: 28/12/2026',week_id:'3',exported_at:'2026-12-25T00:00:00Z'}
];
assert.equal(currentSharedVersion(rows,'2026-12-26').id,'old-new');
assert.equal(defaultSharedVersion(rows,'2026-12-26').id,'old-new');
assert.equal(defaultSharedVersion(rows,'2027-01-01').id,'next');
assert.equal(defaultSharedVersion(rows,'2026-12-18').id,'old-new');
assert.equal(defaultSharedVersion(rows,'2027-01-04').id,'next');
assert.equal(currentSharedVersion(rows,'2027-01-04'),null);
assert.equal(nextSharedVersion(rows,rows,'old').id,'old');
const fresh={access_token:'fresh',user:{id:'a'},expires_at:10000};
const expired={access_token:'old',user:{id:'a'},expires_at:100};
let refreshes=0;
const auth={getSession:async()=>({data:{session:expired}}),refreshSession:async()=>{refreshes++;return{data:{session:fresh}}}};
assert.equal(await sessionForRequest(auth,{owner:'a',now:100000}),fresh);
assert.equal(refreshes,1);
assert.equal(await sessionForRequest(auth,{owner:'b',now:100000}),null);
assert.equal(await sessionForRequest({getSession:()=>({data:{session:expired}}),refreshSession:()=>({data:{session:{...fresh,user:{id:'b'}}}})},{owner:'a',now:100000}),null);
assert.equal(await sessionForRequest({getSession:()=>({data:{session:fresh}}),refreshSession:()=>{throw Error('unneeded')}},{owner:'a',now:100000}),fresh);
const src=read('src/utils/launcherPreferences.js').replace(/^import .*;\r?\n/gm,'');
let joined=0,removed=0,callback;
globalThis.__launcherMock={channel(){joined++;return {on(_event,_filter,cb){callback=cb;return this},subscribe(){return this}}},removeChannel:async()=>{removed++}};
globalThis.window={addEventListener(){},removeEventListener(){},localStorage:{getItem:()=>null,setItem(){}}};
const launcher=await import('data:text/javascript;base64,'+Buffer.from('const isSupabaseConfigured=true,supabase=globalThis.__launcherMock;\n'+src).toString('base64'));
const results=[];
const off1=launcher.subscribeLauncherConfig(()=>results.push('one'));
const off2=launcher.subscribeLauncherConfig(()=>results.push('two'));
assert.equal(joined,1);
callback({new:{config:{pinned:[],hidden:[],order:[],nav:[]}}});
assert.deepEqual(results,['one','two']);
off1();assert.equal(removed,0);off2();await new Promise(resolve=>setTimeout(resolve,0));assert.equal(removed,1);
const off3=launcher.subscribeLauncherConfig(()=>{});assert.equal(joined,2);off3();
delete globalThis.__launcherMock;
delete globalThis.window;
assert.match(read('src/styles/GlobalMotionSystem.css'),/ttcm-app-page[\s\S]*transition-property:scale,translate/);
assert.match(read('src/components/GlobalNavigationSharedFit.css'),/flex:1 1 0!important/);
assert.match(read('src/pages/LessonCheckStudio.jsx'),/focusFilter === 'other'/);
assert.match(read('src/features/timetable/WeekFocus.jsx'),/visibleTeam/);
assert.match(read('src/features/timetable/TimetablePage.jsx'),/defaultSharedVersion\(list,todayKey\(\)\)/);
assert.match(read('src/components/settings/SettingsLauncherHome.jsx'),/sl2-inline-search/);
console.log('PASS: current-week selection, session identity, single realtime channel, scoped UI and regression contracts.');
