import {useEffect} from 'react';
const MEMBERS='observe_preview_members',REG='observe_preview_registrations',ATT='observe_preview_attendance';
const requestType='observe-registration-request',resultType='observe-registration-result';
function checked(result){if(result.error)throw Error(result.error.message);return result.data;}
const fields=p=>({title:String(p.title||'').trim(),class_name:String(p.class_name||'').trim(),lesson_date:String(p.lesson_date||''),shift:String(p.shift||''),period:Number(p.period),purpose:String(p.purpose||'').trim()});
async function member(client,userId){
 const me=checked(await client.from(MEMBERS).select('user_id,department,display_name,member_role').eq('user_id',userId).maybeSingle());
 if(!me)throw Error('Tài khoản Brian chưa có thành viên tổ chuyên môn được xác minh. Liên hệ quản trị viên.');
 return me;
}
async function list(client,userId){
 const [me,roster,registrations,attendance]=(await Promise.all([member(client,userId),client.from(MEMBERS).select('user_id,department,display_name,member_role').order('display_name').limit(501).then(checked),client.from(REG).select('*').order('lesson_date').order('period').limit(501).then(checked),client.from(ATT).select('*').limit(2001).then(checked)]));
 if(roster.length>500||registrations.length>500||attendance.length>2000)throw Error('Lịch vượt giới hạn preview; cần bổ sung phân trang trước khi tiếp tục.');
 return {me,roster,registrations,attendance};
}
async function mutate(client,userId,action,p){
 if(action==='load')return list(client,userId);
 if(action==='save'&&!p.id){const me=await member(client,userId);checked(await client.from(REG).insert({...fields(p),department:me.department,owner_id:userId}));return list(client,userId);}
 const data=await list(client,userId),me=data.me,r=data.registrations.find(x=>x.id===p.id),isLeader=me.member_role==='leader',mine=r?.owner_id===userId;
 if(!r||r.updated_at!==p.version)throw Error('Lịch đã thay đổi hoặc không còn quyền truy cập. Hãy làm mới.');
 async function updateRegistration(patch){const saved=checked(await client.from(REG).update(patch).eq('id',r.id).eq('updated_at',r.updated_at).select('id').maybeSingle());if(!saved)throw Error('Lịch đã thay đổi. Hãy làm mới.');}
 if(action==='save'){if(!(isLeader&&['pending','needs_changes','approved'].includes(r.status)||mine&&['pending','needs_changes'].includes(r.status)))throw Error('Không có quyền chỉnh sửa lịch.');await updateRegistration({...fields(p),status:mine&&r.status==='needs_changes'?'pending':r.status});}
 else if(action==='review'){if(!isLeader||r.status!=='pending'||!['approved','needs_changes','rejected'].includes(p.status))throw Error('Không có quyền phê duyệt.');const note=String(p.review_note||'').trim();if(note.length>2000||p.status!=='approved'&&!note)throw Error('Cần ghi lý do điều chỉnh hoặc từ chối.');await updateRegistration({status:p.status,review_note:note});}
 else if(action==='cancel'){if(!mine&&!isLeader||!['pending','approved','needs_changes'].includes(r.status))throw Error('Không có quyền hủy.');await updateRegistration({status:'cancelled'});}
 else if(action==='participate'||action==='attendance'){
  if(r.status!=='approved')throw Error('Chỉ thao tác với tiết đã duyệt.');
  const participant=String(p.participant_id||userId),a=data.attendance.find(x=>x.registration_id===r.id&&x.participant_id===participant);
  if(participant===r.owner_id||!data.roster.some(x=>x.user_id===participant))throw Error('Người tham dự không hợp lệ.');
  async function updateAttendance(patch){const saved=checked(await client.from(ATT).update(patch).eq('registration_id',r.id).eq('participant_id',participant).eq('updated_at',a.updated_at).select('participant_id').maybeSingle());if(!saved)throw Error('Trạng thái tham dự đã thay đổi. Hãy làm mới.');}
  if(action==='participate'){const kind=p.kind,status=kind==='invite'?'invited':'confirmed';if(!(kind==='self'&&participant===userId||kind==='invite'&&mine||kind==='assigned'&&isLeader)||a&&!['declined','withdrawn'].includes(a.status))throw Error('Không có quyền hoặc đã có đăng ký tham dự.');if(a)await updateAttendance({kind,status});else checked(await client.from(ATT).insert({registration_id:r.id,participant_id:participant,kind,status}));}
  else{if(!a||p.attendanceVersion!==a.updated_at)throw Error('Trạng thái tham dự đã thay đổi. Hãy làm mới.');await updateAttendance({status:p.status});}
 }else throw Error('Thao tác không hợp lệ.');
 return list(client,userId);
}
export default function ObserveRegistrationBridge({client,session,frame}){
 useEffect(()=>{
  const userId=session?.user?.id;let active=true;
  const notify=()=>frame.current?.contentWindow?.postMessage({type:'observe-registration-invalidated'},window.location.origin);
  notify();
  async function listen(event){
   if(event.origin!==window.location.origin||event.source!==frame.current?.contentWindow||event.data?.type!==requestType||typeof event.data.id!=='string')return;
   const {id,action,payload}=event.data,target=event.source;
   const reply=(result,error)=>{if(active)target.postMessage({type:resultType,id,result,error},window.location.origin);};
   try{if(!client||!userId)throw Error('Chưa xác minh được tài khoản Brian. Mở phần Tài khoản Brian và sao lưu trực tuyến để kiểm tra.');if(!['load','save','review','cancel','participate','attendance'].includes(action))throw Error('Thao tác không hợp lệ.');const result=await mutate(client,userId,action,payload||{});reply(result);}
   catch(e){reply(null,String(e.message||e));}
  }
  window.addEventListener('message',listen);
  return()=>{active=false;window.removeEventListener('message',listen);notify();};
 },[client,session?.user?.id,frame]);
 return null;
}

