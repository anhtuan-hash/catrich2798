import React,{useCallback,useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,FolderOpen,FileText,Bell,RefreshCw,Search,ExternalLink,Check,Download,ChevronRight} from 'lucide-react';
import {getRuntimeClient} from '../../services/runtime/core.js';
import {liveDriveAllowed} from './core.js';
import {localDay} from './insights.js';
import {rememberWorkHubItem} from '../../utils/workHubDelivery.js';
import {isDepartmentLeaderRole} from '../../utils/roles.js';
import {serviceReport,reportText,mergeDeadlineRows,sharedLibraryRows,sharedLibraryOptions,sharedResourceItem} from './educatorServiceModel.js';
import {findResourceCategory} from '../resource-library/resourceCategories.js';
const ResourceFileViewer=React.lazy(()=>import('../resource-library/ResourceFileViewer.jsx'));

const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const TYPES={'Kho học liệu chung':'library','Lịch chuyên môn':'calendar','Thông báo':'notifications','Báo cáo chuyên môn':'report'};
async function clientFor(id){
 if(!liveDriveAllowed()||!UUID.test(id))throw Error('Unavailable');
 const client=getRuntimeClient();if(!client)throw Error('Unavailable');
 const auth=await client.auth.getUser();if(auth.error||auth.data?.user?.id!==id)throw Error('Session changed');
 return client;
}
const go=(route,id)=>{if(id&&route==='work-hub')rememberWorkHubItem(id);window.location.hash='#/'+route;};
export default function EducatorServices({section,currentUser,language='vi',tasks,docs,projects,events,clock,navigate}){
 const en=language==='en',tr=(vi,e)=>en?e:vi;
 const kind=TYPES[section],id=String(currentUser?.id||''),leader=isDepartmentLeaderRole(currentUser?.role);
 const [state,setState]=useState('loading'),[rows,setRows]=useState([]),[revision,refresh]=useState(0),[query,setQuery]=useState(''),[days,setDays]=useState(7),[pending,setPending]=useState(''),[message,setMessage]=useState(''),[limited,setLimited]=useState(false);
 const lock=useRef(false);
 const [category,setCategory]=useState(''),[grade,setGrade]=useState(''),[year,setYear]=useState(''),[sort,setSort]=useState('recent'),[libraryLimit,setLibraryLimit]=useState(50),[selectedId,setSelectedId]=useState(''),[preview,setPreview]=useState(false);
 const today=localDay(clock),end=localDay(clock+(days-1)*86400000);
 useEffect(()=>{
  let active=true;setRows([]);setLimited(false);setMessage('');
  if(kind==='report'){setState('ready');return;}
  if(!liveDriveAllowed()){setState('preview');return;}
  setState('loading');
  (async()=>{try{
   const client=await clientFor(id);let result;
   if(kind==='library'){
    result=await client.from('resource_items').select('id,title,description,category,grade,school_year,unit_name,tags,status,visibility,updated_at,uploader_name,file_name,mime_type,file_size,drive_file_id,allow_download').is('deleted_at',null).eq('status','approved').eq('visibility','department').order('updated_at',{ascending:false}).order('id',{ascending:true}).limit(libraryLimit+1);
   }else if(kind==='notifications'){
    result=await client.from('work_hub_notifications').select('id,user_id,item_id,title,body,read_at,created_at').eq('user_id',id).order('created_at',{ascending:false}).limit(31);
   }else{
    let request=client.from('work_hub_items').select('id,title,item_type,status,due_at,owner_id,assignee_ids').contains('assignee_ids',[id]).not('status','in','(submitted,completed,approved,archived,cancelled,draft)').gte('due_at',today+'T00:00:00+07:00').lt('due_at',new Date(Date.parse(end+'T00:00:00+07:00')+86400000).toISOString());
    result=await request.order('due_at',{ascending:true}).limit(101);
   }
   if(!active)return;if(result.error)throw result.error;
   const data=(result.data||[]).filter(r=>kind==='notifications'?r.user_id===id:kind==='calendar'?r.assignee_ids?.includes(id):r.status==='approved'&&r.visibility==='department');
   const max=kind==='library'?libraryLimit:kind==='notifications'?30:100;
   setLimited(data.length>max);setRows(data.slice(0,max));setState('ready');
  }catch{if(active)setState('error');}})();
  return()=>{active=false;};
 },[kind,id,revision,today,end,libraryLimit]);
 const report=useMemo(()=>serviceReport({tasks,docs,projects,events,today,days,dayOf:localDay}),[tasks,docs,projects,events,today,days]);
 const calendar=useMemo(()=>mergeDeadlineRows(tasks,rows,today,end,localDay),[tasks,rows,today,end]);
 const filtered=useMemo(()=>sharedLibraryRows(rows,{query,category,grade,year,sort}),[rows,query,category,grade,year,sort]);
 const selected=filtered.find(r=>r.id===selectedId),selectedItem=useMemo(()=>sharedResourceItem(selected),[selected]);
 const categoryName=value=>{const c=findResourceCategory(value);return en?c.name_en:c.name_vi;};
 const authorizedRequest=useCallback(async(item,endpoint,mode)=>{const client=await clientFor(id);const session=await client.auth.getSession();const current=session.data?.session;if(session.error||!current?.access_token||current.user?.id!==id)throw Error('Session changed');const params=new URLSearchParams({resourceId:item.cloudId,fileId:item.driveFileId});if(mode)params.set('mode',mode);const res=await fetch('/api/'+endpoint+'?'+params,{headers:{Authorization:'Bearer '+current.access_token}});if(!res.ok)throw Error(en?'Resource is not available or access is denied.':'Không thể mở học liệu hoặc tài khoản chưa được cấp quyền.');return res;},[id,en]);
 const fetchBlob=useCallback(async(item,mode='inline')=>(await authorizedRequest(item,'google-drive-file',mode)).blob(),[authorizedRequest]);
 const getStreamUrl=useCallback(async item=>{const res=await authorizedRequest(item,'google-drive-preview-session');const data=await res.json();if(!data.url)throw Error('Preview unavailable');return data.url;},[authorizedRequest]);
 async function downloadResource(item){if(lock.current||!item?.allowDownload||!item.driveFileId)return;lock.current=true;setPending(item.id);setMessage('');try{const blob=await fetchBlob(item,'download');const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download=item.fileName||item.title||'resource';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}catch(e){setMessage(e.message);}finally{lock.current=false;setPending('');}}

 const date=v=>v?new Date(v).toLocaleString(en?'en-GB':'vi-VN',{timeZone:'Asia/Ho_Chi_Minh',dateStyle:'short',timeStyle:'short'}):'—';
 async function read(row){
  if(lock.current||row.read_at)return;lock.current=true;setPending(row.id);setMessage('');
  try{const client=await clientFor(id);const at=new Date().toISOString();const result=await client.from('work_hub_notifications').update({read_at:at}).eq('id',row.id).eq('user_id',id).is('read_at',null).select('id,read_at').maybeSingle();
   if(result.error||!result.data)throw Error('Not confirmed');setRows(old=>old.map(r=>r.id===row.id?{...r,read_at:at}:r));window.dispatchEvent(new CustomEvent('bes-work-hub-refresh-requested',{detail:{source:'workspace'}}));
  }catch{setMessage(tr('Không thể xác nhận đã đọc. Hãy làm mới.','Unable to confirm read status. Refresh.'));}finally{lock.current=false;setPending('');}
 }
 function download(){const blob=new Blob([reportText(report,en)],{type:'text/plain;charset=utf-8'});const url=URL.createObjectURL(blob);const a=document.createElement('a');a.href=url;a.download='workspace-report-'+today+'.txt';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
 const notice=state==='preview'?tr('Bản xem trước không kết nối dữ liệu chuyên môn thật.','Preview does not connect to live professional data.'):state==='error'?tr('Không tải được dữ liệu trực tuyến.','Unable to load online data.'):state==='loading'?tr('Đang tải…','Loading…'):'';
 return <div className="aws-educator-services">
 <div className="aws-service-tools">{kind==='library'&&<label><Search size={16}/><input aria-label={tr('Tìm học liệu','Search resources')} placeholder={tr('Tìm học liệu','Search resources')} value={query} onChange={e=>setQuery(e.target.value)}/></label>}{['calendar','report'].includes(kind)&&<div role="group" aria-label={tr('Khoảng thời gian','Period')}>{[7,14,30].map(n=><button key={n} aria-pressed={days===n} onClick={()=>setDays(n)}>{n} {tr('ngày','days')}</button>)}</div>}<div className="aws-actions">{kind!=='report'&&<button disabled={state==='loading'||state==='preview'||!!pending} onClick={()=>refresh(n=>n+1)}><RefreshCw size={15}/>{tr('Làm mới','Refresh')}</button>}{kind==='library'&&<button onClick={()=>go('resource-library')}>{tr('Mở kho học liệu','Open library')}<ExternalLink size={14}/></button>}{kind==='calendar'&&<button onClick={()=>go('dashboard')}>{tr('Mở lịch đầy đủ','Open full calendar')}<ExternalLink size={14}/></button>}{kind==='report'&&<button className="aws-primary-action" onClick={download}><Download size={15}/>{tr('Tải bản nháp','Download draft')}</button>}</div></div>
 {notice&&<p className="aws-prof-notice" role="status">{notice}</p>}
 {limited&&<small>{tr('Đang hiển thị một phần dữ liệu gần nhất. Mở ứng dụng gốc để xem đầy đủ.','Showing a limited set of recent records. Open the original application for the full view.')}</small>}
 {kind==='library'&&state==='ready'&&<section className="aws-service-panel">
 <h3>{tr('Học liệu đã duyệt dùng chung','Approved shared resources')}</h3>
 <div className="aws-actions">
 {[[tr('Danh mục','Category'),'category',category,setCategory],[tr('Khối lớp','Grade'),'grade',grade,setGrade],[tr('Năm học','School year'),'school_year',year,setYear]].map(([label,key,value,set])=><select key={key} aria-label={label} value={value} onChange={e=>{set(e.target.value);setSelectedId('');setPreview(false);}}><option value="">{label} · {tr('Tất cả','All')}</option>{sharedLibraryOptions(rows,key).map(v=><option key={v} value={v}>{key==='category'?categoryName(v):v}</option>)}</select>)}
 <select aria-label={tr('Sắp xếp','Sort')} value={sort} onChange={e=>setSort(e.target.value)}><option value="recent">{tr('Mới nhất','Newest')}</option><option value="title">{tr('Tên A–Z','Name A–Z')}</option></select>
 <button onClick={()=>{setCategory('');setGrade('');setYear('');setQuery('');setSort('recent');setSelectedId('');setPreview(false);}}>{tr('Xóa bộ lọc','Clear filters')}</button>
 </div>
 <small>{filtered.length} / {rows.length} {tr('học liệu đã tải','loaded resources')}{limited?' · '+tr('Tìm kiếm và bộ lọc áp dụng trên dữ liệu đã tải.','Search and filters apply to loaded resources.'):''}</small>
 {selected&&selectedItem&&<section className="aws-compose"><header><strong>{selected.title}</strong><button aria-label={tr('Đóng chi tiết','Close details')} onClick={()=>{setSelectedId('');setPreview(false);}}>×</button></header><p>{selected.description||tr('Chưa có mô tả.','No description.')}</p><small>{[categoryName(selected.category),selected.grade,selected.school_year,selected.unit_name,selected.uploader_name].filter(Boolean).join(' · ')}</small><small>{selected.file_name||'—'} · {date(selected.updated_at)}</small><div className="aws-actions"><button disabled={!selectedItem.driveFileId||!!pending} onClick={()=>setPreview(v=>!v)}>{preview?tr('Đóng xem trước','Close preview'):tr('Xem tài liệu','Preview resource')}</button><button disabled={!selectedItem.driveFileId||!selectedItem.allowDownload||!!pending} onClick={()=>downloadResource(selectedItem)}><Download size={14}/>{tr('Tải tệp','Download file')}</button>{!selectedItem.allowDownload&&<small>{tr('Không cho phép tải xuống','Download disabled')}</small>}<button onClick={()=>{window.location.hash='#/resource-library?category='+encodeURIComponent(selected.category||'other');}}>{tr('Mở danh mục gốc','Open source category')}</button></div>{preview&&selectedItem.driveFileId&&<React.Suspense fallback={<p>{tr('Đang tải…','Loading…')}</p>}><ResourceFileViewer key={selected.id} item={selectedItem} fetchBlob={fetchBlob} getStreamUrl={getStreamUrl}/></React.Suspense>}</section>}
 {filtered.length?filtered.map(r=><button className="aws-service-row" key={r.id} aria-pressed={selectedId===r.id} onClick={()=>{setSelectedId(r.id);setPreview(false);}}><FolderOpen size={20}/><span>{r.title}<small>{[categoryName(r.category),r.grade,r.school_year].filter(Boolean).join(' · ')}</small></span><ChevronRight size={15}/></button>):<p className="aws-empty">{tr('Không có học liệu phù hợp trong dữ liệu đã tải.','No matching resources in loaded data.')}</p>}
 {limited&&libraryLimit<250&&<button disabled={!!pending} onClick={()=>setLibraryLimit(n=>Math.min(250,n+50))}>{tr('Tải thêm 50 học liệu','Load 50 more resources')}</button>}
 </section>}
 {kind==='calendar'&&<section className="aws-service-panel"><h3>{tr('Hạn công việc sắp tới','Upcoming deadlines')}</h3><small>{tr('Việc cá nhân và việc được giao; không thay thế thời khóa biểu hoặc lịch toàn trường.','Personal and assigned deadlines; not the full teaching or school calendar.')}</small>{calendar.length?calendar.map(r=><button className="aws-service-row" key={r.key} onClick={()=>r.source==='personal'?navigate('Nhiệm vụ'):go('work-hub',r.id)}><CalendarDays size={20}/><span>{r.title}<small>{r.source==='personal'?tr('Cá nhân','Personal'):tr('Được giao','Assigned')}</small></span><b>{r.day.slice(8)}/{r.day.slice(5,7)}</b><ChevronRight size={15}/></button>):<p className="aws-empty">{tr('Không có hạn công việc trong khoảng đã chọn.','No deadlines in this period.')}</p>}</section>}
 {kind==='notifications'&&state==='ready'&&<section className="aws-service-panel"><h3>{tr('Thông báo chuyên môn','Professional notifications')} · {rows.filter(r=>!r.read_at).length} {tr('chưa đọc','unread')}</h3>{rows.length?rows.map(r=><article key={r.id} className={'aws-service-notification '+(!r.read_at?'unread':'')}><Bell size={19}/><div><strong>{r.title}</strong><p>{r.body}</p><small>{date(r.created_at)}</small><div className="aws-actions">{r.item_id&&<button onClick={()=>go('work-hub',r.item_id)}>{tr('Mở công việc','Open item')}</button>}{!r.read_at&&<button disabled={!!pending} onClick={()=>read(r)}><Check size={14}/>{tr('Đánh dấu đã đọc','Mark read')}</button>}</div></div></article>):<p className="aws-empty">{tr('Chưa có thông báo.','No notifications.')}</p>}</section>}
 {kind==='report'&&<section className="aws-service-panel"><h3>{tr('Bản nháp báo cáo hoạt động cá nhân','Personal activity report draft')}</h3><small>{tr('Số liệu trên thiết bị hiện tại; chưa phải báo cáo chính thức của tổ.','On-device data only; not an official department report.')}</small><div className="aws-service-report">{[[tr('Hoạt động trong kỳ','Period activities'),report.activity],[tr('Nhiệm vụ hiện có','Current tasks'),report.total],[tr('Đã hoàn thành','Completed'),report.done],[tr('Tài liệu hiện có','Current documents'),report.documents]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div><pre>{reportText(report,en)}</pre><button onClick={()=>go('tool/brian-team')}>{tr('Mở hệ thống báo cáo chính thức','Open official reports')}<ExternalLink size={14}/></button></section>}
 {message&&<p role="alert" className="aws-message">{message}</p>}
 </div>;
}
