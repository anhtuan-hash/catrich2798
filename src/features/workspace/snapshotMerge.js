// Conservative snapshot comparison. No remote write or automatic overwrite.
export function protectedDocumentIds(rows){
 const ids=new Set(rows.filter(r=>r.kind==='document'&&r.localOnly).map(r=>r.id));
 for(const r of rows)if(r.kind==='tombstone'&&r.localOnly&&r.targetId)ids.add(r.targetId);
 let changed=true;
 while(changed){changed=false;for(const r of rows){if(r.kind==='document'&&r.versionOf&&ids.has(r.versionOf)&&!ids.has(r.id)){ids.add(r.id);changed=true;}}}
 return ids;
}
const ignored=new Set(['blob','key','scope']);
const deviceIds=new Set(['view','last-sync','auto-sync','tracking']);
const allowed=new Set(['document','project','note','task','event','snapshot','annotation','position','settings','state','folder']);
export function portableRecord(r){
 if(!r||r.localOnly||typeof r.id!=='string'||!allowed.has(r.kind)||deviceIds.has(r.id)||r.kind==='position')return null;
 if(r.kind==='document'&&!r.driveFileId)return null;
 return Object.fromEntries(Object.entries(r).filter(([k,v])=>!ignored.has(k)&&v!==undefined));
}
function canonical(v){
 if(Array.isArray(v))return v.map(canonical);
 if(v&&typeof v==='object')return Object.fromEntries(Object.keys(v).sort().filter(k=>v[k]!==undefined).map(k=>[k,canonical(v[k])]));
 return v;
}
export const stableString=v=>JSON.stringify(canonical(v));
export function planSnapshotMerge(local,remote){
 const byId=new Map(local.map(r=>[r.id,r]));
 const tombstones=new Set(local.filter(r=>r.kind==='tombstone').map(r=>r.targetId));
 const inserts=[],conflicts=[],skipped=[];
 for(const incoming of remote){
  const r=portableRecord(incoming);
  if(!r||tombstones.has(r.id)){skipped.push(incoming?.id);continue;}
  const existing=byId.get(r.id);
  if(!existing){inserts.push(r);byId.set(r.id,r);continue;}
  const current=portableRecord(existing);
  if(current&&stableString(current)===stableString(r))continue;
  // Immutable event IDs and differing file identities are never overwritten.
  if(!current||existing.kind!==r.kind||r.kind==='event'||r.kind==='document'||r.kind==='snapshot'){conflicts.push({id:r.id,kind:r.kind,local:current||{id:existing.id,kind:existing.kind},remote:r,canReplace:false});continue;}
  conflicts.push({id:r.id,kind:r.kind,local:current,remote:r,canReplace:['note','task','project','annotation','folder'].includes(r.kind)});
 }
 return {inserts,conflicts,skipped};
}
export function backupPayload(rows){
 const protectedIds=protectedDocumentIds(rows);
 return stableString({schemaVersion:1,records:rows.filter(r=>!r.localOnly&&!protectedIds.has(r.id)&&!protectedIds.has(r.documentId)&&!protectedIds.has(r.versionOf)&&!(Array.isArray(r.tabs)&&r.tabs.some(id=>protectedIds.has(id)))&&!['binding','draft','conflict','tombstone','content-index'].includes(r.kind)&&!['last-sync','auto-sync','backup-checkpoint'].includes(r.id)&&!(r.kind==='document'&&!r.driveFileId)).map(({blob,key,scope,...r})=>r).sort((a,b)=>a.id.localeCompare(b.id))});
}
