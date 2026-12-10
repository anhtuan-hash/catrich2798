import {backupPayload,planSnapshotMerge,stableString,portableRecord,protectedDocumentIds,applyRemoteDocumentMetadata} from './snapshotMerge.js';
// Workspace local-first foundation. No Supabase dependencies.
const DB = 'augustophile-workspace-v1';
const API = 'https://www.googleapis.com/drive/v3';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3';
export const liveDriveAllowed = () => location.hostname === 'esl-brian.vercel.app';
export const uid = () => crypto.randomUUID();
const open = () => new Promise((resolve,reject)=>{
 const r=indexedDB.open(DB,1);
 r.onupgradeneeded=()=>{const s=r.result.createObjectStore('records',{keyPath:'key'});s.createIndex('scope','scope');};
 r.onsuccess=()=>resolve(r.result);r.onerror=()=>reject(r.error);
});
async function transaction(mode,fn){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
 const t=db.transaction('records',mode);let result;
 const request=fn(t.objectStore('records'));request.onsuccess=()=>{result=request.result;};
 t.oncomplete=()=>resolve(result);t.onerror=()=>reject(t.error);t.onabort=()=>reject(t.error||Error('Transaction aborted'));
 });}finally{db.close();}
}
export const readRecord=(scope,id)=>transaction('readonly',s=>s.get(scope+':'+id));
export const readAll=scope=>transaction('readonly',s=>s.index('scope').getAll(scope));
export const put=(scope,record)=>transaction('readwrite',s=>s.put({...record,scope,key:scope+':'+record.id}));
export const remove=(scope,id)=>transaction('readwrite',s=>s.delete(scope+':'+id));
export async function commitRecords(scope,records,deleteIds=[]){
 const db=await open();
 try{await new Promise((resolve,reject)=>{
  const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');
  tx.oncomplete=()=>resolve();tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Transaction aborted'));
  for(const r of records)store.put({...r,scope,key:scope+':'+r.id});
  for(const id of deleteIds)store.delete(scope+':'+id);
 });}finally{db.close();}
}
// Read and mutate within one IndexedDB transaction; other tabs cannot interleave writes.
export async function mutateScope(scope,fn){
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('records','readwrite'),store=tx.objectStore('records');
  let result, failure;
  tx.oncomplete=()=>resolve(result);
  tx.onerror=()=>reject(failure||tx.error);
  tx.onabort=()=>reject(failure||tx.error||Error('Transaction aborted'));
  const req=store.index('scope').getAll(scope);
  req.onsuccess=()=>{try{
   const change=fn(req.result);
   for(const r of change.records||[])store.put({...r,scope,key:scope+':'+r.id});
   for(const id of change.deleteIds||[])store.delete(scope+':'+id);
   result=change.result;
  }catch(e){failure=e;tx.abort();}};
 });}finally{db.close();}
}
// Attach upload metadata only to the still-existing, eligible document.
export function finalizeDocumentUpload(scope,doc,uploaded){
 return mutateScope(scope,rows=>{
  const current=rows.find(r=>r.id===doc.id&&r.kind==='document');
  if(!current||rows.some(r=>r.kind==='tombstone'&&r.targetId===doc.id)||protectedDocumentIds(rows).has(doc.id)||current.driveFileId||current.contentRevision!==doc.contentRevision||current.blob?.size!==doc.blob?.size)return {result:false};
  if(!uploaded?.id||!/^[A-Za-z0-9_-]{1,160}$/.test(uploaded.id))throw Error('Invalid upload response.');
  return {records:[{...current,driveFileId:uploaded.id,driveUrl:uploaded.webViewLink}],result:true};
 });
}
// Atomic metadata updates: never overwrite bytes, Drive identity or concurrent edits.
export function updateDocumentSelection(scope,ids,patch){
 const selected=new Set(ids);
 return mutateScope(scope,rows=>{
  const allowed={};
  if(typeof patch.pinned==='boolean')allowed.pinned=patch.pinned;
  for(const [field,kind] of [['folderId','folder'],['projectId','project']]){
   if(Object.hasOwn(patch,field)){
    if(typeof patch[field]!=='string'||(patch[field]&&!rows.some(r=>r.id===patch[field]&&r.kind===kind)))throw Error('Invalid destination.');
    allowed[field]=patch[field];
   }
  }
  const privateIds=protectedDocumentIds(rows);
  const records=rows.filter(r=>r.kind==='document'&&selected.has(r.id)).map(r=>({...r,...allowed,localOnly:!!r.localOnly||privateIds.has(r.id)||Object.values(allowed).some(v=>typeof v==='string'&&privateIds.has(v))}));
  return {records,result:records.length};
 });
}
export function claimDriveBinding(scope,account,label){
 if(typeof account!=='string'||!account)throw Error('Invalid Google account.');
 const parts=JSON.parse(scope);if(parts[2]==='google'&&parts[3]!==account)throw Error('Drive account does not match this profile.');
 return mutateScope(scope,rows=>{
  const existing=rows.find(r=>r.id==='drive-binding');
  if(existing&&existing.account!==account)throw Error('Drive account does not match Workspace.');
  const safeLabel=typeof label==='string'?label.trim().slice(0,254):'';
  return {records:!existing||safeLabel&&existing.label!==safeLabel?[{id:'drive-binding',kind:'binding',account,label:safeLabel||existing?.label||''}]:[],result:true};
 });
}
export function mergeLocalSnapshot(scope,valid,backupId){
 return mutateScope(scope,rows=>{
  const plan=planSnapshotMerge(rows,valid);
  const conflicts=plan.conflicts.map(c=>({id:'conflict:'+c.id,kind:'conflict',targetId:c.id,local:c.local,remote:c.remote,canReplace:c.canReplace,metadataOnly:!!c.metadataOnly,backupId,createdAt:new Date().toISOString()}));
  return {records:[...plan.inserts,...conflicts],result:{imported:plan.inserts.length,skipped:plan.skipped.length,conflicts:plan.conflicts.length}};
 });
}
export const record=(kind,fields={})=>({id:uid(),kind,createdAt:new Date().toISOString(),...fields});
export const scopeFor=(id,account)=>JSON.stringify([liveDriveAllowed()?'production':'preview',String(id),...(account?['google',String(account)]:[])]);
export function separateDriveScope(identity,account,originalBinding){
 if(typeof account!=='string'||!account)throw Error('Invalid Google account.');
 return originalBinding===account?scopeFor(identity):scopeFor(identity,account);
}
// Profile discovery reads only binding records, not cached document contents.
export function profileScopeBelongsTo(identity,scope){
 try{const parts=JSON.parse(scope),base=JSON.parse(scopeFor(identity));return Array.isArray(parts)&&parts[0]===base[0]&&parts[1]===base[1]&&(parts.length===2||(parts.length===4&&parts[2]==='google'&&typeof parts[3]==='string'&&!!parts[3]))&&JSON.stringify(parts)===scope;}catch{return false;}
}
export async function listDriveProfiles(identity){
 const base=scopeFor(identity),prefix=base.slice(0,-1)+',"google",';
 const db=await open();
 try{return await new Promise((resolve,reject)=>{
  const tx=db.transaction('records','readonly'),store=tx.objectStore('records'),profiles=[];
  const add=(scope,binding)=>{if(binding?.kind==='binding'&&typeof binding.account==='string'&&binding.account&&profileScopeBelongsTo(identity,scope)&&(scope===base||scope===scopeFor(identity,binding.account)))profiles.push({scope,account:binding.account,label:binding.label||'',original:scope===base});};
  const first=store.get(base+':drive-binding');first.onsuccess=()=>add(base,first.result);
  const req=store.index('scope').openKeyCursor(IDBKeyRange.bound(prefix,prefix+'\uffff'), 'nextunique');
  req.onsuccess=()=>{const cursor=req.result;if(!cursor)return;const scope=cursor.key;if(profileScopeBelongsTo(identity,scope)){const get=store.get(scope+':drive-binding');get.onsuccess=()=>add(scope,get.result);}cursor.continue();};
  tx.oncomplete=()=>resolve(profiles.sort((a,b)=>Number(b.original)-Number(a.original)||a.label.localeCompare(b.label)));
  tx.onerror=()=>reject(tx.error);tx.onabort=()=>reject(tx.error||Error('Profile lookup aborted'));
 });}finally{db.close();}
}
export async function rememberDriveProfile(identity,scope){
 if(!profileScopeBelongsTo(identity,scope))throw Error('Invalid profile scope.');
 if(scope!==scopeFor(identity)&&!(await listDriveProfiles(identity)).some(p=>p.scope===scope))throw Error('Unknown profile.');
 await put(scopeFor(identity),{id:'active-drive-profile',kind:'device-preference',activeScope:scope});
}
export async function rememberedDriveProfile(identity){
 const base=scopeFor(identity),saved=await readRecord(base,'active-drive-profile');
 return saved&&profileScopeBelongsTo(identity,saved.activeScope)&&(saved.activeScope===base||(await listDriveProfiles(identity)).some(p=>p.scope===saved.activeScope))?saved.activeScope:base;
}
export const textFile=f=>/\.(txt|md|csv|json|html|css|js|xml)$/i.test(f.name)||f.mime==='text/plain';
let gis;
export async function connectGoogle(clientId){
 if(!liveDriveAllowed())throw Error('Google Drive chỉ được kết nối trên Production.');
 if(!clientId||!clientId.endsWith('.apps.googleusercontent.com'))throw Error('Thiếu cấu hình Google OAuth Client ID.');
 if(!window.google?.accounts?.oauth2){
 gis ||= new Promise((resolve,reject)=>{const s=document.createElement('script');s.src='https://accounts.google.com/gsi/client';s.async=true;s.onload=resolve;s.onerror=()=>{gis=null;reject(Error('Không tải được Google Identity'));};document.head.append(s);});
 await gis;
 }
 const auth=await new Promise((resolve,reject)=>{
 const c=window.google.accounts.oauth2.initTokenClient({client_id:clientId,scope:'https://www.googleapis.com/auth/drive.file https://www.googleapis.com/auth/drive.appdata',callback:r=>r.error?reject(Error(r.error)):resolve(r),error_callback:e=>reject(Error(e.type||'OAuth interrupted'))});
 c.requestAccessToken({prompt:'select_account'});
 });
 const scopes=['https://www.googleapis.com/auth/drive.file','https://www.googleapis.com/auth/drive.appdata'];
 const granted=new Set(String(auth.scope||'').split(/\s+/));
 if(!auth.access_token||!scopes.every(scope=>granted.has(scope)))throw Error('Google Drive permissions are incomplete. Grant both requested Drive scopes.');
 const session={token:auth.access_token,expires:Date.now()+Number(auth.expires_in||3600)*1000};
 const about=await drive(session,'/about?fields=user(permissionId,displayName,emailAddress)');
 if(!about.user?.permissionId)throw Error('Không xác định được tài khoản Drive.');
 return {...session,account:about.user.permissionId,label:about.user.emailAddress||about.user.displayName};
}
async function drive(session,path,options={},upload=false){
 if(!liveDriveAllowed()||!session?.token||Date.now()>=session.expires)throw Error('Kết nối Drive chưa có hoặc đã hết hạn.');
 const method=String(options.method||'GET').toUpperCase();
 for(let attempt=0;attempt<3;attempt++){
  if(!liveDriveAllowed()||Date.now()>=session.expires)throw Error('Drive session expired.');
  const r=await fetch((upload?UPLOAD:API)+path,{...options,headers:{...options.headers,Authorization:'Bearer '+session.token},cache:'no-store'});
  if(r.ok)return r.json();
  if(method==='GET'&&attempt<2&&(r.status===429||r.status>=500)){await new Promise(resolve=>setTimeout(resolve,Math.min(4000,500*2**attempt+Math.random()*400)));continue;}
  throw Error('Google Drive HTTP '+r.status);
 }
}
const scopeHash=async scope=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope)))).map(x=>x.toString(16).padStart(2,'0')).join('');
export async function validateBackupIntegrity(data,expected){
 if(!/^[a-f0-9]{64}$/.test(expected||'')||await scopeHash(stableString(data))!==expected)throw Error('Backup integrity check failed.');
 return true;
}
export async function rootFolder(session,scope){
 const hash=await scopeHash(scope);
 const q="trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='augustophileWorkspace' and value='"+hash+"' }";
 const list=await drive(session,'/files?fields=files(id,name)&q='+encodeURIComponent(q));
 if(list.files?.length)return list.files[0].id;
 return (await drive(session,'/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'AUGUSTOPHILE WORKSPACE',mimeType:'application/vnd.google-apps.folder',appProperties:{augustophileWorkspace:hash}})})).id;
}
async function multipart(session,meta,blob){
 const boundary='ws_'+uid();
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+(blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+boundary+'--\r\n']);
 return drive(session,'/files?uploadType=multipart&fields=id,name,webViewLink',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},true);
}
export async function uploadDocument(session,doc,parent){
 if(doc.localOnly)throw Error('Local-only exports cannot be uploaded to Drive.');
 if(!doc.blob)throw Error('Không có file cục bộ.');
 if(!/^[A-Za-z0-9_-]{1,160}$/.test(doc.id))throw Error('Invalid document ID');
 if(doc.blob.size>20*1024*1024)throw Error('V1 giới hạn tải trực tiếp 20 MB/file.');
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await doc.blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const q="trashed = false and '"+parent+"' in parents and appProperties has { key='workspaceDocumentId' and value='"+doc.id+"' }";
 const existing=await drive(session,'/files?fields=files(id,name,webViewLink,sha256Checksum)&q='+encodeURIComponent(q));
 const matching=existing.files?.find(f=>f.sha256Checksum?.toLowerCase()===hash);
 if(matching)return matching;
 return multipart(session,{name:doc.name,parents:[parent],appProperties:{workspaceDocumentId:doc.id,workspaceContentHash:hash}},doc.blob);
}
export async function backupRecords(session,scope,rows){
 const hash=await scopeHash(scope);
 const payload=backupPayload(rows);
 if(new Blob([payload]).size>20*1024*1024)throw Error('Workspace backup exceeds 20 MB. Export local recovery ZIP before reducing metadata.');
 const digest=await scopeHash(payload);
 const checkpoint=rows.find(r=>r.id==='backup-checkpoint');
 if(checkpoint?.driveId&&checkpoint.digest===digest&&checkpoint.account===session.account)return {id:checkpoint.driveId,unchanged:true,digest,localCheckpoint:true};
 const q="appProperties has { key='workspaceBackupDigest' and value='"+digest+"' } and appProperties has { key='workspaceScope' and value='"+hash+"' }";
 const known=await drive(session,'/files?spaces=appDataFolder&fields=files(id,name)&q='+encodeURIComponent(q));
 if(known.files?.length)return {...known.files[0],unchanged:true,digest};
 const name='workspace.'+hash+'.'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+uid()+'.json';
 return {...await multipart(session,{name,parents:['appDataFolder'],appProperties:{workspaceScope:hash,workspaceBackupDigest:digest}},new Blob([payload],{type:'application/json'})),digest};
}
export function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}

