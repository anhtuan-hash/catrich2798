// Pure, local-only work memory and evidence helpers.
export function unionDuration(events){
 const intervals=events.filter(e=>e.action==='active.sample'&&Number(e.durationMs)>0).map(e=>{const end=Date.parse(e.createdAt);return [end-Math.min(Number(e.durationMs),15000),end];}).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)).sort((a,b)=>a[0]-b[0]);
 let total=0,start=null,end=null;
 for(const [a,b] of intervals){if(start===null){start=a;end=b;}else if(a<=end)end=Math.max(end,b);else{total+=end-start;start=a;end=b;}}
 return total+(start===null?0:end-start);
}
export function evidenceRows(rows,{from='',to='',projectId=''}={}){
 const docs=new Map(rows.filter(r=>r.kind==='document').map(r=>[r.id,r]));
 const projects=new Map(rows.filter(r=>r.kind==='project').map(r=>[r.id,r]));
 return rows.filter(r=>r.kind==='event').filter(r=>{
  const d=docs.get(r.documentId);const project=typeof r.projectId==='string'?r.projectId:d?.projectId||'';
  const day=localDay(r.createdAt);if(!day)return false;
  return (!from||day>=from)&&(!to||day<=to)&&(!projectId||project===projectId);
 }).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))).map(r=>{
  const d=docs.get(r.documentId);const project=typeof r.projectId==='string'?r.projectId:d?.projectId||'';
  return {id:r.id||'',itemId:r.itemId||'',timestamp:r.createdAt,event:r.action,documentId:r.documentId||'',document:r.title||d?.name||'',project:projects.get(project)?.title||'',durationMs:Number(r.durationMs)||0,source:typeof r.projectId==='string'?'observed':'observed; project association inferred from current metadata',driveLink:d?.driveFileId?'https://drive.google.com/open?id='+encodeURIComponent(d.driveFileId):''};
 });
}
export function csvEvidence(rows){
 const cols=['timestamp','event','document','project','durationMs','source','driveLink'];
 const cell=v=>{let s=String(v??'');if(/^[\s\u0000-\u001f]*[=+@-]/.test(s)||/^[\t\r\n]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\ufeff'+[cols.join(','),...rows.map(r=>cols.map(k=>cell(r[k])).join(','))].join('\r\n');
}
export function searchRecords(rows,query){
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
 const terms=norm(query).trim().split(/\s+/).filter(Boolean);
 return rows.filter(r=>['document','project','note','task','snapshot','annotation','folder'].includes(r.kind)&&terms.every(term=>norm([r.name,r.title,r.body,r.quote,...(Array.isArray(r.tags)?r.tags:[])].join(' ')).includes(term)));
}

const dayFormatter=new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'});
export function localDay(value){
 const d=new Date(value);if(!Number.isFinite(d.getTime()))return '';
 const parts=dayFormatter.formatToParts(d);
 const get=k=>parts.find(p=>p.type===k)?.value;return get('year')+'-'+get('month')+'-'+get('day');
}
export function dailyActivity(events,days=7,now=Date.now()){
 days=Math.min(366,Math.max(1,Math.trunc(Number(days)||7)));
 const last=Date.parse(localDay(now)+'T00:00:00+07:00');
 const first=last-(days-1)*86400000;
 const bins=Array.from({length:days},(_,i)=>({day:localDay(first+i*86400000),samples:[],documents:new Set(),events:0}));
 for(const e of events){
  const ts=Date.parse(e.createdAt);if(!Number.isFinite(ts))continue;
  const index=Math.floor((ts-first)/86400000);
  if(index>=0&&index<days){if(e.documentId)bins[index].documents.add(e.documentId);if(e.action!=='active.sample')bins[index].events++;}
  if(e.action!=='active.sample')continue;
  const duration=Math.min(15000,Math.max(0,Number(e.durationMs)||0));
  if(!duration)continue;
  const start=ts-duration,end=ts;
  for(let i=Math.max(0,Math.floor((start-first)/86400000));i<=Math.min(days-1,index);i++){
   const lo=Math.max(start,first+i*86400000),hi=Math.min(end,first+(i+1)*86400000);
   if(hi>lo)bins[i].samples.push({action:'active.sample',createdAt:new Date(hi).toISOString(),durationMs:hi-lo});
  }
 }
 return bins.map(b=>({day:b.day,ms:unionDuration(b.samples),documents:b.documents.size,events:b.events}));
}
export function projectRelations(rows,projectId){
 const nodes=rows.filter(r=>['document','note','task','annotation'].includes(r.kind)&&r.projectId===projectId);
 return {documents:nodes.filter(r=>r.kind==='document'),notes:nodes.filter(r=>r.kind==='note'),tasks:nodes.filter(r=>r.kind==='task'),annotations:nodes.filter(r=>r.kind==='annotation')};
}
export function parseTags(value){return [...new Set(String(value||'').split(/[,;\n]/).map(s=>s.trim()).filter(Boolean).map(s=>s.slice(0,60)))].slice(0,20);}

export function dashboardSummary({docs=[],events=[],tasks=[],projects=[],tabs=[],protectedIds=new Set()},days=7,now=Date.now()){
 const today=localDay(now),daily=dailyActivity(events.filter(e=>Date.parse(e.createdAt)<=now),days,now);
 const first=daily[0]?.day||today;
 const inPeriod=events.filter(e=>{const d=localDay(e.createdAt);return d>=first&&d<=today&&Date.parse(e.createdAt)<=now;});
 const documents=new Map(docs.map(d=>[d.id,d]));
 const recent=new Map();
 for(const e of inPeriod.filter(e=>e.action==='document.open').sort((a,b)=>String(b.createdAt).localeCompare(String(a.createdAt)))){
  if(documents.has(e.documentId)&&!recent.has(e.documentId))recent.set(e.documentId,documents.get(e.documentId));
 }
 const outstanding=tasks.filter(x=>!x.completed);
 const upcoming=outstanding.filter(x=>/^\d{4}-\d{2}-\d{2}$/.test(x.due||'')).sort((a,b)=>a.due.localeCompare(b.due)||String(a.title).localeCompare(String(b.title)));
 const byProject=projects.map(p=>{const linked=tasks.filter(x=>x.projectId===p.id),done=linked.filter(x=>x.completed).length;return {project:p,total:linked.length,done,percent:linked.length?Math.round(done/linked.length*100):null,documents:docs.filter(d=>d.projectId===p.id).length};});
 return {daily,first,today,ms:daily.reduce((n,d)=>n+d.ms,0),activeDays:daily.filter(d=>d.ms>0||d.events>0).length,openedCount:recent.size,activeDocuments:tabs.map(id=>documents.get(id)).filter(Boolean),recentDocuments:[...recent.values()].slice(0,5),outstanding:outstanding.length,upcoming:upcoming.slice(0,5),overdue:upcoming.filter(x=>x.due<today).length,pending:docs.filter(d=>d.blob&&!d.driveFileId&&!protectedIds.has(d.id)).length,privateCount:docs.filter(d=>protectedIds.has(d.id)).length,byProject};
}

export function activityEvidence(rows,{from='',to='',projectId='',query='',category='all',includePrivate=true,now=Date.now(),privateIds=new Set()}={}){
 if(from&&to&&from>to)return [];
 const normalize=v=>String(v??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
 const terms=normalize(query).trim().split(/\s+/).filter(Boolean);
 const byId=new Map(rows.map(r=>[r.id,r]));
 const safe=includePrivate?rows:rows.filter(r=>r.kind!=='event'||(!r.localOnly&&!privateIds.has(r.id)&&!privateIds.has(r.documentId)&&!privateIds.has(r.itemId)&&!privateIds.has(r.projectId)));
 return evidenceRows(safe,{from,to,projectId}).filter(e=>Date.parse(e.timestamp)<=now&&(category==='all'||e.event.split('.')[0]===category)&&terms.every(term=>normalize([e.document,e.project,e.event].join(' ')).includes(term))).map(e=>({...e,localOnly:!!byId.get(e.id)?.localOnly||privateIds.has(e.id)||privateIds.has(e.documentId)||privateIds.has(e.itemId),driveLink:includePrivate&&privateIds.has(e.documentId)?'':e.driveLink}));
}
export function activityEvidenceSummary(entries){
 const work=entries.filter(e=>e.event!=='active.sample');
 return {events:work.length,documents:new Set(entries.map(e=>e.documentId).filter(Boolean)).size,days:new Set(entries.map(e=>localDay(e.timestamp)).filter(Boolean)).size,ms:unionDuration(entries.map(e=>({action:e.event,createdAt:e.timestamp,durationMs:e.durationMs})))};
}
