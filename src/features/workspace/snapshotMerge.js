// Conservative snapshot comparison. No remote write or automatic overwrite.
export function protectedDocumentIds(rows){
 const ids=new Set(rows.filter(r=>r.localOnly&&r.kind!=='tombstone').map(r=>r.id));
 for(const r of rows)if(r.kind==='tombstone'&&r.localOnly&&r.targetId)ids.add(r.targetId);
 let changed=true;
 while(changed){changed=false;for(const r of rows){if(!ids.has(r.id)&&referencesProtected(r,ids)){ids.add(r.id);changed=true;}}}
 return ids;
}
const common=['id','kind','createdAt','modifiedAt','source'];
const fields={document:['name','mime','size','driveFileId','canDownload','projectId','folderId','versionOf','sourceApp','tags','pinned','contentRevision'],project:['title','body','status','completed'],note:['title','body','projectId','pinned','noteType','tags','documentId'],task:['title','body','projectId','due','completed','status','priority','completedAt'],event:['action','documentId','projectId','itemId','title','durationMs'],snapshot:['title','tabs','active','secondary','split','ratio','direction'],annotation:['documentId','projectId','page','quote','body'],folder:['title','body'],settings:[],state:[]};
const booleanFields=new Set(['canDownload','pinned','completed','split']);
const numericFields=new Set(['size','durationMs','page','ratio']);
const deviceIds=new Set(['view','last-sync','auto-sync','tracking','backup-checkpoint','drive-binding']);
const allowed=new Set(['document','project','note','task','event','snapshot','annotation','position','settings','state','folder']);
export function portableRecord(r){
 if(!r||r.localOnly||typeof r.id!=='string'||!allowed.has(r.kind)||deviceIds.has(r.id)||r.kind==='position'||!fields[r.kind])return null;
 if(r.kind==='document'&&!r.driveFileId)return null;
 const result={};
 for(const k of [...common,...fields[r.kind]]){
  const v=r[k];if(v===undefined)continue;
  if(k==='tags'||k==='tabs'){if(Array.isArray(v))result[k]=v.filter(x=>typeof x==='string').slice(0,k==='tags'?20:100).map(x=>x.slice(0,k==='tags'?60:160));continue;}
  if(booleanFields.has(k)){if(typeof v==='boolean')result[k]=v;continue;}
  if(numericFields.has(k)){if(typeof v==='number'&&Number.isFinite(v))result[k]=v;else if(k==='size'&&v===null)result[k]=null;continue;}
  if(typeof v==='string')result[k]=v.slice(0,k==='body'?100000:k==='quote'?2000:k==='title'||k==='name'?2000:300);
 }
 return result;
}
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])]));
 return v;
}
export const stableString=v=>JSON.stringify(canonical(v));
// Only metadata on the same immutable Drive file/revision may be adopted.
const documentEditableFields=['name','tags','pinned','folderId','projectId','modifiedAt'];
export function sameDocumentIdentity(a,b){
 if(!a||!b||a.kind!=='document'||b.kind!=='document'||!a.driveFileId||a.driveFileId!==b.driveFileId||!a.contentRevision||a.contentRevision!==b.contentRevision)return false;
 const immutable=['id','createdAt','mime','size','driveFileId','canDownload','versionOf','sourceApp','source','contentRevision'];
 return immutable.every(k=>stableString(a[k])===stableString(b[k]));
}
export function applyRemoteDocumentMetadata(local,remote){
 const current=portableRecord(local);
 if(!sameDocumentIdentity(current,remote))throw Error('Document identity changed.');
 const next={...local};
 for(const k of documentEditableFields){if(Object.hasOwn(remote,k))next[k]=remote[k];else delete next[k];}
 return next;
}
export function planSnapshotMerge(local,remote){
 const byId=new Map(local.map(r=>[r.id,r]));
 const tombstones=new Set(local.filter(r=>r.kind==='tombstone').map(r=>r.targetId));
 const protectedIds=protectedDocumentIds(local);
 const inserts=[],conflicts=[],skipped=[];
 for(const incoming of remote){
  const r=portableRecord(incoming);
  if(!r||tombstones.has(r.id)||referencesProtected(r,protectedIds)){skipped.push(incoming?.id);continue;}
  const existing=byId.get(r.id);
  if(!existing){inserts.push(r);byId.set(r.id,r);continue;}
  const current=portableRecord(existing);
  if(current&&stableString(current)===stableString(r))continue;
  // Immutable event IDs and differing file identities are never overwritten.
  if(r.kind==='document'&&sameDocumentIdentity(current,r)){conflicts.push({id:r.id,kind:r.kind,local:current,remote:r,canReplace:true,metadataOnly:true});continue;}
  if(!current||existing.kind!==r.kind||r.kind==='event'||r.kind==='document'||r.kind==='snapshot'){conflicts.push({id:r.id,kind:r.kind,local:current||{id:existing.id,kind:existing.kind},remote:r,canReplace:false});continue;}
  conflicts.push({id:r.id,kind:r.kind,local:current,remote:r,canReplace:['note','task','project','annotation','folder'].includes(r.kind)});
 }
 return {inserts,conflicts,skipped};
}
function referencesProtected(r,ids){
 return ids.has(r.id)||ids.has(r.documentId)||ids.has(r.itemId)||ids.has(r.projectId)||ids.has(r.folderId)||ids.has(r.versionOf)||ids.has(r.active)||ids.has(r.secondary)||(Array.isArray(r.tabs)&&r.tabs.some(id=>ids.has(id)));
}
export function backupPayload(rows){
 const protectedIds=protectedDocumentIds(rows);
 const records=rows.filter(r=>!referencesProtected(r,protectedIds)).map(portableRecord).filter(Boolean).sort((a,b)=>a.id.localeCompare(b.id));
 return stableString({schemaVersion:1,records});
}
