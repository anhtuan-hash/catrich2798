import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {parseLiteral,parseGrid,parseResult,parseFrame,latestPublishedWeek,compressParameter,getCatalog,getBatch,DIRECT_ENDPOINT,pekErrorCode} from '../server/api/_pekSource.mjs';
import {syncFromPek,fingerprint,dateAt,dateKey,todayKey,preferredEntity} from '../src/features/timetable/syncClient.mjs';
import {validateSnapshot} from '../src/features/timetable/model.mjs';

const school='001063d2-0000-0000-0000-000000000000';
const frame='window.VSTKB = '+JSON.stringify({proxyBase:'/vi/thoikhoabieu/main/proxy/',sourcePageUrl:'https://vietschool.vn/thoikhoabieu/tracuuthoikhoabieu/'+school+'/18'})+';';
assert.equal(parseFrame(frame).weekId,'18');
assert.throws(()=>parseFrame(frame.replace('vietschool.vn','other.example')));
assert.throws(()=>parseFrame(frame.replace(school,'other-school')));
assert.deepEqual(Array.from(parseLiteral("[18,'hello',,true,]")),[18,'hello',null,true]);
assert.throws(()=>parseLiteral("{x:(()=>42)()}"));
assert.throws(()=>parseLiteral("{__proto__: {a:1}}"));
assert.throws(()=>parseLiteral("{x:1,x:2}"));
assert.equal(parseResult("{Type:'ServiceResult',Error:'',Data:{Type:'String',Data:'A\\'B'}}"),"A'B");
assert.throws(()=>parseResult("{Type:'ServiceResult',Error:'error',Data:null}"));
assert.equal(typeof compressParameter([school,'18']),'string');
// Legacy 16-bit padding must be preserved; this exact source request
// previously failed for the published week 16 and teacher 10.
assert.deepEqual([...compressParameter(['10','16',school])].map(c=>c.charCodeAt(0)),[7136,21575,16444,2688,11815,4144,8263,4648,13116,448,3445,248,1426,20052,30759,18468,12330,25888,25376,11896,309,12170,6182,27104,4512,822,7712,27683,15769,31272,1664,336,640,1477,3376,22745,10626,31405,14369,14881,15968,32]);
assert.throws(()=>compressParameter(["');bad()"]));
const weeks=[
  {TKBID:18,DisplayValue:'TKB 18 - Ngày áp dụng: 21/12/2026',NgayApDung:'21-12-2026',congbows:true},
  {TKBID:2,DisplayValue:'TKB 19 - Ngày áp dụng: 28/12/2026',NgayApDung:'28-12-2026',congbows:true},
  {TKBID:20,DisplayValue:'unpublished',NgayApDung:'04-01-2027',congbows:false},
];
assert.equal(latestPublishedWeek(weeks,'18').TKBID,2);
function markup(kind){
  return '<table id="'+(kind==='teacher'?'printTable':'printTableHS')+'"><tbody><tr>'+['Buổi','Tiết','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'].map(x=>'<th>'+x+'</th>').join('')+'</tr>'+
  ['S','C'].flatMap(session=>[1,2,3,4,5].map(period=>'<tr>'+(period===1?'<td rowspan="5">'+session+'</td>':'')+'<td>'+period+'</td>'+
  Array.from({length:6},(_,i)=>'<td>'+((period===1&&i===0)?(kind==='teacher'?'11A - English':'English'):'&nbsp;')+'</td>').join('')+'</tr>')).join('')+'</tbody></table>';
}
assert.equal(parseGrid(markup('class'),'class').length,11);
assert.equal(parseGrid(markup('teacher'),'teacher')[1][2],'11A - English');
assert.throws(()=>parseGrid(markup('teacher').replace('Thứ 4','Thứ 8'),'teacher'));
assert.throws(()=>parseGrid(markup('class').replace('rowspan="5"','rowspan="6"'),'class'));
const table=(columns,rows)=>JSON.stringify({Type:'ServiceResult',Error:'',Data:{Type:'DataTable',Data:{Columns:columns.map(Name=>({Name})),Rows:rows}}});
const fetcher=async(url,options)=>{
  if(!options.method)return new Response(frame);
  assert.equal(url,DIRECT_ENDPOINT);
  const method=options.body.get('functionName');
  if(method==='loadTKB')return new Response(table(Object.keys(weeks[0]),weeks.map(w=>Object.values(w))));
  if(method==='LoadGV')return new Response(table(['TeacherID','TenNguoiDung'],[[1,'Test Teacher']]));
  if(method==='LoadDSLop')return new Response(table(['LopID','TenLop'],[[2,'11A']]));
  if(method==='loadTKBGV'||method==='loadTKBHS')return new Response(JSON.stringify({Type:'ServiceResult',Error:'',Data:{Type:'String',Data:markup(method==='loadTKBGV'?'teacher':'class')}}));
  throw new Error('unexpected method');
};
// HTTP denial must not be retried or silently bypassed.
let denyCalls=0;
await assert.rejects(()=>getCatalog(async()=>{denyCalls++;return new Response('',{status:403});}),e=>pekErrorCode(e)==='PEK-WEEKS-HTTP-403');
assert.equal(denyCalls,1);
await assert.rejects(()=>getCatalog(async()=>new Response('<html>not timetable data</html>')),e=>pekErrorCode(e)==='PEK-WEEKS-FORMAT');
let retryCalls=0;
await assert.rejects(()=>getCatalog(async()=>{retryCalls++;return new Response('',{status:503});}),e=>pekErrorCode(e)==='PEK-WEEKS-HTTP-503');
assert.equal(retryCalls,2);
const catalog=await getCatalog(fetcher);assert.equal(catalog.week.id,'2');assert.equal(catalog.entities.length,2);
const records=await getBatch(catalog,0,fetcher);assert.equal(records.length,120);
assert.equal(records.filter(x=>!x.empty).length,4);
const req=async body=>body.action==='catalog'?{week:catalog.week,entities:catalog.entities,batchSize:2,token:'test'}:{offset:0,records};
const progress=[];
const snapshot=await syncFromPek({request:req,onProgress:(done,total)=>progress.push([done,total])});
assert.equal(validateSnapshot(snapshot),snapshot);assert.deepEqual(progress,[[0,2],[2,2]]);
assert.equal(fingerprint(snapshot),fingerprint({...snapshot,records:[...snapshot.records].reverse(),exportedAt:'2026-12-25T00:00:00Z'}));
// New clients can combine four tables in one Brian gateway call, but
// getBatch still fetches the source sequentially and stops on a denial.
const roster69=Array.from({length:69},(_,i)=>({kind:i%2?'class':'teacher',id:String(i+1),name:'Fixture '+i}));
const makeRecords=entities=>entities.flatMap(e=>records.filter(r=>r.kind===e.kind).map(r=>({...r,entityId:e.id,entityName:e.name})));
let offsets=[],lastProgress;
const larger=await syncFromPek({
  request:async body=>{
    if(body.action==='catalog')return {week:catalog.week,entities:roster69,batchSize:4,token:'test'};
    offsets.push(body.offset);return {offset:body.offset,records:makeRecords(roster69.slice(body.offset,body.offset+4))};
  },
  onProgress:(done,total)=>{lastProgress=[done,total];}
});
assert.equal(offsets.length,18);assert.equal(offsets.at(-1),68);
assert.equal(larger.records.length,69*60);assert.deepEqual(lastProgress,[69,69]);
const four={...catalog,batchSize:4,entities:roster69.slice(0,4)};
let upstreamCalls=0,active=0,peak=0,previousEnd=0;
const fourRecords=await getBatch(four,0,async(...args)=>{
  assert.ok(!previousEnd||Date.now()-previousEnd>=480,'keep upstream pacing');
  upstreamCalls++;active++;peak=Math.max(peak,active);
  try{return await fetcher(...args);}finally{active--;previousEnd=Date.now();}
});
assert.equal(fourRecords.length,240);assert.equal(upstreamCalls,4);assert.equal(peak,1);
let deniedBatchCalls=0;
await assert.rejects(()=>getBatch(four,0,async()=>{deniedBatchCalls++;return new Response('',{status:403});}),e=>pekErrorCode(e)==='PEK-TEACHER-GRID-HTTP-403');
assert.equal(deniedBatchCalls,1);
assert.equal((await getBatch({...catalog,batchSize:4,entities:roster69},68,fetcher)).length,60);

