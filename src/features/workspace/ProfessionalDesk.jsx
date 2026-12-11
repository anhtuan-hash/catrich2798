import React,{useEffect,useMemo,useState} from 'react';
import {FileCheck,ClipboardList,CalendarDays,ChevronRight,RefreshCw,Search,CheckCircle2,Clock,AlertTriangle,UsersRound} from 'lucide-react';
import {getRuntimeClient} from '../../services/runtime/core.js';
import {isDepartmentLeaderRole} from '../../utils/roles.js';
import {rememberWorkHubItem} from '../../utils/workHubDelivery.js';
import {liveDriveAllowed} from './core.js';
import {localDay} from './insights.js';
import ProfessionalDetail from './ProfessionalDetail.jsx';
import ProfessionalAssignment from './ProfessionalAssignment.jsx';
import ProfessionalProgress from './ProfessionalProgress.jsx';
import {professionalProgressRows,professionalCsv,professionalOverdue,professionalManagedReport,professionalReportText,normalizeProfessionalText} from './professionalWorkflow.js';

const CLOSED=new Set(['completed','approved','archived','cancelled']);
const STATUS={draft:['Bản nháp','Draft'],assigned:['Đã giao','Assigned'],accepted:['Đã nhận','Accepted'],in_progress:['Đang làm','In progress'],submitted:['Chờ duyệt','Submitted'],changes_requested:['Cần chỉnh sửa','Changes requested'],approved:['Đã duyệt','Approved'],completed:['Hoàn thành','Completed'],archived:['Lưu trữ','Archived'],cancelled:['Đã hủy','Cancelled']};
export const professionalSummary=(rows,today)=>({total:rows.length,open:rows.filter(x=>!CLOSED.has(x.status)&&x.status!=='draft').length,review:rows.filter(x=>x.status==='submitted').length,done:rows.filter(x=>['approved','completed'].includes(x.status)).length,overdue:rows.filter(x=>professionalOverdue(x,today,localDay)).length});
const FIELDS='id,title,status,priority,due_at,item_type,owner_id,created_by,assignee_ids,updated_at';
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
export default function ProfessionalDesk({currentUser,language='vi'}){
 const en=language==='en',tr=(vi,enText)=>en?enText:vi;
 const id=String(currentUser?.id||''),leader=isDepartmentLeaderRole(currentUser?.role);
 const [mode,setMode]=useState('assigned'),[rows,setRows]=useState([]),[state,setState]=useState('loading'),[query,setQuery]=useState(''),[filter,setFilter]=useState('all'),[revision,refresh]=useState(0),[selected,setSelected]=useState(null),[creating,setCreating]=useState(false),[type,setType]=useState('all'),[person,setPerson]=useState(''),[names,setNames]=useState({}),[pageSize,setPageSize]=useState(40),[hasMore,setHasMore]=useState(false),[view,setView]=useState('work');
 const effectiveMode=leader&&mode==='issued'?'issued':'assigned';
 useEffect(()=>{
  let live=true;setRows([]);setNames({});setHasMore(false);setSelected(null);setCreating(false);setState('loading');
  if(!liveDriveAllowed()){setState('preview');return;}
  const client=getRuntimeClient();
  if(!client||!UUID.test(id)){setState('unavailable');return;}
  (async()=>{
    try{
      const auth=await client.auth.getUser();
      if(!live)return;
      if(auth.error||auth.data?.user?.id!==id){setState('unavailable');return;}
      let request=client.from('work_hub_items').select(FIELDS);
      // Existing RLS remains authoritative. Never fetch all staff or trust a Drive identity.
      request=effectiveMode==='issued'?request.eq('owner_id',id):request.contains('assignee_ids',[id]);
      const result=await request.order('updated_at',{ascending:false}).order('id',{ascending:true}).limit(pageSize+1);
      if(!live)return;
      if(result.error)throw result.error;
      const safe=(result.data||[]).filter(x=>effectiveMode==='issued'?x.owner_id===id:Array.isArray(x.assignee_ids)&&x.assignee_ids.includes(id));
      const bounded=safe.slice(0,pageSize);setRows(bounded);setHasMore(safe.length>pageSize);setState('ready');
      if(effectiveMode==='issued'){
        // Resolve names only for assignees in the already-authorized work items.
        const ids=[...new Set(bounded.flatMap(x=>Array.isArray(x.assignee_ids)?x.assignee_ids:[]))].filter(v=>UUID.test(v));
        const map={};for(let offset=0;offset<ids.length;offset+=40){
          if(!live)return;
          const people=await client.from('profiles').select('id,full_name').in('id',ids.slice(offset,offset+40));
          if(!people.error)for(const p of people.data||[])if(ids.includes(p.id)&&p.full_name)map[p.id]=String(p.full_name);
        }if(live)setNames(map);
      }
    }catch{if(live)setState('error');}
  })();
  return()=>{live=false;};
 },[id,effectiveMode,revision,pageSize]);
 const today=localDay(Date.now()),summary=professionalSummary(rows,today);
 const progress=useMemo(()=>professionalProgressRows(rows,id,today,localDay),[rows,id,today]);
 const report=useMemo(()=>professionalManagedReport(rows,id,today,localDay,hasMore),[rows,id,today,hasMore]);
 const effectiveView=view==='report'&&effectiveMode!=='issued'?'work':view;
 const downloadReport=()=>{const url=URL.createObjectURL(new Blob([professionalReportText(report,today,en)],{type:'text/plain;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='workspace-managed-report-'+today+'.txt';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const activePerson=effectiveMode==='issued'&&progress.some(p=>p.id===person)?person:'';
 const personName=pid=>names[pid]||(pid===id?tr('Tôi','Me'):tr('Giáo viên ','Teacher ')+pid.slice(0,8));
 const exportProgress=(subset=progress)=>{const data=Array.isArray(subset)?subset:progress;const text=professionalCsv(data.map(p=>({name:personName(p.id),...p})),en);const url=URL.createObjectURL(new Blob([text],{type:'text/csv;charset=utf-8'}));const link=document.createElement('a');link.href=url;link.download='workspace-progress-'+today+'.csv';link.click();setTimeout(()=>URL.revokeObjectURL(url),1000);};
 const visible=useMemo(()=>rows.filter(x=>(effectiveView!=='approved'||['approved','completed'].includes(x.status))&&(!activePerson||x.assignee_ids?.includes(activePerson))&&(type==='all'||x.item_type===type)&&(filter==='all'||(filter==='open'?!CLOSED.has(x.status)&&x.status!=='draft':filter==='done'?['approved','completed'].includes(x.status):filter==='overdue'?professionalOverdue(x,today,localDay):x.status===filter))&&normalizeProfessionalText(query).split(/\s+/).filter(Boolean).every(term=>normalizeProfessionalText(x.title).includes(term))),[rows,filter,query,today,type,activePerson,effectiveView]);
 const open=item=>{if(item)rememberWorkHubItem(item.id);window.location.hash='#/work-hub';};
 const metrics=[[ClipboardList,tr('Công việc','Items'),summary.total,'all'],[Clock,tr('Đang xử lý','Open'),summary.open,'open'],[FileCheck,tr('Chờ duyệt','To review'),summary.review,'submitted'],[CheckCircle2,tr('Đã hoàn thành','Done'),summary.done,'done'],[AlertTriangle,tr('Quá hạn','Overdue'),summary.overdue,'overdue']];
 return <div className="aws-professional">
  <div className="aws-prof-top"><div className="aws-prof-switch" role="group" aria-label={tr('Phạm vi công việc','Work scope')}><button aria-pressed={effectiveMode==='assigned'} onClick={()=>{setMode('assigned');setView('work');setFilter('all');setPerson('');setPageSize(40);}}>{tr('Việc được giao','Assigned to me')}</button>{leader&&<button aria-pressed={effectiveMode==='issued'} onClick={()=>{setMode('issued');setView('work');setFilter('all');setPerson('');setPageSize(40);}}>{tr('Việc tôi quản lý','Managed by me')}</button>}</div><div className="aws-actions">{leader&&state==='ready'&&effectiveMode==='issued'&&<button className="aws-primary-action" onClick={()=>{setCreating(v=>!v);setSelected(null);}} aria-expanded={creating}>{tr('Giao việc theo nhóm','Assign to a group')}</button>}<button onClick={()=>refresh(n=>n+1)} disabled={state==='loading'||state==='preview'}><RefreshCw size={14}/>{tr('Làm mới','Refresh')}</button><button className="aws-primary-action" onClick={()=>open()}>{tr('Mở kênh chuyên môn','Open Work Hub')} <ChevronRight size={15}/></button></div></div>
  <div className="aws-prof-links"><a href="#/dashboard"><CalendarDays size={20}/><span>{tr('Lịch làm việc','Calendar')}</span><ChevronRight size={15}/></a><a href="#/tool/brian-team"><FileCheck size={20}/><span>{tr('Báo cáo chuyên môn','Professional reports')}</span><ChevronRight size={15}/></a><button onClick={()=>open()}><UsersRound size={20}/><span>{tr('Giao việc và phê duyệt','Assign and review')}</span><ChevronRight size={15}/></button></div>
  {creating&&state==='ready'&&leader&&effectiveMode==='issued'&&<ProfessionalAssignment userId={id} language={language} onClose={()=>setCreating(false)} onCreated={()=>{setFilter('all');setType('all');setQuery('');refresh(n=>n+1);}}/>}
  {state==='ready'?<>
   <div className="aws-prof-views" role="group" aria-label={tr('Chế độ xem','View')}>{[['work','Công việc','Work'],['approved','Hồ sơ đã hoàn thành','Completed records'],...(effectiveMode==='issued'?[['report','Báo cáo quản lý','Management report']]:[])].map(([k,vi,e])=><button key={k} aria-pressed={effectiveView===k} onClick={()=>{setView(k);setFilter('all');setType('all');setPerson('');setQuery('');setSelected(null);setCreating(false);}}>{tr(vi,e)}</button>)}</div>
   {effectiveView==='report'?<section className="aws-service-panel"><h3>{tr('Bản nháp báo cáo công việc quản lý','Managed work report draft')}</h3><div className="aws-service-report">{[[tr('Giáo viên','Teachers'),report.teachers],[tr('Hoàn thành','Done'),report.done],[tr('Chờ duyệt','Review'),report.review],[tr('Quá hạn chưa nộp','Overdue'),report.overdue]].map(([label,n])=><div key={label}><small>{label}</small><strong>{n}</strong></div>)}</div><pre>{professionalReportText(report,today,en)}</pre><div className="aws-actions"><button className="aws-primary-action" onClick={downloadReport}>{tr('Tải báo cáo TXT','Download TXT')}</button><button onClick={()=>exportProgress()} disabled={!progress.length}>{tr('Xuất tiến độ CSV','Export CSV')}</button>{hasMore&&pageSize<200&&<button onClick={()=>setPageSize(n=>Math.min(200,n+40))}>{tr('Tải thêm dữ liệu','Load more')}</button>}</div></section>:<>
   <div className="aws-prof-metrics">{metrics.map(([Icon,label,n,key])=><button disabled={effectiveView==='approved'} aria-pressed={filter===key} key={key} onClick={()=>setFilter(key)}><Icon size={20}/><span>{label}<strong>{n}</strong></span></button>)}</div>
   <div className="aws-prof-chart"><h3>{tr('Trạng thái công việc','Work status')}</h3><div className="aws-prof-bar" role="img" aria-label={tr('Hoàn thành','Done')+': '+summary.done+' / '+summary.total}>{[['#497867',summary.done,tr('Hoàn thành','Done')],['#b58b51',summary.review,tr('Chờ duyệt','Review')],['#a2242d',Math.max(0,summary.total-summary.done-summary.review),tr('Khác','Other')]].map(([color,n,label])=><span key={label} title={label+': '+n} style={{background:color,width:(summary.total?n*100/summary.total:0)+'%'}}/>)}</div><small>{tr('Thống kê trên '+rows.length+' công việc đã tải trong phạm vi đã chọn.','Statistics cover '+rows.length+' loaded items in the selected scope.')}{hasMore?' · '+tr('Còn dữ liệu chưa tải','More items available'):''}</small></div>
   {effectiveView==='work'&&effectiveMode==='issued'&&<ProfessionalProgress rows={progress} nameFor={personName} selected={activePerson} onSelect={v=>{setPerson(v);setFilter('all');setType('all');setQuery('');setSelected(null);}} onExport={exportProgress} language={language}/>}
   {effectiveView==='approved'&&<p className="aws-prof-archive-note">{tr('Danh mục hồ sơ hoàn thành từ Work Hub. Không sao chép tệp hoặc công khai học liệu.','Completed records from Work Hub. No file copies or resource publication.')}</p>}
   <section className="aws-prof-table"><header><h3>{activePerson?tr('Hồ sơ của ','Records of ')+personName(activePerson):(effectiveView==='approved'?tr('Danh mục hồ sơ hoàn thành','Completed records'):tr('Danh sách công việc','Work items'))}</h3><div className="aws-prof-filters"><select aria-label={tr('Loại hồ sơ','Item type')} value={type} onChange={e=>setType(e.target.value)}>{[['all','Tất cả loại','All types'],['task','Nhiệm vụ','Tasks'],['approval','Hồ sơ cần duyệt','Approvals'],['document','Tài liệu','Documents'],['meeting','Cuộc họp','Meetings'],['reminder','Nhắc việc','Reminders'],['announcement','Thông báo','Announcements']].map(([v,vi,e])=><option key={v} value={v}>{tr(vi,e)}</option>)}</select><label><Search size={15}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Tìm công việc','Find items')}/></label></div></header>{visible.length?visible.map(x=><button key={x.id} onClick={()=>{setSelected(x);setCreating(false);}} className="aws-prof-row"><FileCheck size={18}/><span>{x.title}<small>{x.due_at?tr('Hạn: ','Due: ')+localDay(x.due_at):tr('Không có hạn','No deadline')}{effectiveMode==='issued'&&x.assignee_ids?.length?' · '+x.assignee_ids.map(personName).join(', '):''}</small></span><span className={'aws-prof-status '+(x.status==='submitted'?'review':CLOSED.has(x.status)?'closed':'')}>{STATUS[x.status]?.[en?1:0]||x.status}</span><ChevronRight size={16}/></button>):<p className="aws-empty">{tr('Không có công việc phù hợp.','No matching items.')}</p>}{hasMore&&<div className="aws-progress-more">{pageSize<200?<button onClick={()=>setPageSize(n=>Math.min(200,n+40))}>{tr('Tải thêm 40 công việc','Load 40 more')}</button>:<small>{tr('Đã đạt giới hạn 200 công việc; mở Work Hub để xem thêm.','200-item limit reached; open Work Hub for more.')}</small>}</div>}</section></>}
  </>:<p className="aws-prof-notice" role="status">{state==='loading'?tr('Đang tải công việc…','Loading work…'):state==='preview'?tr('Bản xem trước không kết nối dữ liệu chuyên môn thật.','Preview does not connect to live professional data.'):tr('Không thể tải dữ liệu. Hãy đăng nhập đúng tài khoản hoặc mở lại kênh chuyên môn.','Unable to load data. Sign in with the correct account or open Work Hub.')}</p>}
 {selected&&state==='ready'&&<ProfessionalDetail key={selected.id} item={selected} userId={id} leader={leader&&effectiveMode==='issued'} language={language} onClose={()=>setSelected(null)} onChanged={()=>refresh(n=>n+1)} openFull={()=>open(selected)}/>}
 </div>;
}
