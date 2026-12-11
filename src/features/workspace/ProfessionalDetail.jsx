import React,{useEffect,useRef,useState} from 'react';
import {FileText,MessageSquare,Clock,X,ExternalLink,Send,CheckCircle2,AlertTriangle} from 'lucide-react';
import {getRuntimeClient} from '../../services/runtime/core.js';
import {liveDriveAllowed} from './core.js';
import {localDay} from './insights.js';
import {professionalActions,professionalScope,submissionAllowed,submissionDraftAllowsAction,professionalReviewState} from './professionalWorkflow.js';
import {archiveWorkHubAttachmentToResourceLibrary,workHubArchiveTitle,guessWorkHubResourceCategory} from '../../utils/workHubResourceArchive.js';
import {WORK_HUB_ATTACHMENT_ACCEPT,validateWorkHubFiles,uploadWorkHubSubmissionFiles,downloadWorkHubAttachment} from '../../utils/workHubDelivery.js';

const LABELS={assigned:['Đã giao','Assigned'],accepted:['Đã nhận','Accepted'],in_progress:['Đang làm','In progress'],submitted:['Chờ duyệt','Submitted'],changes_requested:['Cần chỉnh sửa','Changes requested'],approved:['Đã duyệt','Approved'],completed:['Hoàn thành','Completed'],draft:['Bản nháp','Draft'],cancelled:['Đã hủy','Cancelled'],archived:['Lưu trữ','Archived']};
const ACTIONS={accepted:['Nhận việc','Accept'],in_progress:['Bắt đầu thực hiện','Start work'],submitted:['Nộp hồ sơ','Submit response'],changes_requested:['Yêu cầu chỉnh sửa','Request changes'],approved:['Phê duyệt','Approve']};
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
 const [data,setData]=useState(null),[comments,setComments]=useState([]),[commentCount,setCommentCount]=useState(null),[activity,setActivity]=useState([]),[note,setNote]=useState(''),[state,setState]=useState('loading'),[pending,setPending]=useState(false),[message,setMessage]=useState(''),[rev,refresh]=useState(0),[files,setFiles]=useState([]),[uncertain,setUncertain]=useState(false),[fileBusy,setFileBusy]=useState(false);
 const lock=useRef(false),dialog=useRef(null),previous=useRef(null),fileInput=useRef(null);
 useEffect(()=>{previous.current=document.activeElement;dialog.current?.focus({preventScroll:true});dialog.current?.scrollIntoView({block:'start',behavior:'auto'});return()=>{previous.current?.focus?.();};},[]);
 useEffect(()=>{let active=true;setState('loading');setData(null);setComments([]);setCommentCount(null);setActivity([]);
 (async()=>{try{const client=await authorizedClient(userId);const fresh=await getItem(client,item.id,userId,leader);
 const [c,a]=await Promise.all([client.from('work_hub_comments').select('id,author_id,body,comment_type,attachments,created_at',{count:'exact'}).eq('item_id',item.id).order('created_at',{ascending:false}).limit(30),client.from('work_hub_activity').select('id,event_type,message,from_status,to_status,created_at').eq('item_id',item.id).order('created_at',{ascending:false}).limit(20)]);
 if(c.error||a.error)throw Error('Unable to load details');if(active){setData(fresh);setComments(c.data||[]);setCommentCount(c.count);setActivity(a.data||[]);setState('ready');}}catch{if(active)setState('error');}})();
 return()=>{active=false;};
 },[item.id,userId,leader,rev]);
 const status=s=>LABELS[s]?.[en?1:0]||s||'—';
 const actionLabel=s=>ACTIONS[s]?.[en?1:0]||s;
 async function mutate(action){
  if(lock.current||state!=='ready'||!data||uncertain||fileBusy)return;
  if(!submissionDraftAllowsAction(action,files)){setMessage(tr('Hãy nộp hồ sơ hoặc bỏ tệp đã chọn trước khi thực hiện thao tác khác.','Submit the files or remove them before another action.'));return;}
  const body=note.trim();
  if((['comment','changes_requested'].includes(action)||(action==='submitted'&&!files.length))&&!body){setMessage(tr('Vui lòng nhập nội dung phản hồi.','Please enter a response.'));return;}
  if(body.length>4000){setMessage(tr('Nội dung tối đa 4.000 ký tự.','Maximum 4,000 characters.'));return;}
  if(action!=='comment'&&!professionalActions(data,userId,leader).includes(action))return;
  if(['approved','submitted'].includes(action)&&!available.includes(action))return;
  if(action==='submitted'){const validation=validateWorkHubFiles(files);if(!validation.ok){setMessage(validation.message);return;}}
  if(['submitted','approved','changes_requested'].includes(action)&&!window.confirm(tr('Xác nhận: ','Confirm: ')+actionLabel(action)+'?'))return;
  lock.current=true;setPending(true);setMessage('');let uploadAttempted=false,writeAttempted=false;
  try{
   const client=await authorizedClient(userId),fresh=await getItem(client,item.id,userId,leader);
   if(fresh.updated_at!==data.updated_at||fresh.status!==data.status){setMessage(tr('Công việc vừa thay đổi. Vui lòng kiểm tra lại.','This item changed. Please review again.'));refresh(n=>n+1);return;}
   if(action==='comment'){
     writeAttempted=true;const {error}=await client.from('work_hub_comments').insert({item_id:item.id,author_id:userId,body,comment_type:'comment',attachments:[]});if(error)throw error;
   }else{
     if(!professionalActions(fresh,userId,leader).includes(action))throw Error('Invalid transition');
     if(action==='approved'){
       const check=await client.from('work_hub_comments').select('id,author_id,comment_type,attachments',{count:'exact'}).eq('item_id',item.id).order('created_at',{ascending:false}).limit(30);
       const latest=check.data||[];if(check.error||check.count!==commentCount||!professionalReviewState(fresh,latest,check.count).canApproveTextOnly)throw Error('Review full Work Hub');
     }
     let attachments=[];
     if(action==='submitted'&&files.length){
       uploadAttempted=true;setMessage(tr('Đang tải tệp hồ sơ…','Uploading submission files…'));
       const upload=await uploadWorkHubSubmissionFiles({files,itemId:item.id,userId});
       if(!upload.ok)throw Error('Upload not confirmed');
       attachments=upload.attachments;
       // The server validates access; re-read after upload before submitting.
       const verified=await getItem(await authorizedClient(userId),item.id,userId,leader);
       if(verified.status!==fresh.status||verified.updated_at!==fresh.updated_at||!submissionAllowed(verified,userId))throw Error('Item changed after upload');
     }
     const rpc=action==='submitted'?'bes_v1133_submit_work_response':'work_hub_transition_item';
     const args=action==='submitted'?{target_item:item.id,response_body:body||tr('Đã nộp hồ sơ đính kèm.','Submitted attached files.'),response_attachments:attachments}:{target_item:item.id,next_status:action,transition_note:body};
     writeAttempted=true;const {error}=await client.rpc(rpc,args);if(error)throw error;
   }
   setNote('');setFiles([]);if(fileInput.current)fileInput.current.value='';setMessage(tr('Đã lưu phản hồi.','Saved successfully.'));
   window.dispatchEvent(new CustomEvent('bes-work-hub-refresh-requested',{detail:{source:'workspace'}}));
   if(action==='comment')refresh(n=>n+1);else onChanged();
  }catch{if(uploadAttempted||writeAttempted){setUncertain(true);setMessage(tr('Chưa xác nhận được kết quả. Mở lại hồ sơ trong Work Hub để kiểm tra trước khi gửi lại. Tệp đã tải có thể còn trong kho.','Result not confirmed. Check the item in Work Hub before retrying. Uploaded files may remain in storage.'));}else setMessage(tr('Không thể lưu. Kiểm tra lại quyền hoặc mở kênh chuyên môn.','Unable to save. Check permissions or open Work Hub.'));}
  finally{lock.current=false;setPending(false);}
 }
 function leaveDetail(next){if(lock.current||pending||fileBusy)return;if((note.trim()||files.length)&&!window.confirm(tr('Nội dung phản hồi chưa gửi sẽ không được lưu. Bạn có muốn rời hồ sơ?','Your unsent response will not be saved. Leave this record?')))return;next();}
 const date=value=>value?new Date(value).toLocaleString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'—';
 const allowed=professionalActions(data,userId,leader);
 const review=professionalReviewState(data,comments,commentCount);
 // File reviews must use the existing full interface; avoid approving an unseen attachment.
 const available=allowed.filter(a=>!(a==='approved'&&!review.canApproveTextOnly)&&!(a==='submitted'&&!submissionAllowed(data,userId)));
 async function downloadFile(attachment){if(fileBusy||lock.current)return;setFileBusy(true);setMessage('');try{await authorizedClient(userId);const result=await downloadWorkHubAttachment(attachment,{itemId:item.id});if(!result.ok)throw Error('Download failed');}catch{setMessage(tr('Không tải được tệp. Hãy mở trong Work Hub.','Unable to download. Open in Work Hub.'));}finally{setFileBusy(false);}}
 async function shareAttachment(attachment,comment){
  if(fileBusy||lock.current||uncertain||!leader||data?.owner_id!==userId||!['approved','completed'].includes(data?.status)||comment?.comment_type!=='submission'||!data.assignee_ids?.includes(comment.author_id)||attachment.library_resource_id)return;
  if(!window.confirm(tr('Chia sẻ tệp này vào Kho học liệu của tổ? Chỉ xác nhận nếu tệp không chứa dữ liệu cá nhân hoặc thông tin mật.','Share this file with the department library? Confirm only if it contains no private or confidential information.')))return;
  lock.current=true;setFileBusy(true);setMessage('');try{await authorizedClient(userId);const now=new Date();const year=now.getMonth()>=7?now.getFullYear():now.getFullYear()-1;const result=await archiveWorkHubAttachmentToResourceLibrary({commentId:comment.id,attachment,metadata:{title:workHubArchiveTitle(attachment.name),category:guessWorkHubResourceCategory(attachment.name),description:'',schoolYear:year+'–'+(year+1),tags:'work-hub, teacher-submission'},confirmDepartmentShare:true});if(!result.ok)throw Error('Share failed');setMessage(tr('Đã chia sẻ học liệu.','Resource shared.'));refresh(n=>n+1);}catch{setMessage(tr('Chưa xác nhận được kết quả chia sẻ. Kiểm tra Kho học liệu trước khi thử lại.','Sharing result not confirmed. Check the library before retrying.'));}finally{lock.current=false;setFileBusy(false);}
 }
 const fileRows=(attachments,comment)=>(Array.isArray(attachments)?attachments:[]).map((f,i)=><div className="aws-detail-attachment" key={i}><FileText size={18}/><span>{f.name||f.fileName||tr('Tài liệu','Document')}<small>{Number(f.size)>0?Math.ceil(Number(f.size)/1024)+' KB':''}</small></span><button disabled={pending||fileBusy} onClick={()=>downloadFile(f)}>{tr('Tải xuống','Download')}</button>{f.library_resource_id?<small>{tr('Đã lưu kho học liệu','In library')}</small>:leader&&data?.owner_id===userId&&['approved','completed'].includes(data?.status)&&comment?.comment_type==='submission'&&data.assignee_ids?.includes(comment.author_id)&&(f.provider==='google-drive'||f.bucket==='google-drive')&&<button disabled={pending||fileBusy||uncertain||Number(f.size)>25*1024*1024} onClick={()=>shareAttachment(f,comment)}>{tr('Chia sẻ học liệu','Share resource')}</button>}</div>);
 return <section className="aws-prof-detail" ref={dialog} tabIndex={-1} aria-label={tr('Chi tiết công việc','Work item detail')} onKeyDown={e=>{if(e.key==='Escape'){e.stopPropagation();leaveDetail(onClose);}}}>
 <header><div><small>{tr('Hồ sơ chuyên môn','Professional record')}</small><h3>{data?.title||item.title}</h3></div><button aria-label={tr('Đóng','Close')} disabled={pending||fileBusy} onClick={()=>leaveDetail(onClose)}><X size={18}/></button></header>
 {state==='ready'?<>
 <div className="aws-detail-facts"><span><Clock size={15}/>{tr('Hạn: ','Due: ')}{data.due_at?localDay(data.due_at):'—'}</span><span><FileText size={15}/>{status(data.status)}</span></div>
 <p className="aws-detail-description">{data.description||tr('Không có mô tả.','No description.')}</p>{leader&&data.status==='submitted'&&<section className="aws-service-panel"><h4>{tr('Kiểm tra hồ sơ trước khi duyệt','Review readiness')}</h4><div className="aws-detail-facts"><span>{review.hasSubmission?<CheckCircle2 size={15}/>:<AlertTriangle size={15}/>} {tr('Bài nộp của người được giao','Assignee submission')}: {review.hasSubmission?tr('Có','Present'):tr('Chưa xác minh','Unverified')}</span><span>{review.complete?<CheckCircle2 size={15}/>:<AlertTriangle size={15}/>} {tr('Trao đổi đã tải','Loaded discussion')}: {comments.length}/{commentCount??'?'}</span><span><FileText size={15}/>{tr('Tệp đính kèm','Attachments')}: {review.attachments}</span></div><small>{review.canApproveTextOnly?tr('Hồ sơ văn bản có thể duyệt tại đây sau khi đọc nội dung.','Text-only record can be approved here after review.'):tr('Cần mở Work Hub để kiểm tra đầy đủ trước khi duyệt.','Open Work Hub for complete review before approval.')}</small></section>}
 {data.attachments?.length>0&&<section className="aws-detail-history"><h4>{tr('Tệp yêu cầu','Task attachments')}</h4>{fileRows(data.attachments)}</section>}
 <section className="aws-detail-response"><h4><MessageSquare size={16}/>{tr('Phản hồi','Response')}</h4><textarea maxLength={4000} value={note} disabled={pending||fileBusy} onChange={e=>setNote(e.target.value)} placeholder={tr('Nhập nội dung phản hồi…','Enter a response…')}/>{available.includes('submitted')&&<div className="aws-detail-upload"><label>{tr('Đính kèm hồ sơ (tối đa 10 tệp, 50 MB/tệp)','Attach files (up to 10, 50 MB each)')}<input ref={fileInput} type="file" multiple accept={WORK_HUB_ATTACHMENT_ACCEPT} disabled={pending||uncertain||fileBusy} onChange={e=>{const next=Array.from(e.target.files||[]);const v=validateWorkHubFiles(next);if(v.ok){setFiles(next);setMessage('');}else{setFiles([]);e.target.value='';setMessage(v.message);}}}/></label>{files.map((f,i)=><small key={i}>{f.name} · {Math.ceil(f.size/1024)} KB</small>)}{files.length>0&&<><button type="button" disabled={pending||fileBusy||uncertain} onClick={()=>{setFiles([]);if(fileInput.current)fileInput.current.value='';}}>{tr('Bỏ tệp đã chọn','Remove selected files')}</button><small>{tr('Tệp chỉ được gửi khi nộp hồ sơ.','Files are sent only when submitting.')}</small></>}</div>}<div className="aws-actions"><button onClick={()=>mutate('comment')} disabled={pending||uncertain||fileBusy||!note.trim()||!submissionDraftAllowsAction('comment',files)}><Send size={14}/>{tr('Gửi bình luận','Send comment')}</button>{available.map(a=><button key={a} className={['approved','submitted'].includes(a)?'aws-primary-action':''} disabled={pending||uncertain||fileBusy||!submissionDraftAllowsAction(a,files)||(a==='changes_requested'&&!note.trim())||(a==='submitted'&&!note.trim()&&!files.length)} onClick={()=>mutate(a)}>{actionLabel(a)}</button>)}</div>{allowed.includes('submitted')&&<button className="aws-detail-link" disabled={pending||fileBusy} onClick={()=>leaveDetail(openFull)}>{tr('Nộp hồ sơ kèm tệp qua Work Hub','Submit files in Work Hub')} <ExternalLink size={12}/></button>}{allowed.includes('approved')&&!available.includes('approved')&&<small>{tr('Tải tệp để kiểm tra, sau đó mở Work Hub để duyệt chính thức.','Download attachments to review, then approve in Work Hub.')}</small>}</section>
 <section className="aws-detail-history"><h4><MessageSquare size={16}/>{tr('Trao đổi gần đây','Recent discussion')}</h4>{comments.length?comments.map(c=><article key={c.id}><small>{c.author_id===userId?tr('Bạn','You'):tr('Thành viên','Member')} · {date(c.created_at)} · {c.comment_type==='submission'?tr('Bài nộp','Submission'):c.comment_type==='review'?tr('Nhận xét','Review'):tr('Bình luận','Comment')}</small><p>{c.body}</p>{fileRows(c.attachments,c)}</article>):<p>{tr('Chưa có trao đổi.','No discussion yet.')}</p>}</section>
 <section className="aws-detail-history"><h4><Clock size={16}/>{tr('Lịch sử xử lý','Activity history')}</h4>{activity.length?activity.map(a=><article key={a.id}><small>{date(a.created_at)}</small><p>{a.message||a.event_type}{a.to_status?' · '+status(a.to_status):''}</p></article>):<p>{tr('Chưa có hoạt động.','No activity yet.')}</p>}</section>
 </>:<p role="status">{state==='loading'?tr('Đang tải hồ sơ…','Loading item…'):tr('Không thể tải hồ sơ.','Unable to load item.')}</p>}
 {message&&<p role="status" className="aws-message">{message}</p>}<footer><button disabled={pending||fileBusy} onClick={()=>leaveDetail(openFull)}>{tr('Mở đầy đủ trong Work Hub','Open full Work Hub')} <ExternalLink size={14}/></button></footer>
 </section>;
}