// Scope query is exact; page through bounded history for explicit recovery.
export async function listBackups(session,scope,{limit=100}={}){
 const hash=await scopeHash(scope),prefix='workspace.'+hash+'.';
 const q="appProperties has { key='workspaceScope' and value='"+hash+"' }";
 const files=[],seen=new Set(),tokens=new Set();
 let pageToken='';
 const max=Math.max(1,Math.min(1000,Number(limit)||100));
 for(let page=0;page<12&&files.length<max;page++){
  const r=await drive(session,'/files?spaces=appDataFolder&pageSize=100&orderBy=createdTime%20desc&fields=files(id,name,createdTime,size,appProperties),nextPageToken&q='+encodeURIComponent(q)+(pageToken?'&pageToken='+encodeURIComponent(pageToken):''));
  for(const f of r.files||[]){if(typeof f.id==='string'&&f.name?.startsWith(prefix)&&f.appProperties?.workspaceScope===hash&&!seen.has(f.id)){seen.add(f.id);files.push(f);}}
  pageToken=r.nextPageToken;if(!pageToken||tokens.has(pageToken))break;tokens.add(pageToken);
 }
 return files.slice(0,max);
}
export async function inspectBackup(session,scope,backupId){
 const binding=await readRecord(scope,'drive-binding');
 if(!binding||binding.account!==session?.account)throw Error('Drive account does not match Workspace.');
 const meta=await drive(session,'/files/'+encodeURIComponent(backupId)+'?fields=id,size,appProperties');
 if(meta.appProperties?.workspaceScope!==await scopeHash(scope)||!/^\d+$/.test(String(meta.size||''))||Number(meta.size)>20*1024*1024)throw Error('Backup scope or size is invalid.');
 const data=await drive(session,'/files/'+encodeURIComponent(backupId)+'?alt=media');
 await validateBackupIntegrity(data,meta.appProperties?.workspaceBackupDigest);
 if(data?.schemaVersion!==1||!Array.isArray(data.records)||data.records.length>100000||new Set(data.records.map(r=>r?.id)).size!==data.records.length)throw Error('Invalid backup records.');
 const valid=data.records.filter(r=>r&&typeof r.id==='string'&&/^[A-Za-z0-9:_-]{1,160}$/.test(r.id)&&['document','project','note','task','event','state','settings','snapshot','annotation','position','folder'].includes(r.kind)&&(r.kind!=='document'||(typeof r.name==='string'&&/^[A-Za-z0-9_-]{10,160}$/.test(r.driveFileId||''))));
 const plan=planSnapshotMerge(await readAll(scope),valid);
 return {records:valid,total:data.records.length,imported:plan.inserts.length,conflicts:plan.conflicts.length,skipped:plan.skipped.length+data.records.length-valid.length};
}
export async function diagnoseDrive(session,scope){
 const binding=(await readAll(scope)).find(r=>r.id==='drive-binding');
 if(!binding||binding.account!==session?.account)throw Error('Drive account does not match Workspace.');
 const about=await drive(session,'/about?fields=user(permissionId),storageQuota(limit,usage)');
 if(about.user?.permissionId!==binding.account)throw Error('Google account verification failed.');
 const backups=await listBackups(session,scope,{limit:1000});
 // Read-only: does not create folders or upload files.
 return {checkedAt:new Date().toISOString(),backupCount:backups.length,usage:about.storageQuota?.usage??null,limit:about.storageQuota?.limit??null};
}
export async function restoreBackup(session,scope,backupId){
 const binding=(await readAll(scope)).find(r=>r.id==='drive-binding');
 if(!binding||binding.account!==session.account)throw Error('Drive account does not match Workspace.');
 return mergeListedBackup(session,scope,backupId);
}
async function mergeListedBackup(session,scope,backupId){
 const inspected=await inspectBackup(session,scope,backupId);
 const result=await mergeLocalSnapshot(scope,inspected.records,backupId);
 return {...result,skipped:result.skipped+inspected.total-inspected.records.length};
}
// Explicit pull: examine remote history, never silently replace divergent data.
export async function pullLatestBackup(session,scope){
 const rows=await readAll(scope);
 if(rows.find(r=>r.id==='drive-binding')?.account!==session.account)throw Error('Drive account does not match Workspace.');
 const backups=await listBackups(session,scope,{limit:1});
 if(!backups.length)return {imported:0,skipped:0,conflicts:0,empty:true};
 const latest=backups[0];
 if(rows.some(r=>['backup-checkpoint','pull-checkpoint'].includes(r.id)&&r.driveId===latest.id&&r.account===session.account))return {imported:0,skipped:0,conflicts:0,unchanged:true};
 const result=await mergeListedBackup(session,scope,latest.id);
 await put(scope,{id:'pull-checkpoint',kind:'settings',localOnly:true,driveId:latest.id,account:session.account,at:new Date().toISOString()});
 return {...result,backupId:latest.id};
}
export async function resolveConflict(scope,conflict,choice){
 return mutateScope(scope,rows=>{
  const stored=rows.find(r=>r.id===conflict.id&&r.kind==='conflict');
  if(!stored)return {result:false};
  if(choice==='remote'){
   if(!stored.canReplace)throw Error('This conflict cannot replace a local record.');
   const target=rows.find(r=>r.id===stored.targetId);
   if(!target||stableString(portableRecord(target))!==stableString(stored.local))throw Error('Local record has changed. Compare again before replacing.');
   const protectedIds=protectedDocumentIds(rows);
   if(protectedIds.has(target.id)||[stored.remote.projectId,stored.remote.folderId,stored.remote.documentId,stored.remote.versionOf].some(id=>id&&protectedIds.has(id)))throw Error('Private record cannot be overwritten from Drive.');
   if(target.kind==='document'){
    if(!stored.metadataOnly)throw Error('Document content cannot be replaced.');
    return {records:[applyRemoteDocumentMetadata(target,stored.remote)],deleteIds:[stored.id],result:true};
   }
   return {records:[{...target,...stored.remote}],deleteIds:[stored.id],result:true};
  }
  if(choice!=='local')throw Error('Unknown resolution');
  return {deleteIds:[stored.id],result:true};
 });
}
export async function forgetRecord(scope,id){
 return mutateScope(scope,rows=>{
  const target=rows.find(r=>r.id===id);
  return {records:[{id:'tombstone:'+id,kind:'tombstone',targetId:id,localOnly:!!target?.localOnly,createdAt:new Date().toISOString()}],deleteIds:[id]};
 });
}

