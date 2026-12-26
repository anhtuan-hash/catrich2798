import crypto from 'node:crypto';
import {gzipSync,gunzipSync} from 'node:zlib';
import {validateSnapshot} from '../../src/features/timetable/model.mjs';

const MAX_JSON=12*1024*1024, MAX_FILE=MAX_JSON+64;
const ROOT_NAME='BRIAN_PEK_TKB_PRIVATE_V1';
const API='https://www.googleapis.com/drive/v3';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const idOk=id=>typeof id==='string'&&UUID.test(id);
const privateOwned=file=>file?.ownedByMe===true&&file.trashed!==true&&Array.isArray(file.permissions)&&file.permissions.length===1&&file.permissions[0].type==='user'&&file.permissions[0].role==='owner';
const key=secret=>Buffer.from(crypto.hkdfSync('sha256',Buffer.from(secret),Buffer.from('brian-pek-storage-v1'),Buffer.from('snapshot-aes-gcm'),32));
const aad=id=>Buffer.from('brian-pek-snapshot-v1:'+id);
export function packSnapshot(id,payload,secret){
  if(!idOk(id)||!secret)throw Error('Invalid cache configuration');
  validateSnapshot(payload);
  const raw=Buffer.from(JSON.stringify(payload));
  if(raw.length>MAX_JSON)throw Error('Snapshot too large');
  const iv=crypto.randomBytes(12),cipher=crypto.createCipheriv('aes-256-gcm',key(secret),iv);
  cipher.setAAD(aad(id));
  const encrypted=Buffer.concat([cipher.update(gzipSync(raw)),cipher.final()]);
  return Buffer.concat([Buffer.from('PEK1'),iv,cipher.getAuthTag(),encrypted]);
}
export function unpackSnapshot(id,bytes,secret){
  if(!idOk(id)||!secret||bytes.length<33||bytes.length>MAX_FILE||bytes.subarray(0,4).toString()!=='PEK1')throw Error('Invalid cache file');
  const decipher=crypto.createDecipheriv('aes-256-gcm',key(secret),bytes.subarray(4,16));
  decipher.setAAD(aad(id));decipher.setAuthTag(bytes.subarray(16,32));
  const raw=gunzipSync(Buffer.concat([decipher.update(bytes.subarray(32)),decipher.final()]),{maxOutputLength:MAX_JSON});
  return validateSnapshot(JSON.parse(raw.toString('utf8')));
}
const signal=()=>AbortSignal.timeout(8000);
export function createTimetableDriveCache({getConnection,ensureFolder,driveFetch,uploadFile,fetchImpl=fetch,secret,rootName=ROOT_NAME}){
  let folderCache=null;
  const writes=new Map();
  async function connection(){
    if(!secret)throw Error('Drive encryption key unavailable');
    const {connection,accessToken}=await getConnection();
    if(!connection?.id||!accessToken)throw Error('No Drive connection');
    if(folderCache?.connectionId===connection.id&&Date.now()-folderCache.at<300000)return {folder:folderCache.folder,accessToken};
    // Dedicated private folder under the connected owner's My Drive root,
    // never the shared teaching resource folder.
    const folder=await ensureFolder(accessToken,rootName,'root');
    if(!/^[A-Za-z0-9_-]+$/.test(folder))throw Error('Invalid folder');
    const info=await driveFetch(API+'/files/'+encodeURIComponent(folder)+'?fields=id,ownedByMe,trashed,mimeType,permissions(type,role)',accessToken,{signal:signal()});
    if(info.mimeType!=='application/vnd.google-apps.folder'||!privateOwned(info))throw Error('Drive folder is not private and owner-only');
    folderCache={connectionId:connection.id,folder,at:Date.now()};
    return {folder,accessToken};
  }
  async function candidates(id,{folder,accessToken}){
    const q=new URLSearchParams({q:`'${folder}' in parents and trashed=false and appProperties has { key='pekSnapshotId' and value='${id}' }`,fields:'files(id,ownedByMe,trashed,permissions(type,role),size)',orderBy:'createdTime desc',pageSize:'5',spaces:'drive'});
    return (await driveFetch(API+'/files?'+q,accessToken,{signal:signal()})).files||[];
  }
  async function download(id,file,accessToken){
    if(!privateOwned(file)||!file.id||Number(file.size)>MAX_FILE)throw Error('Invalid private file');
    const response=await fetchImpl(API+'/files/'+encodeURIComponent(file.id)+'?alt=media',{headers:{Authorization:'Bearer '+accessToken},signal:signal()});
    if(!response.ok||Number(response.headers.get('content-length'))>MAX_FILE)throw Error('Drive read failed');
    const reader=response.body?.getReader();
    if(!reader)throw Error('Drive body unavailable');
    let count=0;const chunks=[];
    try{for(;;){const {done,value}=await reader.read();if(done)break;count+=value.byteLength;if(count>MAX_FILE)throw Error('Drive file too large');chunks.push(Buffer.from(value));}}finally{await reader.cancel().catch(()=>{});}
    return unpackSnapshot(id,Buffer.concat(chunks),secret);
  }
  async function get(id){
    if(!idOk(id))return null;
    const ctx=await connection();
    for(const file of await candidates(id,ctx)){
      try{return await download(id,file,ctx.accessToken);}catch{/* try other valid candidate */}
    }
    return null;
  }
  async function put(id,payload){
    if(!idOk(id))throw Error('Invalid snapshot id');
    if(writes.has(id))return writes.get(id);
    const job=(async()=>{
      const ctx=await connection();
      for(const file of await candidates(id,ctx)){try{if(JSON.stringify(await download(id,file,ctx.accessToken))===JSON.stringify(payload))return;}catch{/* replace by fresh immutable file */}}
      const bytes=packSnapshot(id,payload,secret);
      const file=await uploadFile(ctx.accessToken,bytes,{name:'pek-'+id+'.json.gz.enc',parents:[ctx.folder],appProperties:{pekSnapshotId:id,pekStorage:'encrypted-v1'}},'application/octet-stream');
      const info=await driveFetch(API+'/files/'+encodeURIComponent(file.id)+'?fields=id,ownedByMe,trashed,permissions(type,role),size',ctx.accessToken,{signal:signal()});
      // Verify permissions, authentication tag and original snapshot before use.
      const decoded=await download(id,info,ctx.accessToken);
      if(JSON.stringify(decoded)!==JSON.stringify(payload))throw Error('Drive verification mismatch');
    })().finally(()=>writes.delete(id));
    writes.set(id,job);return job;
  }
  return {get,put};
}
let runtime=null;
export async function runtimeTimetableDrive(){
  if(process.env.PEK_TIMETABLE_DRIVE_ENABLED==='false'||!process.env.GOOGLE_OAUTH_STATE_SECRET)return null;
  if(!runtime){
    const helpers=await import('./_googleDrive.js');
    runtime=createTimetableDriveCache({...helpers,secret:process.env.GOOGLE_OAUTH_STATE_SECRET});
  }
  return runtime;
}


// Separate folder and owner-bound key domain. An archive cannot be opened
// by the shared timetable cache even if the snapshot ID is known.
export async function runtimePrivateTimetableArchive(owner){
  const secret=process.env.GOOGLE_OAUTH_STATE_SECRET;
  if(process.env.PEK_TIMETABLE_DRIVE_ENABLED==='false'||!secret||!idOk(owner))return null;
  const helpers=await import('./_googleDrive.js');
  const ownerKey=crypto.createHmac('sha256',secret).update('brian-pek-private-archive-v1:'+owner).digest('hex');
  return createTimetableDriveCache({...helpers,secret:ownerKey,rootName:'BRIAN_PEK_TKB_OWNER_ARCHIVE_V1'});
}
