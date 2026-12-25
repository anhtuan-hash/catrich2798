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
assert.notEqual(fingerprint(snapshot),fingerprint({...snapshot,records:snapshot.records.map((r,i)=>i===0?{...r,raw:'New lesson'}:r)}));
await assert.rejects(()=>syncFromPek({request:async body=>body.action==='batch'?{offset:0,records:records.slice(1)}:req(body)}));
let count=0;await assert.rejects(()=>syncFromPek({request:async body=>body.action==='catalog'&&++count===2?{week:{id:'3'},entities:catalog.entities}:req(body)}));
const ctrl=new AbortController();await assert.rejects(()=>syncFromPek({request:req,signal:ctrl.signal,onProgress:()=>ctrl.abort()}));
assert.equal(dateKey(dateAt('TKB - Ngày áp dụng: 21/12/2026',6)),'2026-12-25');
assert.equal(todayKey(new Date('2026-12-24T18:00:00Z')),'2026-12-25');
assert.equal(preferredEntity([{id:'x',name:'Nguyễn Anh Tuấn'}],{name:'Tuấn Nguyễn Anh'}),'x');
// Integration guards: no unauthenticated source reads and no new Vercel function.
const handler=readFileSync(new URL('../serverless-handlers/_pek-timetable-sync.js',import.meta.url),'utf8');
assert.ok(handler.indexOf('await requireApprovedUser')<handler.indexOf('await getCatalog()'));
assert.ok(handler.includes('verify(context.user.id,body.token)'));
assert.ok(readFileSync(new URL('../api/gateway.js',import.meta.url),'utf8').includes("'pek-timetable-sync': pekTimetableSync"));
const dash=readFileSync(new URL('../src/pages/WorkDashboard.jsx',import.meta.url),'utf8');
assert.ok(dash.indexOf('<DashboardWorkPlanner')<dash.indexOf('<DashboardTimetable'));
assert.ok(dash.indexOf('<DashboardTimetable')<dash.indexOf('<DashboardBaBaDum key'));
console.log('PASS: source parser, newest publication, batch integrity, cancel/reject, duplicate fingerprint, Vietnam dates, API and Dashboard integration.');
