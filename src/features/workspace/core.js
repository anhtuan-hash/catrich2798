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
export const readAll=scope=>transaction('readonly',s=>s.index('scope').getAll(scope));
export const put=(scope,record)=>transaction('readwrite',s=>s.put({...record,scope,key:scope+':'+record.id}));
export const remove=(scope,id)=>transaction('readwrite',s=>s.delete(scope+':'+id));
export const record=(kind,fields={})=>({id:uid(),kind,createdAt:new Date().toISOString(),...fields});
export const scopeFor=id=>JSON.stringify([liveDriveAllowed()?'production':'preview',String(id)]);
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
 const session={token:auth.access_token,expires:Date.now()+Number(auth.expires_in||3600)*1000};
 const about=await drive(session,'/about?fields=user(permissionId,displayName,emailAddress)');
 if(!about.user?.permissionId)throw Error('Không xác định được tài khoản Drive.');
 return {...session,account:about.user.permissionId,label:about.user.emailAddress||about.user.displayName};
}
async function drive(session,path,options={},upload=false){
 if(!liveDriveAllowed()||!session?.token||Date.now()>=session.expires)throw Error('Kết nối Drive chưa có hoặc đã hết hạn.');
 const r=await fetch((upload?UPLOAD:API)+path,{...options,headers:{...options.headers,Authorization:'Bearer '+session.token},cache:'no-store'});
 if(!r.ok)throw Error('Google Drive HTTP '+r.status);
 return r.json();
}
export async function rootFolder(session){
 const q="trashed = false and mimeType = 'application/vnd.google-apps.folder' and appProperties has { key='augustophileWorkspace' and value='v1' }";
 const list=await drive(session,'/files?fields=files(id,name)&q='+encodeURIComponent(q));
 if(list.files?.length)return list.files[0].id;
 return (await drive(session,'/files?fields=id',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({name:'AUGUSTOPHILE WORKSPACE',mimeType:'application/vnd.google-apps.folder',appProperties:{augustophileWorkspace:'v1'}})})).id;
}
async function multipart(session,meta,blob){
 const boundary='ws_'+uid();
 const body=new Blob(['--'+boundary+'\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n',JSON.stringify(meta),'\r\n--'+boundary+'\r\nContent-Type: '+(blob.type||'application/octet-stream')+'\r\n\r\n',blob,'\r\n--'+boundary+'--\r\n']);
 return drive(session,'/files?uploadType=multipart&fields=id,name,webViewLink',{method:'POST',headers:{'Content-Type':'multipart/related; boundary='+boundary},body},true);
}
export async function uploadDocument(session,doc,parent){
 if(!doc.blob)throw Error('Không có file cục bộ.');
 if(doc.blob.size>20*1024*1024)throw Error('V1 giới hạn tải trực tiếp 20 MB/file.');
 const q="trashed = false and appProperties has { key='workspaceDocumentId' and value='"+doc.id+"' }";
 const existing=await drive(session,'/files?fields=files(id,name,webViewLink)&q='+encodeURIComponent(q));
 if(existing.files?.length)return existing.files[0];
 return multipart(session,{name:doc.name,parents:[parent],appProperties:{workspaceDocumentId:doc.id}},doc.blob);
}
export async function backupRecords(session,scope,rows){
 const clean=rows.filter(x=>x.kind!=='binding').map(({blob,key,scope,...x})=>x);
 const hash=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode(scope)))).map(x=>x.toString(16).padStart(2,'0')).join('');
 const name='workspace.'+hash+'.'+new Date().toISOString().replace(/[:.]/g,'-')+'.'+uid()+'.json';
 return multipart(session,{name,parents:['appDataFolder']},new Blob([JSON.stringify({schemaVersion:1,records:clean})],{type:'application/json'}));
}
export function download(blob,name){const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
