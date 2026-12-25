import React,{useEffect,useState,useRef} from 'react';
import {createClient} from '@supabase/supabase-js';
import ObserveCollaboration from './ObserveCollaboration.jsx';
import ObserveRegistrationBridge from './ObserveRegistrationBridge.jsx';

// Dedicated FREE Preview project, never the Brian/PEK Supabase instance.
// Publishable key only; row-level security is authoritative.
const URL="https://iobggylkrwnjjziusgyn.supabase.co";
const KEY="sb_publishable_z-A2OccSdkqU-wMTk0x7nQ_FDKzI3jc";
const TABLE='observe_preview_snapshots';
const HOST='catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app';

function requestFrame(frame,type,payload){
 return new Promise((resolve,reject)=>{
  const target=frame.current?.contentWindow;
  if(!target){reject(Error('Chưa mở được phiên Observe.'));return;}
  const id=crypto.randomUUID();
  const finish=()=>{window.removeEventListener('message',listen);clearTimeout(timer);};
  const listen=event=>{
   if(event.origin!==window.location.origin||event.source!==target||event.data?.type!=='observe-cloud-result'||event.data.id!==id)return;
   finish();event.data.error?reject(Error(event.data.error)):resolve(event.data.payload);
  };
  const timer=setTimeout(()=>{finish();reject(Error('Observe chưa phản hồi. Hãy mở lại công cụ.'));},5000);
  window.addEventListener('message',listen);
  target.postMessage({type,id,payload},window.location.origin);
 });
}
export default function ObserveCloud({frame,language='vi'}){
 const tr=(vi,en)=>language==='en'?en:vi;
 const [client]=useState(()=>window.location.hostname===HOST?createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'brian-observe-preview-auth'}}):null);
 const [session,setSession]=useState(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[remote,setRemote]=useState(null);
 const baseline=useRef(null);
 useEffect(()=>{baseline.current=null;},[session?.user?.id]);
 useEffect(()=>{if(!client)return;const {data}=client.auth.onAuthStateChange((event,s)=>{setSession(s);if(event==='SIGNED_OUT')setRemote(null);});return()=>{data.subscription.unsubscribe();client.auth.stopAutoRefresh();};},[client]);
 if(!client)return null;
 async function setUp(kind){
  if(!email||password.length<8){setMessage(tr("Nhập email thử nghiệm và mật khẩu ít nhất 8 ký tự.","Enter a test email and a password of at least 8 characters."));return;}
  setBusy(true);setMessage('');
  try{
   const result=kind==='signup'?await client.auth.signUp({email,password}):await client.auth.signInWithPassword({email,password});
   if(result.error)throw result.error;
   setSession(result.data.session);setPassword('');
   setMessage(result.data.session?tr("Đã đăng nhập tài khoản Observe.","Signed in to the isolated Observe project."):tr("Hãy kiểm tra email xác nhận, sau đó quay lại Preview và đăng nhập.","Check the confirmation email, then return to Preview and sign in."));
  }catch(e){setMessage(e.message||tr("Không thể đăng nhập.","Unable to sign in."));}finally{setBusy(false);}
 }
 async function fetchRow(){
  const {data,error}=await client.from(TABLE).select('payload,revision,updated_at').eq('owner_id',session.user.id).maybeSingle();
  if(error)throw error;
  setRemote(data?{revision:data.revision,updated_at:data.updated_at}:null);return data;
 }
 async function sync(kind){
  if(!session)return;
  setBusy(true);setMessage('');
  try{
   const row=await fetchRow();
   if(kind==='pull'){
    if(!row){setMessage(tr("Chưa có hồ sơ được sao lưu trực tuyến.","No cloud record yet."));return;}
    if(!window.confirm(tr("Khôi phục bản sao lưu trực tuyến sẽ thay thế hồ sơ văn bản đang mở; tệp đính kèm chỉ giữ tại thiết bị. Tiếp tục?","Restoring replaces the current text record; attachments remain local. Continue?")))return;
    await requestFrame(frame,'observe-cloud-restore',row.payload);
    baseline.current=row.revision;
    setMessage(tr("Đã khôi phục bản sao lưu · phiên bản ","Restored from cloud · revision ")+row.revision+'.');
   }else if(kind==='push'){
    if(row&&baseline.current!==row.revision){setMessage(tr('Có bản sao lưu mới hơn trên hệ thống. Hãy xuất JSON cục bộ để bảo toàn thay đổi, rồi khôi phục bản cloud trước khi lưu.','The cloud has an unsynced revision. Export local JSON to preserve edits, then restore the cloud record before saving.'));return;}
    if(row&&!window.confirm(tr("Hệ thống đã có bản sao lưu số ","Cloud already has revision ")+row.revision+tr(". Thay bằng hồ sơ hiện tại?",". Upload the current record?")))return;
    const payload=await requestFrame(frame,'observe-cloud-read');
    let result;
    if(row)result=await client.from(TABLE).update({payload,revision:row.revision+1}).eq('owner_id',session.user.id).eq('revision',row.revision).select('revision,updated_at').maybeSingle();
    else result=await client.from(TABLE).insert({owner_id:session.user.id,payload}).select('revision,updated_at').single();
    if(result.error)throw result.error;
    if(!result.data)throw Error(tr("Có thay đổi từ thiết bị khác. Hãy kiểm tra bản sao lưu trước khi lưu lại.","Revision conflict. Check the cloud record before saving."));
    baseline.current=result.data.revision;setRemote(result.data);setMessage(tr("Đã đồng bộ hồ sơ văn bản · phiên bản ","Text record synced · revision ")+result.data.revision+'.');
   }else setMessage(row?tr("Có bản sao lưu số ","Cloud backup revision ")+row.revision+'.':tr("Chưa có bản sao lưu trực tuyến.","No cloud backup yet."));
  }catch(e){setMessage(e.message||tr("Đồng bộ thất bại; dữ liệu cục bộ không bị xóa.","Sync failed; local data was not deleted."));}finally{setBusy(false);}
 }
 return <details className="panel" style={{marginBottom:16,padding:16}}><summary style={{fontWeight:650,cursor:'pointer'}} >{tr("Tài khoản Observe và sao lưu trực tuyến (thử nghiệm)","Cloud sync preview · isolated Supabase")}</summary>
  <p >{tr("Dùng tài khoản Observe riêng để lưu và mở lại hồ sơ trên thiết bị khác. Không dùng mật khẩu Brian/PEK. Chỉ nhập thông tin minh họa; tệp đính kèm cần sao lưu riêng ở bên dưới.","Only your separate Observe account can access its own cloud record. Do not reuse Brian/PEK passwords; use demo data only. Attachments are backed up separately by session below.")}</p>
  {!session?<form onSubmit={e=>{e.preventDefault();setUp('signin');}} style={{display:'grid',gap:8,maxWidth:400}}>
   <label >{tr("Email thử nghiệm","Test email")}<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required /></label>
   <label >{tr("Mật khẩu riêng","Separate password")}<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required /></label>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="primary" disabled={busy} >{tr("Đăng nhập Observe","Sign in to Observe")}</button><button type="button" disabled={busy} onClick={()=>setUp('signup')} >{tr("Tạo tài khoản thử nghiệm","Create a test account")}</button></div>
  </form>:<><p>{tr('Tài khoản Observe:','Cloud account:')} {session.user.email} · {remote?tr('Phiên bản ','Revision ')+remote.revision:tr('Chưa kiểm tra bản lưu','Cloud backup not checked')}</p><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button disabled={busy} onClick={()=>sync('status')} >{tr("Kiểm tra bản sao lưu","Check cloud")}</button><button className="primary" disabled={busy} onClick={()=>sync('push')} >{tr("Sao lưu hồ sơ","Save to cloud")}</button><button disabled={busy} onClick={()=>sync('pull')} >{tr("Mở lại bản sao lưu","Restore from cloud")}</button><button disabled={busy} onClick={async()=>{setBusy(true);try{await client.auth.signOut();setSession(null);setRemote(null);setMessage(tr("Đã đăng xuất Observe.","Signed out of the cloud."));}finally{setBusy(false);}}} >{tr("Đăng xuất","Sign out of cloud")}</button></div></>}
  <p role="status" aria-live="polite">{message}</p><ObserveRegistrationBridge client={client} session={session} frame={frame}/>
  {session&&<ObserveCollaboration key={session.user.id} client={client} session={session} frame={frame} requestFrame={requestFrame} language={language}/>}
 </details>;
}
