import {SCHEMA,SOURCE,validateSnapshot} from './model.mjs';
const wait=(ms,signal)=>new Promise((resolve,reject)=>{
  if(signal?.aborted)return reject(signal.reason||new Error('Đã dừng.'));
  const stop=()=>{clearTimeout(timer);reject(signal.reason||new Error('Đã dừng.'));};
  const timer=setTimeout(()=>{signal?.removeEventListener('abort',stop);resolve();},ms);
  signal?.addEventListener('abort',stop,{once:true});
});
const key=e=>JSON.stringify([e.kind,e.id,e.name]);
export function fingerprint(snapshot){
  // Empty cell display conventions and export timestamps are not schedule changes.
  return JSON.stringify([snapshot.week.id,snapshot.week.name,[...snapshot.scope].sort(),
    snapshot.entities.map(key).sort(),snapshot.records.map(r=>JSON.stringify([r.kind,r.entityId,r.day,r.session,r.period,r.empty?'':r.raw])).sort(),snapshot.teamsComplete===true?snapshot.teams.map(t=>JSON.stringify([t.id,t.name,t.columns,t.rows.map(r=>[r.day,r.session,r.period,r.cells.map(c=>c==='-'?'':c)])])).sort():null]);
}
export async function syncFromPek({request,signal,onProgress=()=>{},now=()=>new Date(),weekId=null,includeTeams=false}){
  const catalogArgs={action:'catalog',...(weekId?{weekId}:{}),...(includeTeams?{includeTeams:true}:{})};
  const catalog=await request({...catalogArgs,maxBatchSize:4},signal);
  if(!catalog.week||!Array.isArray(catalog.entities)||!catalog.entities.length||catalog.entities.length>500||![2,4].includes(catalog.batchSize)||typeof catalog.token!=='string')throw new Error('Danh mục PEK không hợp lệ.');
  const entities=catalog.entities,records=[],batchSize=catalog.batchSize,teamList=includeTeams?catalog.teams:[],teams=[];
  if(weekId&&catalog.week.id!==weekId)throw new Error('Nguồn không trả đúng tuần yêu cầu.');
  if(!Array.isArray(teamList)||(includeTeams&&(!teamList.length||teamList.length>500||teamList.some(t=>typeof t.id!=='string'||typeof t.name!=='string')||new Set(teamList.map(t=>t.id)).size!==teamList.length)))throw new Error('Danh mục tổ PEK chưa đầy đủ.');
  const total=entities.length+teamList.length;
  if(new Set(entities.map(key)).size!==entities.length||!['teacher','class'].every(k=>entities.some(e=>e.kind===k)))throw new Error('Danh mục PEK chưa đầy đủ.');
  onProgress(0,total);
  for(let offset=0;offset<entities.length;offset+=batchSize){
    if(signal?.aborted)throw signal.reason;
    const result=await request({action:'batch',offset,token:catalog.token},signal);
    if(result.offset!==offset||!Array.isArray(result.records)||result.records.length!==Math.min(batchSize,entities.length-offset)*60)throw new Error('Một phần thời khóa biểu chưa tải đủ.');
    const expected=new Set(entities.slice(offset,offset+batchSize).map(key));
    if(result.records.some(r=>!expected.has(key({kind:r.kind,id:r.entityId,name:r.entityName}))))throw new Error('Dữ liệu không khớp với danh mục PEK.');
    records.push(...result.records);onProgress(Math.min(offset+batchSize,entities.length),total);
    if(offset+batchSize<entities.length)await wait(500,signal);
  }
  for(let offset=0;offset<teamList.length;offset+=2){
    if(signal?.aborted)throw signal.reason;
    const batch=await request({action:'team-batch',offset,token:catalog.token},signal);
    const expected=teamList.slice(offset,offset+2);
    if(batch.offset!==offset||!Array.isArray(batch.teams)||batch.teams.length!==expected.length||batch.teams.some((t,i)=>t.id!==expected[i].id||t.name!==expected[i].name))throw new Error('Bảng tổ không khớp danh mục PEK.');
    teams.push(...batch.teams);onProgress(entities.length+teams.length,total);
    if(offset+2<teamList.length)await wait(500,signal);
  }
  // Confirm the source still publishes the same week and roster at completion.
  const finalCatalog=await request(catalogArgs,signal);
  if(finalCatalog.week?.id!==catalog.week.id||finalCatalog.week?.name!==catalog.week.name||JSON.stringify(finalCatalog.entities?.map(key).sort())!==JSON.stringify(entities.map(key).sort())||(includeTeams&&JSON.stringify(finalCatalog.teams)!==JSON.stringify(teamList)))throw new Error('PEK vừa đổi danh mục hoặc tuần. Vui lòng đồng bộ lại.');
  if(signal?.aborted)throw signal.reason;
  return validateSnapshot({schema:SCHEMA,source:SOURCE,week:catalog.week,exportedAt:now().toISOString(),scope:['teacher','class'],complete:true,errors:[],entities,expected:entities,records,...(includeTeams?{teamsComplete:true,expectedTeams:teamList,teams}:{})});
}
export function weekStart(label){
  const m=/([0-9]{1,2})\/([0-9]{1,2})\/([0-9]{4})/.exec(label||'');if(!m)return null;
  const d=new Date(Date.UTC(Number(m[3]),Number(m[2])-1,Number(m[1])));
  return d.getUTCDate()===Number(m[1])&&d.getUTCMonth()===Number(m[2])-1?d:null;
}
export function dateAt(label,day){
  const d=weekStart(label);if(!d)return null;
  // Source label gives the first applicable day; timetable columns are Mon-Sat.
  const weekday=d.getUTCDay();if(weekday!==1)return null;
  d.setUTCDate(d.getUTCDate()+day-2);return d;
}
export const dateKey=d=>d?.toISOString().slice(0,10);
export function todayKey(now=new Date()){
  const parts=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).formatToParts(now);
  const p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return p.year+'-'+p.month+'-'+p.day;
}
export function preferredEntity(entities,user){
  const normalize=v=>String(v||'').toLocaleLowerCase('vi').normalize('NFC').trim().split(/\s+/).sort().join(' ');
  const names=[user?.full_name,user?.name,user?.display_name].filter(Boolean).map(normalize);
  const exact=entities.filter(e=>names.includes(normalize(e.name)));
  return exact.length===1?exact[0].id:'';
}


