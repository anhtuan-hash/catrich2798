import React,{useEffect,useState,useRef} from 'react';
import {observeClient,identifyBrian,supabase,withCurrentFrame} from './observeBrianAccount.js';
import ObserveCollaboration from './ObserveCollaboration.jsx';
import ObserveRegistrationBridge from './ObserveRegistrationBridge.jsx';

const TABLE='observe_prod_snapshots';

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
export default function ObserveCloud({frame,language='vi',currentUser,onIdentity}){
 const tr=(vi,en)=>language==='en'?en:vi;
 const [client]=useState(()=>observeClient(currentUser?.id));
 const [session,setSession]=useState(null),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[remote,setRemote]=useState(null),[checked,setChecked]=useState(false),[loading,setLoading]=useState(true),[retry,setRetry]=useState(0);
 const baseline=useRef(null);
 const mounted=useRef(false);
 useEffect(()=>{mounted.current=true;return()=>{mounted.current=false;};},[]);
 const safeFrame=(ref,type,payload)=>withCurrentFrame(ref,currentUser?.id,()=>mounted.current,scoped=>requestFrame(scoped,type,payload));
 useEffect(()=>{baseline.current=null;},[session?.user?.id]);
 useEffect(()=>{
  if(!client||!supabase){setLoading(false);return;}
  let active=true,version=0,timer;
  function clear(){clearTimeout(timer);version++;setSession(null);setRemote(null);setChecked(false);baseline.current=null;onIdentity?.(null);}
  async function connect(){
   const v=++version;setLoading(true);
   try{const identity=await identifyBrian(currentUser.id);if(!active||v!==version)return;
    setSession({user:{id:identity.id},identity});onIdentity?.(identity);setMessage('');
   }catch(e){if(!active||v!==version)return;setSession(null);setRemote(null);setChecked(false);baseline.current=null;onIdentity?.(null);setMessage(e.message);}
   finally{if(active&&v===version)setLoading(false);}
  }
  function schedule(){clearTimeout(timer);timer=setTimeout(connect,0);}
  const {data}=supabase.auth.onAuthStateChange((event,s)=>{
   if(event==='SIGNED_OUT'||s?.user?.id!==currentUser.id){clear();setLoading(false);setMessage(tr('Phiên Brian đã kết thúc.','Brian session ended.'));return;}
   if(['SIGNED_IN','TOKEN_REFRESHED','USER_UPDATED'].includes(event))schedule();
  });
  schedule();
  return()=>{active=false;clearTimeout(timer);data.subscription.unsubscribe();};
 },[client,currentUser?.id,retry]);
 if(!client)return null;
 async function fetchRow(){
  const {data,error}=await client.from(TABLE).select('payload,revision,updated_at').eq('owner_id',session.user.id).maybeSingle();
  if(error)throw error;
  setRemote(data?{revision:data.revision,updated_at:data.updated_at}:null);setChecked(true);return data;
 }
 async function sync(kind){
  if(!session)return;
  setBusy(true);setMessage('');
  try{
   const row=await fetchRow();
   if(kind==='pull'){
    if(!row){setMessage(tr("Chưa có hồ sơ được sao lưu trực tuyến.","No cloud record yet."));return;}
    if(!window.confirm(tr("Khôi phục bản sao lưu trực tuyến sẽ thay thế hồ sơ văn bản đang mở; tệp đính kèm chỉ giữ tại thiết bị. Tiếp tục?","Restoring replaces the current text record; attachments remain local. Continue?")))return;
    await safeFrame(frame,'observe-cloud-restore',row.payload);
    baseline.current=row.revision;
    setMessage(tr("Đã khôi phục bản sao lưu · phiên bản ","Restored from cloud · revision ")+row.revision+'.');
   }else if(kind==='push'){
    if(row&&baseline.current!==row.revision){setMessage(tr('Có bản sao lưu mới hơn trên hệ thống. Hãy xuất JSON cục bộ để bảo toàn thay đổi, rồi khôi phục bản cloud trước khi lưu.','The cloud has an unsynced revision. Export local JSON to preserve edits, then restore the cloud record before saving.'));return;}
    if(row&&!window.confirm(tr("Hệ thống đã có bản sao lưu số ","Cloud already has revision ")+row.revision+tr(". Thay bằng hồ sơ hiện tại?",". Upload the current record?")))return;
    const payload=await safeFrame(frame,'observe-cloud-read');
    let result;
    if(row)result=await client.from(TABLE).update({payload,revision:row.revision+1}).eq('owner_id',session.user.id).eq('revision',row.revision).select('revision,updated_at').maybeSingle();
    else result=await client.from(TABLE).insert({owner_id:session.user.id,payload}).select('revision,updated_at').single();
    if(result.error)throw result.error;
    if(!result.data)throw Error(tr("Có thay đổi từ thiết bị khác. Hãy kiểm tra bản sao lưu trước khi lưu lại.","Revision conflict. Check the cloud record before saving."));
    baseline.current=result.data.revision;setRemote(result.data);setMessage(tr("Đã đồng bộ hồ sơ văn bản · phiên bản ","Text record synced · revision ")+result.data.revision+'.');
   }else setMessage(row?tr("Có bản sao lưu số ","Cloud backup revision ")+row.revision+'.':tr("Chưa có bản sao lưu trực tuyến.","No cloud backup yet."));
  }catch(e){setMessage(e.message||tr("Đồng bộ thất bại; dữ liệu cục bộ không bị xóa.","Sync failed; local data was not deleted."));}finally{setBusy(false);}
 }
 return <details open={!session} className="panel" style={{marginBottom:16,padding:16}}><summary style={{fontWeight:650,cursor:'pointer'}}>{tr('Tài khoản Brian và sao lưu trực tuyến','Brian account and cloud backup')}{session?' · '+tr('Đã kết nối','Connected'):''}</summary>
  <p>{tr('Bạn dùng chính tài khoản Brian hiện tại, không cần tạo tài khoản hoặc nhập lại mật khẩu. Kho dữ liệu chính thức giới hạn tài khoản tổ trưởng; vui lòng ẩn danh thông tin học sinh.','Use your existing Brian account; no new account or password is required. This limited release uses separate production storage; anonymise student information.')}</p>
  {loading?<p role="status">{tr('Đang xác minh tài khoản Brian…','Verifying Brian account…')}</p>:!session?<button type="button" disabled={busy} onClick={()=>setRetry(v=>v+1)}>{tr('Kiểm tra lại kết nối Brian','Retry Brian connection')}</button>:<><p><strong>{session.identity.name}</strong> · {session.identity.role==='leader'?tr('Tổ trưởng chuyên môn','Department leader'):session.identity.role==='teacher'?tr('Giáo viên','Teacher'):tr('Hồ sơ cá nhân','Personal workspace')}</p>{!session.identity.member&&<p>{tr('Tài khoản chưa có tổ chuyên môn được xác minh trong Brian. Bạn có thể dùng hồ sơ cá nhân; lịch chung và chia sẻ phiếu chưa được mở.','Your Brian department membership has not been verified. Personal backup is available; shared scheduling is not.')}</p>}<p>{remote?tr('Bản lưu số ','Backup revision ')+remote.revision:checked?tr('Chưa có bản sao lưu','No backup yet'):tr('Chưa kiểm tra bản lưu','Backup not checked')}</p><div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button disabled={busy} onClick={()=>sync('status')}>{tr('Kiểm tra bản sao lưu','Check cloud')}</button><button className="primary" disabled={busy} onClick={()=>sync('push')}>{tr('Sao lưu hồ sơ','Save to cloud')}</button><button disabled={busy} onClick={()=>sync('pull')}>{tr('Mở lại bản sao lưu','Restore from cloud')}</button></div></>}
  <p role="status" aria-live="polite">{busy?tr('Đang xử lý bản sao lưu… Vui lòng chờ.','Processing cloud backup… Please wait.'):message}</p><ObserveRegistrationBridge client={client} session={session} frame={frame}/>
  {session&&<ObserveCollaboration key={session.user.id+':'+session.identity.role} client={client} session={session} frame={frame} requestFrame={safeFrame} language={language}/>}
 </details>;
}

