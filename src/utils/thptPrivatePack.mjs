// Independent THPT delivery contract. No network, credentials, persistence or database.
export const MAX_LESSON_BYTES=20*1024*1024;
export const MAX_PACK_BYTES=12*1024*1024;
const bytes=value=>new TextEncoder().encode(value);
const digest=async value=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes(value))),v=>v.toString(16).padStart(2,'0')).join('');
const str=(v,n)=>typeof v==='string'&&v.trim()&&v.length<=n;
export async function verifyPrivateThptPack(pack,{expectedIds,sourceCommit}={}){
  if(!pack||pack.version!==1||!Array.isArray(pack.lessons)||!Array.isArray(expectedIds)||!expectedIds.length||expectedIds.length>250||new Set(expectedIds).size!==expectedIds.length||!expectedIds.every(id=>str(id,220)))throw Error('Invalid catalog contract');
  if(!/^[a-f0-9]{40}$/.test(sourceCommit||'')||pack.sourceCommit!==sourceCommit)throw Error('Release mismatch');
  if(pack.lessons.length!==expectedIds.length)throw Error('Incomplete approved catalog');
  if(bytes(JSON.stringify(pack)).length>MAX_PACK_BYTES)throw Error('Pack exceeds isolated transfer budget');
  const allowed=new Set(expectedIds),seen=new Set(),verified=[];
  for(const row of pack.lessons){
    if(!row||!allowed.has(row.id)||seen.has(row.id)||!str(row.id,220)||!str(row.title,220)||!str(row.fileName,220)||!(/\.html?$/i.test(row.fileName))||row.status!=='approved'||!['department','private'].includes(row.visibility)||!str(row.ownerId,220)||typeof row.html!=='string'||!row.html.trim()||bytes(row.html).length>MAX_LESSON_BYTES||!(/^[a-f0-9]{64}$/.test(row.sha256||'')))throw Error('Invalid approved lesson');
    // Projection prevents credentials or unrelated metadata travelling with the pack.
    if(await digest(row.html)!==row.sha256)throw Error('Lesson checksum mismatch');
    seen.add(row.id);
    verified.push(Object.freeze({id:row.id,title:row.title,fileName:row.fileName,status:row.status,visibility:row.visibility,ownerId:row.ownerId,html:row.html,sha256:row.sha256,fileSize:bytes(row.html).length}));
  }
  return Object.freeze(verified);
}
// Permission and release authorization must be supplied by a trusted server;
// an expected ID list or SHA provided by a browser is not authorization.
export function createThptSessionReader(verified){
  let entries=new Map(verified.map(row=>[row.id,row]));
  return Object.freeze({
    list(){return [...entries.values()].map(({html,...meta})=>meta)},
    read(id){return entries.get(id)?.html??null},
    close(){entries.clear()}
  });
}
