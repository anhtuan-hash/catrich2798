import {noteKind} from './notebookModel.js';
// Import a recovery archive as isolated local copies. Never trust embedded scope or Drive identity.
const MB=1024*1024;
const kinds=new Set(['document','project','note','task','folder','annotation','draft','snapshot']);
const validId=id=>typeof id==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(id);
const str=(v,n=10000)=>typeof v==='string'?v.slice(0,n):'';
const validDate=v=>typeof v==='string'&&Number.isFinite(Date.parse(v))?new Date(v).toISOString():new Date().toISOString();
export function planLocalRecovery(raw,files,makeId){
 if(raw?.schemaVersion!==1||!Array.isArray(raw.records)||raw.records.length>20000)throw Error('Invalid recovery metadata.');
 const eligible=raw.records.filter(r=>r&&validId(r.id)&&kinds.has(r.kind));
 const ids=new Map(),accepted=[],seen=new Set();
 for(const r of eligible){
  if(seen.has(r.id))throw Error('Duplicate recovery record ID.');
  seen.add(r.id);
  if(r.kind==='document'&&!files.has(r.id))continue;
  ids.set(r.id,makeId());accepted.push(r);
 }
 const ref=id=>ids.get(id)||'';
 const lookup=new Map(accepted.map(r=>[r.id,r]));
 const rel=(id,kind)=>lookup.get(id)?.kind===kind?ref(id):'';
 const result=[];
 for(const r of accepted){
  const base={id:ref(r.id),kind:r.kind,localOnly:true,source:'recovery-zip',createdAt:validDate(r.createdAt)};
  if(r.kind==='document'){
   const blob=files.get(r.id);if(!(blob instanceof Blob)||blob.size>20*MB)throw Error('Invalid recovered file.');
   result.push({...base,name:str(r.name,200)||'Recovered file',mime:blob.type,blob,size:blob.size,folderId:rel(r.folderId,'folder'),projectId:rel(r.projectId,'project'),versionOf:rel(r.versionOf,'document')||undefined,tags:Array.isArray(r.tags)?r.tags.filter(x=>typeof x==='string').slice(0,20).map(x=>x.slice(0,60)):[],pinned:!!r.pinned});
  }else if(r.kind==='draft'){
   const documentId=rel(r.documentId,'document');if(!documentId||typeof r.value!=='string'||r.value.length>8*MB)continue;
   result.push({...base,id:'draft:'+documentId,documentId,value:r.value,modifiedAt:validDate(r.modifiedAt)});
  }else if(r.kind==='annotation'){
   const documentId=rel(r.documentId,'document');if(!documentId)continue;
   result.push({...base,documentId,projectId:rel(r.projectId,'project'),page:Math.max(1,Math.min(100000,Math.trunc(Number(r.page)||1))),quote:str(r.quote,2000),body:str(r.body,20000)});
  }else if(r.kind==='snapshot'){
   const tabs=Array.isArray(r.tabs)?[...new Set(r.tabs.map(id=>rel(id,'document')).filter(Boolean))].slice(0,100):[];
   result.push({...base,title:str(r.title,200),tabs,active:rel(r.active,'document'),secondary:rel(r.secondary,'document'),split:!!r.split,ratio:Math.max(25,Math.min(75,Number(r.ratio)||50))});
  }else{
   result.push({...base,title:str(r.title,200)||'Recovered item',body:str(r.body,100000),projectId:rel(r.projectId,'project'),completed:!!r.completed,due:typeof r.due==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(r.due)?r.due:'',...(r.kind==='note'?{noteType:noteKind(r.noteType),tags:Array.isArray(r.tags)?[...new Set(r.tags.filter(x=>typeof x==='string').map(x=>x.slice(0,60)))].slice(0,20):[],documentId:rel(r.documentId,'document'),pinned:!!r.pinned}:{}),...(r.kind==='task'?{priority:['high','normal','low'].includes(r.priority)?r.priority:'normal',status:r.completed?'done':r.status==='doing'?'doing':'todo',...(r.completed&&typeof r.completedAt==='string'&&Number.isFinite(Date.parse(r.completedAt))?{completedAt:validDate(r.completedAt)}:{})}:{})});
  }
 }
 if(new Set(result.map(r=>r.id)).size!==result.length)throw Error('Duplicate recovered record.');
 return {records:result,skipped:raw.records.length-result.length};
}
const safeMime=name=>({pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',gif:'image/gif',txt:'text/plain',md:'text/markdown',csv:'text/csv',json:'application/json',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',pptx:'application/vnd.openxmlformats-officedocument.presentationml.presentation',mp3:'audio/mpeg',mp4:'video/mp4'})[String(name||'').split('.').pop().toLowerCase()]||'application/octet-stream';
export async function readRecoveryZip(file,makeId=()=>crypto.randomUUID()){
 if(!(file instanceof Blob)||file.size>260*MB)throw Error('Recovery ZIP exceeds 260 MB.');
 const {default:JSZip}=await import('jszip');const zip=await JSZip.loadAsync(await file.arrayBuffer());
 const entries=Object.values(zip.files).filter(e=>!e.dir);
 if(entries.length>3000)throw Error('Too many archive entries.');
 let total=0;
 for(const e of entries){const n=e._data?.uncompressedSize;if(!Number.isFinite(n)||n<0||n>20*MB)throw Error('Unsupported archive entry size.');total+=n;}
 if(total>260*MB)throw Error('Expanded archive exceeds 260 MB.');
 const meta=zip.file('metadata.json');if(!meta||meta._data?.uncompressedSize>10*MB)throw Error('Missing or oversized metadata.');
 const raw=JSON.parse(await meta.async('string'));if(raw?.schemaVersion!==1||!Array.isArray(raw.records)||raw.records.length>20000)throw Error('Invalid recovery metadata.');
 const files=new Map(),seen=new Set(),byDoc=new Map();
 for(const e of entries){const m=e.name.match(/^documents\/([A-Za-z0-9_-]+)\/[^/]+$/);if(m){const list=byDoc.get(m[1])||[];list.push(e);byDoc.set(m[1],list);}}
 for(const r of raw.records){
  if(r?.kind!=='document'||typeof r.id!=='string'||!/^[A-Za-z0-9_-]{1,160}$/.test(r.id))continue;
  if(seen.has(r.id))throw Error('Duplicate recovery document ID.');seen.add(r.id);
  const found=byDoc.get(r.id)||[];
  if(found.length>1)throw Error('Ambiguous recovered document.');
  if(found.length===1){const data=await found[0].async('uint8array');files.set(r.id,new Blob([data],{type:safeMime(r.name)}));}
 }
 return planLocalRecovery(raw,files,makeId);
}
