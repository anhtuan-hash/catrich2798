import React,{useEffect,useRef,useState} from 'react';
import {FileText,MessageSquare,Clock,X,ExternalLink,Send,CheckCircle2,AlertTriangle} from 'lucide-react';
import {getRuntimeClient} from '../../services/runtime/core.js';
import {liveDriveAllowed} from './core.js';
import {localDay} from './insights.js';
import {professionalActions,professionalScope} from './professionalWorkflow.js';

const LABELS={assigned:['Đã giao','Assigned'],accepted:['Đã nhận','Accepted'],in_progress:['Đang làm','In progress'],submitted:['Chờ duyệt','Submitted'],changes_requested:['Cần chỉnh sửa','Changes requested'],approved:['Đã duyệt','Approved'],completed:['Hoàn thành','Completed'],draft:['Bản nháp','Draft'],cancelled:['Đã hủy','Cancelled'],archived:['Lưu trữ','Archived']};
const ACTIONS={accepted:['Nhận việc','Accept'],in_progress:['Bắt đầu thực hiện','Start work'],submitted:['Nộp phản hồi văn bản','Submit text response'],changes_requested:['Yêu cầu chỉnh sửa','Request changes'],approved:['Phê duyệt','Approve']};
const COLS='id,title,description,status,item_type,due_at,owner_id,assignee_ids,updated_at,attachments';
async function authorizedClient(userId){
 if(!liveDriveAllowed())throw Error('Preview only');
 const client=getRuntimeClient();if(!client)throw Error('Not connected');
 const auth=await client.auth.getUser();if(auth.error||auth.data?.user?.id!==userId)throw Error('Session changed');
 return client;
}
async function getItem(client,id,userId,leader){
 const {data,error}=await client.from('work_hub_items').select(COLS).eq('id',id).single();
 if(error||!professionalScope(data,userId,leader))throw Error('Not accessible');
 return data;
}
export default function ProfessionalDetail({item,userId,leader,language,onClose,onChanged,openFull}){
 const en=language==='en',tr=(vi,e)=>en?e:vi;
 const [data,setData]=useState(null),[comments,setComments]=useState([]),[commentCount,setCommentCount]=useState(null),[activity,setActivity]=useState([]),[note,setNote]=useState(''),[state,setState]=useState('loading'),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[rev,refresh]=useState(0);
 const lock=useRef(false),dialog=useRef(null),previous=useRef(null);
 useEffect(()=>{previous.current=document.activeElement;dialog.current?.focus();return()=>{previous.current?.focus?.();};},[]);
 useEffect(()=>{let active=true;setState('loading');setData(null);setComments([]);setCommentCount(null);setActivity([]);
 (async()=>{try{const client=await authorizedClient(userId);const fresh=await getItem(client,item.id,userId,leader);
 const [c,a]=await Promise.all([client.from('work_hub_comments').select('id,author_id,body,comment_type,attachments,created_at',{count:'exact'}).eq('item_id',item.id).order('created_at',{ascending:false}).limit(30),client.from('work_hub_activity').select('id,event_type,message,from_status,to_status,created_at').eq('item_id',item.id).order('created_at',{ascending:false}).limit(20)]);
 if(c.error||a.error)throw Error('Unable to load details');if(active){setData(fresh);setComments(c.data||[]);setCommentCount(c.count);setActivity(a.data||[]);setState('ready');}}catch{if(active)setState('error');}})();
 return()=>{active=false;};
 },[item.id,userId,leader,rev]);
 const status=s=>LABELS[s]?.[en?1:0]||s||'—';
 const actionLabel=s=>ACTIONS[s]?.[en?1:0]||s;
 async function mutate(action){
  if(lock.current||state!=='ready'||!data)return;
  const body=note.trim();
  if(['comment','submitted','changes_requested'].includes(action)&&!body){setMessage(tr('Vui lòng nhập nội dung phản hồi.','Please enter a response.'));return;}
  if(body.length>4000){setMessage(tr('Nội dung tối đa 4.000 ký tự.','Maximum 4,000 characters.'));return;}
  if(action!=='comment'&&!professionalActions(data,userId,leader).includes(action))return;
  if(['approved','submitted'].includes(action)&&!available.includes(action))return;
  if(['submitted','approved','changes_requested'].includes(action)&&!window.confirm(tr('Xác nhận: ','Confirm: ')+actionLabel(action)+'?'))return;
  lock.current=true;setPending(true);setMessage('');
  try{
   const client=await authorizedClient(userId),fresh=await getItem(client,item.id,userId,leader);
   if(fresh.updated_at!==data.updated_at||fresh.status!==data.status){setMessage(tr('Công việc vừa thay đổi. Vui lòng kiểm tra lại.','This item changed. Please review again.'));refresh(n=>n+1);return;}
   if(action==='comment'){
     const {error}=await client.from('work_hub_comments').insert({item_id:item.id,author_id:userId,body,comment_type:'comment',attachments:[]});if(error)throw error;
   }else{
     if(!professionalActions(fresh,userId,leader).includes(action))throw Error('Invalid transition');
     if(action==='approved'||action==='submitted'){
       const check=await client.from('work_hub_comments').select('id,comment_type,attachments',{count:'exact'}).eq('item_id',item.id).order('created_at',{ascending:false}).limit(30);
       const latest=check.data||[];if(check.error||check.count!==latest.length||check.count!==commentCount||latest.some(c=>c.attachments?.length)||fresh.attachments?.length||(action==='approved'&&!latest.some(c=>c.comment_type==='submission')))throw Error('Review full Work Hub');
     }
     // Full Work Hub remains the file-submission and archive interface.
     const rpc=action==='submitted'?'bes_v1133_submit_work_response':'work_hub_transition_item';
     const args=action==='submitted'?{target_item:item.id,response_body:body,response_attachments:[]}:{target_item:item.id,next_status:action,transition_note:body};
     const {error}=await client.rpc(rpc,args);if(error)throw error;
   }
   setNote('');setMessage(tr('Đã lưu phản hồi.','Saved successfully.'));
   window.dispatchEvent(new CustomEvent('bes-work-hub-refresh-requested',{detail:{source:'workspace'}}));
   if(action==='comment')refresh(n=>n+1);else onChanged();
  }catch{setMessage(tr('Không thể lưu. Kiểm tra lại quyền hoặc mở kênh chuyên môn.','Unable to save. Check permissions or open Work Hub.'));}
  finally{lock.current=false;setPending(false);}
 }
 const date=value=>value?new Date(value).toLocaleString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'—';
 const allowed=professionalActions(data,userId,leader);
 const attachmentCount=(Array.isArray(data?.attachments)?data.attachments.length:0)+comments.reduce((n,c)=>n+(Array.isArray(c.attachments)?c.attachments.length:0),0);
 // File reviews must use the existing full interface; avoid approving an unseen attachment.
 const fullReviewRequired=attachmentCount>0||commentCount===null||commentCount!==comments.length;
 const available=allowed.filter(a=>!(fullReviewRequired&&['approved','submitted'].includes(a))&&!(a==='approved'&&!comments.some(c=>c.comment_type==='submission')));
 return <section className="aws-prof-detail" ref={dialog} tabIndex={-1} aria-label={tr('Chi tiết công việc','Work item detail')} onKeyDown={e=>{if(e.key==='Escape'&&!pending){e.stopPropagation();onClose();}}}>
 <header><div><small>{tr('Hồ sơ chuyên môn','Professional record')}</small><h3>{data?.title||item.title}</h3></div><button aria-label={tr('Đóng','Close')} disabled={pending} onClick={onClose}><X size={18}/></button></header>
 {state==='ready'?<>
 <div className="aws-detail-facts"><span><Clock size={15}/>{tr('Hạn: ','Due: ')}{data.due_at?localDay(data.due_at):'—'}</span><span><FileText size={15}/>{status(data.status)}</span></div>
 <p className="aws-detail-description">{data.description||tr('Không có mô tả.','No description.')}</p>
 {attachmentCount>0&&<button className="aws-detail-file" onClick={openFull} disabled={pending}><FileText size={16}/>{attachmentCount} {tr('tệp đính kèm trong Work Hub','attachments in Work Hub')}<ExternalLink size={14}/></button>}
 <section className="aws-detail-response"><h4><MessageSquare size={16}/>{tr('Phản hồi','Response')}</h4><textarea maxLength={4000} value={note} disabled={pending} onChange={e=>setNote(e.target.value)} placeholder={tr('Nhập nội dung phản hồi…','Enter a response…')}/><div className="aws-actions"><button onClick={()=>mutate('comment')} disabled={pending||!note.trim()}><Send size={14}/>{tr('Gửi bình luận','Send comment')}</button>{available.map(a=><button key={a} className={['approved','submitted'].includes(a)?'aws-primary-action':''} disabled={pending||(['submitted','changes_requested'].includes(a)&&!note.trim())} onClick={()=>mutate(a)}>{actionLabel(a)}</button>)}</div>{allowed.includes('submitted')&&<button className="aws-detail-link" disabled={pending} onClick={openFull}>{tr('Nộp hồ sơ kèm tệp qua Work Hub','Submit files in Work Hub')} <ExternalLink size={12}/></button>}{allowed.includes('approved')&&!available.includes('approved')&&<small>{tr('Mở tệp và duyệt trong Work Hub.','Review attachments and approve in Work Hub.')}</small>}</section>
 <section className="aws-detail-history"><h4><MessageSquare size={16}/>{tr('Trao đổi gần đây','Recent discussion')}</h4>{comments.length?comments.map(c=><article key={c.id}><small>{c.author_id===userId?tr('Bạn','You'):tr('Thành viên','Member')} · {date(c.created_at)} · {c.comment_type==='submission'?tr('Bài nộp','Submission'):c.comment_type==='review'?tr('Nhận xét','Review'):tr('Bình luận','Comment')}</small><p>{c.body}</p>{c.attachments?.length>0&&<button disabled={pending} onClick={openFull}>{c.attachments.length} {tr('tệp','files')} <ExternalLink size={12}/></button>}</article>):<p>{tr('Chưa có trao đổi.','No discussion yet.')}</p>}</section>
 <section className="aws-detail-history"><h4><Clock size={16}/>{tr('Lịch sử xử lý','Activity history')}</h4>{activity.length?activity.map(a=><article key={a.id}><small>{date(a.created_at)}</small><p>{a.message||a.event_type}{a.to_status?' · '+status(a.to_status):''}</p></article>):<p>{tr('Chưa có hoạt động.','No activity yet.')}</p>}</section>
 </>:<p role="status">{state==='loading'?tr('Đang tải hồ sơ…','Loading item…'):tr('Không thể tải hồ sơ.','Unable to load item.')}</p>}
 {message&&<p role="status" className="aws-message">{message}</p>}<footer><button disabled={pending} onClick={openFull}>{tr('Mở đầy đủ trong Work Hub','Open full Work Hub')} <ExternalLink size={14}/></button></footer>
 </section>;
}