export async function fetchDocument(session,doc){
 if(!liveDriveAllowed()||!session?.token||Date.now()>=session.expires)throw Error('Google Drive chưa kết nối hoặc đã hết hạn.');
 if(doc.canDownload===false)throw Error('Google Drive does not permit downloading this file.');
 const fileId=encodeURIComponent(doc.driveFileId||'');
 const meta=await drive(session,'/files/'+fileId+'?fields=id,name,mimeType,size,trashed');
 if(meta.trashed)throw Error('File is in trash.');
 if(String(meta.mimeType||'').startsWith('application/vnd.google-apps.'))return {...doc,mime:meta.mimeType,size:null};
 if(Number(meta.size)>20*1024*1024)throw Error('File không khả dụng hoặc vượt giới hạn 20 MB.');
 const response=await fetch(API+'/files/'+fileId+'?alt=media',{headers:{Authorization:'Bearer '+session.token},cache:'no-store'});
 if(!response.ok)throw Error('Google Drive HTTP '+response.status);
 const blob=await response.blob();
 if(blob.size>20*1024*1024)throw Error('File vượt giới hạn 20 MB.');
 return {...doc,blob,mime:meta.mimeType,size:blob.size};
}

export function driveIdsFromLinks(input){
 const ids=new Set();
 for(const word of String(input||'').split(/[\s,;]+/)){
  try{const u=new URL(word);if(u.protocol!=='https:'||!['drive.google.com','docs.google.com'].includes(u.hostname))continue;
   const id=u.pathname.match(/\/d\/([A-Za-z0-9_-]+)/)?.[1]||u.searchParams.get('id');
   if(id&&/^[A-Za-z0-9_-]{10,160}$/.test(id))ids.add(id);
  }catch{}
 }return [...ids];
}
export async function linkDriveDocument(session,id){
 if(!/^[A-Za-z0-9_-]{10,160}$/.test(id))throw Error('Invalid Drive ID');
 const f=await drive(session,'/files/'+encodeURIComponent(id)+'?fields=id,name,mimeType,size,trashed,webViewLink,capabilities(canDownload,canEdit)');
 if(f.trashed||f.mimeType==='application/vnd.google-apps.folder')throw Error('File unavailable or is a folder');
 return record('document',{name:f.name,mime:f.mimeType,size:f.size?Number(f.size):null,driveFileId:f.id,driveUrl:f.webViewLink,source:'drive',canDownload:f.capabilities?.canDownload!==false});
}
export async function createGoogleDocument(session,parent,name,type){
 const mime={doc:'application/vnd.google-apps.document',sheet:'application/vnd.google-apps.spreadsheet',slides:'application/vnd.google-apps.presentation'}[type];
 if(!mime)throw Error('Invalid Google document type');
 const f=await drive(session,'/files?fields=id,name,mimeType,webViewLink',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name,parents:[parent],mimeType:mime})});
 return record('document',{name:f.name,mime:f.mimeType,size:null,driveFileId:f.id,driveUrl:f.webViewLink,source:'drive'});
}
export async function withWorkspaceLock(scope,action,fn){
 if(navigator.locks?.request)return navigator.locks.request('augustophile:'+scope+':'+action,{ifAvailable:true},lock=>lock?fn():false);
 return fn();
}