assert.notEqual(fingerprint(snapshot),fingerprint({...snapshot,records:snapshot.records.map((r,i)=>i===0?{...r,raw:'New lesson'}:r)}));
await assert.rejects(()=>syncFromPek({request:async body=>body.action==='batch'?{offset:0,records:records.slice(1)}:req(body)}));
let count=0;await assert.rejects(()=>syncFromPek({request:async body=>body.action==='catalog'&&++count===2?{week:{id:'3'},entities:catalog.entities}:req(body)}));
const ctrl=new AbortController();await assert.rejects(()=>syncFromPek({request:req,signal:ctrl.signal,onProgress:()=>ctrl.abort()}));
assert.equal(dateKey(dateAt('TKB - Ngày áp dụng: 21/12/2026',6)),'2026-12-25');
assert.equal(todayKey(new Date('2026-12-24T18:00:00Z')),'2026-12-25');
assert.equal(preferredEntity([{id:'x',name:'Nguyễn Anh Tuấn'}],{name:'Tuấn Nguyễn Anh'}),'x');
// Integration guards: no unauthenticated source reads and no new Vercel function.
const handler=readFileSync(new URL('../serverless-handlers/_pek-timetable-sync.js',import.meta.url),'utf8');
assert.ok(handler.indexOf('await requireApprovedUser')<handler.indexOf('await getCatalog(fetch,'));
assert.ok(handler.includes('verify(context.user.id,body.token)'));
assert.ok(readFileSync(new URL('../api/gateway.js',import.meta.url),'utf8').includes("'pek-timetable-sync': pekTimetableSync"));
const dash=readFileSync(new URL('../src/pages/WorkDashboard.jsx',import.meta.url),'utf8');
assert.ok(dash.indexOf('<DashboardWorkPlanner')<dash.indexOf('<DashboardTimetable'));
assert.ok(dash.indexOf('<DashboardTimetable') >= 0 && dash.indexOf('<DashboardTimetable') < dash.indexOf('<DashboardNewsHub'));
assert.ok(!dash.includes('<DashboardBaBaDum '), 'BaBaDum is no longer mounted on the Dashboard');
console.log('PASS: source parser, newest publication, batch integrity, cancel/reject, duplicate fingerprint, Vietnam dates, API and Dashboard integration.');


