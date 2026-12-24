import React,{useEffect,useState} from 'react';
import {createClient} from '@supabase/supabase-js';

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
export default function ObserveCloud({frame}){
 const [client]=useState(()=>window.location.hostname===HOST?createClient(URL,KEY,{auth:{persistSession:false,autoRefreshToken:true,detectSessionInUrl:false,storageKey:'brian-observe-preview-auth'}}):null);
 const [session,setSession]=useState(null),[email,setEmail]=useState(''),[password,setPassword]=useState(''),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[remote,setRemote]=useState(null);
 useEffect(()=>{if(!client)return;const {data}=client.auth.onAuthStateChange((event,s)=>{setSession(s);if(event==='SIGNED_OUT')setRemote(null);});return()=>{data.subscription.unsubscribe();client.auth.stopAutoRefresh();};},[client]);
 if(!client)return null;
 async function setUp(kind){
  if(!email||password.length<8){setMessage('Nhập email thử nghiệm và mật khẩu ít nhất 8 ký tự.');return;}
  setBusy(true);setMessage('');
  try{
   const result=kind==='signup'?await client.auth.signUp({email,password}):await client.auth.signInWithPassword({email,password});
   if(result.error)throw result.error;
   setSession(result.data.session);setPassword('');
   setMessage(result.data.session?'Đăng nhập project Observe riêng thành công.':'Hãy kiểm tra email xác nhận, sau đó quay lại Preview và đăng nhập.');
  }catch(e){setMessage(e.message||'Không thể đăng nhập.');}finally{setBusy(false);}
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
    if(!row){setMessage('Chưa có hồ sơ trên cloud.');return;}
    if(!window.confirm('Khôi phục hồ sơ cloud sẽ thay thế hồ sơ văn bản đang mở; tệp đính kèm chỉ giữ tại thiết bị. Tiếp tục?'))return;
    await requestFrame(frame,'observe-cloud-restore',row.payload);
    setMessage('Đã khôi phục từ cloud · phiên bản '+row.revision+'.');
   }else if(kind==='push'){
    if(row&&!window.confirm('Cloud đã có phiên bản '+row.revision+'. Ghi bản hồ sơ hiện tại lên cloud?'))return;
    const payload=await requestFrame(frame,'observe-cloud-read');
    let result;
    if(row)result=await client.from(TABLE).update({payload,revision:row.revision+1}).eq('owner_id',session.user.id).eq('revision',row.revision).select('revision,updated_at').maybeSingle();
    else result=await client.from(TABLE).insert({owner_id:session.user.id,payload}).select('revision,updated_at').single();
    if(result.error)throw result.error;
    if(!result.data)throw Error('Xung đột phiên bản. Kiểm tra lại hồ sơ cloud trước khi ghi.');
    setRemote(result.data);setMessage('Đã đồng bộ hồ sơ văn bản · phiên bản '+result.data.revision+'.');
   }else setMessage(row?'Có bản lưu cloud phiên bản '+row.revision+'.':'Chưa có bản lưu cloud.');
  }catch(e){setMessage(e.message||'Đồng bộ thất bại; dữ liệu cục bộ không bị xóa.');}finally{setBusy(false);}
 }
 return <details className="panel" style={{marginBottom:16,padding:16}}><summary style={{fontWeight:650,cursor:'pointer'}}>Đồng bộ thử nghiệm · Supabase riêng</summary>
  <p>Chỉ tài khoản Observe riêng mới truy cập hồ sơ cloud của mình. Không dùng mật khẩu Brian/PEK, chỉ nhập dữ liệu giả lập. Tệp đính kèm không đồng bộ trong phiên bản này.</p>
  {!session?<form onSubmit={e=>{e.preventDefault();setUp('signin');}} style={{display:'grid',gap:8,maxWidth:400}}>
   <label>Email thử nghiệm<input type="email" autoComplete="username" value={email} onChange={e=>setEmail(e.target.value)} required /></label>
   <label>Mật khẩu riêng<input type="password" autoComplete="current-password" value={password} onChange={e=>setPassword(e.target.value)} minLength={8} required /></label>
   <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button className="primary" disabled={busy}>Đăng nhập Observe</button><button type="button" disabled={busy} onClick={()=>setUp('signup')}>Tạo tài khoản thử nghiệm</button></div>
  </form>:<><p>Tài khoản cloud: {session.user.email} · {remote?'Phiên bản '+remote.revision:'Chưa kiểm tra bản lưu'}</p><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button disabled={busy} onClick={()=>sync('status')}>Kiểm tra cloud</button><button className="primary" disabled={busy} onClick={()=>sync('push')}>Lưu lên cloud</button><button disabled={busy} onClick={()=>sync('pull')}>Khôi phục từ cloud</button><button disabled={busy} onClick={async()=>{setBusy(true);try{await client.auth.signOut();setSession(null);setRemote(null);setMessage('Đã đăng xuất cloud.');}finally{setBusy(false);}}}>Đăng xuất cloud</button></div></>}
  <p role="status" aria-live="polite">{message}</p>
 </details>;
}