export async function exportLocalArchive(scope){
 const rows=await readAll(scope);
 const {default:JSZip}=await import('jszip');
 const zip=new JSZip();
 const metadata=rows.filter(r=>r.kind!=='binding').map(({blob,key,scope,...r})=>r);
 zip.file('metadata.json',JSON.stringify({schemaVersion:1,records:metadata},null,2));
 let bytes=0;
 for(const r of rows){
  if(r.kind!=='document'||!r.blob)continue;
  bytes+=r.blob.size;if(bytes>250*1024*1024)throw Error('Archive exceeds 250 MB. Export individual files instead.');
  const name=String(r.name||'document').replace(/[^a-zA-Z0-9_.\-\p{L}\p{N} ]/gu,'_').slice(0,150)||'document';
  zip.file('documents/'+String(r.id).replace(/[^a-zA-Z0-9_-]/g,'_')+'/'+name,r.blob);
 }
 return zip.generateAsync({type:'blob',compression:'STORE'});
}
export async function clearRecoverableCache(session,scope){
 const rows=await readAll(scope);
 const drafts=new Set(rows.filter(r=>r.kind==='draft').map(r=>r.documentId));
 let count=0,bytes=0,skipped=0;
 for(const r of rows){
  if(r.kind!=='document'||!r.blob||!r.driveFileId||drafts.has(r.id)||r.canDownload===false)continue;
  try{
   const meta=await drive(session,'/files/'+encodeURIComponent(r.driveFileId)+'?fields=trashed,size,sha256Checksum,capabilities(canDownload)');
   if(meta.trashed||meta.capabilities?.canDownload===false||!meta.sha256Checksum||Number(meta.size)!==r.blob.size){skipped++;continue;}
   const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await r.blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
   if(hash!==meta.sha256Checksum.toLowerCase()){skipped++;continue;}
   const fresh=await readAll(scope);
   if(fresh.some(x=>x.kind==='draft'&&x.documentId===r.id)){skipped++;continue;}
   const current=fresh.find(x=>x.id===r.id);
   if(!current?.blob||current.driveFileId!==r.driveFileId||current.blob.size!==r.blob.size){skipped++;continue;}
   const currentHash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',await current.blob.arrayBuffer()))).map(x=>x.toString(16).padStart(2,'0')).join('');
   if(currentHash!==hash){skipped++;continue;}
   const {blob,...metadata}=current;await put(scope,metadata);count++;bytes+=blob.size;
  }catch{skipped++;}
 }
 return {count,bytes,skipped};
}