// Shared publishing is based on database roles, not the viewer's private
// snapshot or a claimed client role. A later active role overrides profile.
const {publisherIds,isPublisher,validateShared,sharedList,sharedRead,publishShared}=await import('../server/api/_pekShared.mjs');
const {nextSharedVersion}=await import('../src/features/timetable/syncClient.mjs');
const norm=role=>['admin','department_head'].includes(role)?role:'teacher';
const persons=[
  {id:'admin',role:'admin',approved:true},
  {id:'head',role:'teacher',approved:true},
  {id:'teacher',role:'teacher',approved:true},
  {id:'demoted',role:'admin',approved:true},
  {id:'pending',role:'admin',approved:false},
  {id:'locked',role:'admin',approved:true,must_change_password:true}
];
const assigned=[{user_id:'head',role:'department_head',active:true},{user_id:'demoted',role:'teacher',active:true},{user_id:'demoted',role:'admin',active:true},{user_id:'teacher',role:'admin',active:false}];
assert.deepEqual(publisherIds(persons,assigned,norm),['admin','head']);
assert.equal(isPublisher('teacher'),false);
assert.equal(isPublisher('department_head'),true);
assert.equal(validateShared(snapshot),snapshot);
assert.throws(()=>validateShared({...snapshot,records:snapshot.records.slice(1)}));
const v1={id:'a',week_label:'TKB - Ngày áp dụng: 21/12/2026',exported_at:'2026-12-25T01:00:00Z'};
const v2={id:'b',week_label:'TKB - Ngày áp dụng: 28/12/2026',exported_at:'2026-12-25T02:00:00Z'};
const v3={...v2,id:'c',exported_at:'2026-12-25T03:00:00Z'};
assert.equal(nextSharedVersion([v2,v1],[],'').id,'b');
assert.equal(nextSharedVersion([v3,v2,v1],[v2,v1],'b').id,'c');
assert.equal(nextSharedVersion([v3,v2,v1],[v2,v1],'a').id,'a');
assert.equal(nextSharedVersion([v3,v2,v1],[v2,v1],'missing').id,'c');
const sharedId='00000000-0000-0000-0000-000000000001',privateId='00000000-0000-0000-0000-000000000002';
const stored=[{id:sharedId,owner_id:'admin',payload:snapshot,week_id:snapshot.week.id},{id:privateId,owner_id:'teacher',payload:snapshot,week_id:snapshot.week.id}];
function mockDb(){
  return {from(table){
    assert.equal(table,'pek_timetable_snapshots');let rows=stored,inserted=null,projection='';
    const q={select(p){projection=p;return q;},in(k,ids){rows=rows.filter(r=>ids.includes(r[k]));return q;},contains(k,v){assert.equal(k,'payload');assert.deepEqual(v.scope,['teacher','class']);return q;},eq(k,v){rows=rows.filter(r=>r[k]===v);return q;},order(){return q;},limit(){return q;},maybeSingle(){return Promise.resolve({data:rows[0]||null});},insert(value){inserted=value;return q;},single(){assert.equal(inserted.owner_id,'head');return Promise.resolve({data:{id:sharedId}});},then(resolve){resolve({data:rows.map(r=>projection==='id,week_id,week_label,exported_at,teams_complete:payload->teamsComplete'?{id:r.id,week_id:r.week_id}:r)});}};
    return q;
  }};
}
const db=mockDb();
assert.deepEqual((await sharedList(db,['admin','head'])).map(r=>r.id),[sharedId]);
assert.equal((await sharedRead(db,['admin','head'],sharedId)).payload,snapshot);
await assert.rejects(()=>sharedRead(db,['admin','head'],privateId),e=>e.status===404);
await assert.rejects(()=>publishShared({role:'teacher',user:{id:'teacher'},client:db},snapshot),e=>e.status===403);
assert.equal((await publishShared({role:'department_head',user:{id:'head'},client:db},snapshot)).id,sharedId);
await assert.rejects(()=>publishShared({role:'department_head',user:{id:'head'},client:db},{...snapshot,records:[]}),e=>e.status===400);
const page=readFileSync(new URL('../src/features/timetable/TimetablePage.jsx',import.meta.url),'utf8');
assert.ok(page.includes('setInterval(()=>refresh(),30000)'));
const cache=readFileSync(new URL('../src/features/timetable/sharedCache.mjs',import.meta.url),'utf8');
assert.ok(cache.includes("action:'shared-list'")&&cache.includes("action:'shared-read'")&&page.includes("action:'shared-publish'"));
assert.ok(page.includes('sharedCache.list(owner,request,signal')&&page.includes('sharedCache.read(owner,id,request,signal'));
assert.ok(page.includes('sharedCache.invalidate(owner)'));
assert.ok(!page.includes(".eq('owner_id',owner)")&&!page.includes(".from('pek_timetable_snapshots')"));
assert.ok(page.includes('{canPublish&&<button className="pek-sync"'));
assert.ok(handler.indexOf('if(!isPublisher(context.role))')<handler.indexOf('await getCatalog(fetch,'));
console.log('PASS: shared publisher authorization, private row exclusion, complete snapshot validation, historical view retention, shared publish/read, automatic refresh and shared request cache contract.');
const {parseTeamGrid,listPublishedWeeks,getTeamBatch}=await import('../server/api/_pekSource.mjs');
const teamMarkup='<table id="printTableTo"><tr><th>Thứ</th><th>Buổi</th><th>Tiết</th><th>(Teacher A)</th><th>(Teacher B)</th></tr>'+Array.from({length:60},(_,i)=>'<tr>'+(i%10===0?'<td rowspan="10">'+(Math.floor(i/10)+2)+'</td>':'')+(i%5===0?'<td rowspan="5">'+(i%10<5?'S':'C')+'</td>':'')+'<td>'+(i%5+1)+'</td><td>11A - English</td><td>-</td></tr>').join('')+'</table>';
const parsedTeam=parseTeamGrid(teamMarkup);
assert.equal(parsedTeam.rows.length,60);assert.equal(parsedTeam.columns.length,2);
assert.deepEqual(parsedTeam.rows.at(-1),{day:7,session:'C',period:5,cells:['11A - English','-']});
assert.throws(()=>parseTeamGrid(teamMarkup.replace('rowspan="10"','rowspan="9"')));
const teamList=[{id:'1',name:'English'}],teamData=[{...teamList[0],...parsedTeam}];
assert.deepEqual((await listPublishedWeeks(fetcher)).map(x=>x.id),['2','18']);
await assert.rejects(()=>getCatalog(fetcher,'20',true),e=>pekErrorCode(e)==='PEK-WEEKS-UNPUBLISHED');
const teamFetcher=async(url,options)=>{const method=options.body.get('functionName');if(method==='LoadTo')return new Response(table(['MonHocID','TenMonHoc'],[[1,'English']]));if(method==='loadTKBTo')return new Response(JSON.stringify({Type:'ServiceResult',Error:'',Data:{Type:'String',Data:teamMarkup}}));return fetcher(url,options);};
const historical=await getCatalog(teamFetcher,'18',true);assert.equal(historical.week.id,'18');assert.deepEqual(historical.teams,teamList);assert.deepEqual(await getTeamBatch(historical,0,teamFetcher),teamData);
const combined=await syncFromPek({weekId:'2',includeTeams:true,request:async body=>{if(body.action==='catalog'){assert.equal(body.weekId,'2');assert.equal(body.includeTeams,true);return {...catalog,teams:teamList,batchSize:2,token:'test'};}if(body.action==='team-batch')return {offset:0,teams:teamData};return {offset:0,records};}});
assert.equal(validateSnapshot(combined),combined);assert.notEqual(fingerprint(combined),fingerprint(snapshot));
assert.throws(()=>validateSnapshot({...combined,teams:[]}));assert.throws(()=>validateSnapshot({...combined,teams:[{...teamData[0],rows:teamData[0].rows.slice(1)}]}));
assert.ok(page.includes("action:'published-weeks'")&&page.includes("kind==='team'")&&page.includes("quiet:true"));
console.log('PASS: published-only archive selection, exact department grid parsing, full team roster validation and teacher/class compatibility.');

