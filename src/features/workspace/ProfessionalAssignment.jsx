import React,{useEffect,useRef,useState} from 'react';
import {UsersRound,X,Send} from 'lucide-react';
import {getRuntimeClient} from '../../services/runtime/core.js';
import {liveDriveAllowed} from './core.js';
import {assignmentPayloads} from './professionalWorkflow.js';

const groupFields='id,name,member_ids,updated_at';
async function clientFor(id){
 if(!liveDriveAllowed())throw Error('Preview only');
 const client=getRuntimeClient();if(!client)throw Error('Unavailable');
 const auth=await client.auth.getUser();if(auth.error||auth.data?.user?.id!==id)throw Error('Session changed');
 return client;
}
export default function ProfessionalAssignment({userId,language,onClose,onCreated}){
 const en=language==='en',tr=(vi,e)=>en?e:vi;
 const [groups,setGroups]=useState([]),[state,setState]=useState('loading'),[groupId,setGroupId]=useState(''),[title,setTitle]=useState(''),[description,setDescription]=useState(''),[due,setDue]=useState(''),[priority,setPriority]=useState('normal'),[itemType,setItemType]=useState('task'),[pending,setPending]=useState(false),[error,setError]=useState(''),[uncertain,setUncertain]=useState(false);
 const lock=useRef(false);
 useEffect(()=>{let live=true;(async()=>{try{const client=await clientFor(userId);const r=await client.from('lesson_check_teacher_groups').select(groupFields).eq('owner_id',userId).order('name').limit(100);if(r.error)throw r.error;if(live){setGroups(r.data||[]);setState('ready');}}catch{if(live)setState('error');}})();return()=>{live=false;};},[userId]);
 const group=groups.find(g=>g.id===groupId),count=new Set(group?.member_ids||[]).size;
 async function submit(e){
  e.preventDefault();if(lock.current||uncertain||!group||!title.trim()||!count)return;
  if(!window.confirm(tr('Giao riêng một nhiệm vụ cho từng giáo viên trong nhóm ('+count+' người)?','Assign a separate item to each teacher in this group ('+count+')?')))return;
  lock.current=true;setPending(true);setError('');let attempted=false;
  try{
   const client=await clientFor(userId);
   // Re-read the selected owner-scoped group so an outdated membership cannot be used.
   const fresh=await client.from('lesson_check_teacher_groups').select(groupFields).eq('owner_id',userId).eq('id',groupId).single();
   if(fresh.error||!fresh.data||fresh.data.updated_at!==group.updated_at||JSON.stringify([...new Set(fresh.data.member_ids)].sort())!==JSON.stringify([...new Set(group.member_ids)].sort()))throw Error('Group changed');
   const rows=assignmentPayloads({owner:userId,group:fresh.data,title,description,due,priority,itemType,makeId:()=>crypto.randomUUID()});
   attempted=true;
   const r=await client.from('work_hub_items').insert(rows).select('id');
   if(r.error||r.data?.length!==rows.length)throw Error('Insert not confirmed');
   window.dispatchEvent(new CustomEvent('bes-work-hub-refresh-requested',{detail:{source:'workspace'}}));onCreated();
  }catch{if(attempted){setUncertain(true);setError(tr('Chưa xác nhận được kết quả. Hãy đóng và làm mới danh sách trước khi giao lại để tránh trùng nhiệm vụ.','Result not confirmed. Close and refresh before assigning again to avoid duplicates.'));}else setError(tr('Không thể xác minh nhóm hoặc thông tin nhiệm vụ. Hãy mở lại biểu mẫu.','Unable to verify group or assignment. Reopen the form.'));}
  finally{lock.current=false;setPending(false);}
 }
 return <section className="aws-assign"><header><div><h3><UsersRound size={19}/>{tr('Giao việc theo nhóm','Group assignment')}</h3><small>{tr('Mỗi giáo viên nhận một nhiệm vụ riêng để theo dõi tiến độ độc lập.','Each teacher receives a separate item for individual tracking.')}</small></div><button disabled={pending} onClick={onClose} aria-label={tr('Đóng','Close')}><X size={18}/></button></header>
 {state==='ready'&&groups.length?<form onSubmit={submit}><label>{tr('Nhóm giáo viên','Teacher group')}<select required value={groupId} onChange={e=>setGroupId(e.target.value)} disabled={pending}><option value="">{tr('Chọn nhóm','Select a group')}</option>{groups.map(g=><option key={g.id} value={g.id}>{g.name} ({new Set(g.member_ids||[]).size})</option>)}</select></label><label>{tr('Tên nhiệm vụ','Title')}<input required maxLength={240} value={title} onChange={e=>setTitle(e.target.value)} disabled={pending}/></label><label className="aws-assign-wide">{tr('Yêu cầu thực hiện','Instructions')}<textarea maxLength={4000} value={description} onChange={e=>setDescription(e.target.value)} disabled={pending}/></label><label>{tr('Loại hồ sơ','Item type')}<select value={itemType} onChange={e=>setItemType(e.target.value)} disabled={pending}><option value="task">{tr('Nhiệm vụ','Task')}</option><option value="approval">{tr('Hồ sơ cần duyệt','Approval')}</option><option value="document">{tr('Tài liệu','Document')}</option></select></label><label>{tr('Thời hạn','Deadline')}<input type="date" value={due} onChange={e=>setDue(e.target.value)} disabled={pending}/></label><label>{tr('Ưu tiên','Priority')}<select value={priority} onChange={e=>setPriority(e.target.value)} disabled={pending}><option value="normal">{tr('Bình thường','Normal')}</option><option value="high">{tr('Cao','High')}</option><option value="urgent">{tr('Khẩn','Urgent')}</option><option value="low">{tr('Thấp','Low')}</option></select></label><div className="aws-assign-wide aws-assign-footer"><small>{count} {tr('người nhận','recipients')}</small><button type="submit" className="aws-primary-action" disabled={pending||uncertain||!count||!title.trim()}><Send size={15}/>{pending?tr('Đang giao…','Assigning…'):tr('Giao nhiệm vụ','Assign')}</button></div></form>:<p role="status">{state==='loading'?tr('Đang tải nhóm…','Loading groups…'):state==='error'?tr('Không tải được nhóm giáo viên.','Unable to load teacher groups.'):tr('Chưa có nhóm giáo viên đã lưu. Tạo nhóm trong hệ thống Kiểm tra, đánh giá trước.','No saved teacher groups. Create a group in Assessment first.')}</p>}
 {error&&<p role="alert" className="aws-message">{error}</p>}</section>;
}