export const sharedHistoryOrder=(a,b)=>(weekStart(b.week_label)?.getTime()||0)-(weekStart(a.week_label)?.getTime()||0)||Date.parse(b.exported_at)-Date.parse(a.exported_at)||String(a.id).localeCompare(String(b.id));
export function nextSharedVersion(list,previous,selectedId){
  const latest=[...list].sort(sharedHistoryOrder)[0],previousLatest=[...previous].sort(sharedHistoryOrder)[0];
  const selected=list.find(r=>r.id===selectedId);
  return !selected||selectedId===previousLatest?.id?latest:selected;
}

// Choose the latest saved revision of the week containing the local date.
export function currentSharedVersion(list, date=todayKey()){
  const sorted=[...list].sort(sharedHistoryOrder);
  return sorted.find(row=>{
    const start=dateKey(dateAt(row.week_label,2)),end=dateKey(dateAt(row.week_label,7));
    return start&&end&&start<=date&&date<=end;
  })||null;
}
export function defaultSharedVersion(list,date=todayKey()){
  const sorted=[...list].sort(sharedHistoryOrder);
  return currentSharedVersion(sorted,date)||sorted.find(row=>{
    const start=dateKey(dateAt(row.week_label,2));return start&&start<=date;
  })||sorted.find(row=>row.week_id===sorted[sorted.length-1]?.week_id);
}
