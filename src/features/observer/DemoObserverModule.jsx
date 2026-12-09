import React,{useEffect,useState} from 'react';
import {supabase} from '../../utils/supabase.js';
import {eligibleObserver} from './useDemoObserver.js';
import '../gradebook/design-system/tokens.css';
import '../gradebook/design-system/workspace.css';

const groups={
 assessment:[['lesson-check','Hoạt động','Activities',['title','grade','unit_title','lesson_title','activity_type','focus_area','class_label','updated_at']],['question-bank','Ngân hàng câu hỏi','Question bank',['stem','options','correct_answer','explanation','skill','cefr','topic','difficulty','status']],['tests','Đề kiểm tra','Tests',['title','grade','school_year','status','visibility','updated_at']]],
 department:[['ttcm','Phân công','Assignments',['department_name','subject','homeroom_class','teaching_classes','weekly_periods','source_updated_at']],['work-hub','Công việc','Work items',['title','description','item_type','status','priority','start_at','due_at','completed_at']],['reports','Báo cáo tháng','Monthly reports',['report_month','school_year','status','reviewer_comment','submitted_at','reviewed_at']],['learning-reports','Báo cáo học tập','Learning reports',['report_kind','period','due_at','status','reviewer_comment']]],
 library:[['resources','Kho học liệu','Resources',['title','description','category','grade','school_year','unit_name','cefr','skills','status','file_name']]]
};
const labels={title:['Tên','Title'],grade:['Khối','Grade'],unit_title:['Bài','Unit'],lesson_title:['Tiết','Lesson'],activity_type:['Loại','Type'],focus_area:['Kỹ năng','Focus'],class_label:['Lớp','Class'],updated_at:['Cập nhật','Updated'],stem:['Câu hỏi','Question'],options:['Phương án','Options'],correct_answer:['Đáp án','Answer'],explanation:['Giải thích','Explanation'],skill:['Kỹ năng','Skill'],cefr:['Trình độ','CEFR'],topic:['Chủ đề','Topic'],difficulty:['Độ khó','Difficulty'],status:['Trạng thái','Status'],school_year:['Năm học','School year'],visibility:['Phạm vi','Visibility'],department_name:['Tổ chuyên môn','Department'],subject:['Môn học','Subject'],homeroom_class:['Chủ nhiệm','Homeroom'],teaching_classes:['Lớp giảng dạy','Teaching classes'],weekly_periods:['Tiết/tuần','Periods per week'],source_updated_at:['Đồng bộ','Synced'],description:['Mô tả','Description'],item_type:['Loại','Type'],priority:['Ưu tiên','Priority'],start_at:['Bắt đầu','Start'],due_at:['Hạn','Due'],completed_at:['Hoàn thành','Completed'],report_month:['Tháng','Month'],reviewer_comment:['Nhận xét','Comment'],submitted_at:['Nộp','Submitted'],reviewed_at:['Duyệt','Reviewed'],report_kind:['Loại báo cáo','Report type'],period:['Kỳ','Period'],category:['Danh mục','Category'],unit_name:['Bài','Unit'],skills:['Kỹ năng','Skills'],file_name:['Tên tệp','File name']};
function display(v){if(v==null||v==='')return '—';if(Array.isArray(v))return v.map(display).join(' · ');if(typeof v==='object')return Object.entries(v).map(([k,x])=>k+': '+display(x)).join(' · ');return String(v);}
export default function DemoObserverModule({actor,language='vi',group='department',initialModule}){
 const entries=groups[group]||groups.department;
 const vi=language!=='en',tr=(v,e)=>vi?v:e;
 const [module,setModule]=useState(entries.some(x=>x[0]===initialModule)?initialModule:entries[0][0]);
 const [offset,setOffset]=useState(0),[data,setData]=useState(null),[failed,setFailed]=useState(false),[query,setQuery]=useState(''),[revision,setRevision]=useState(0);
 const eligible=eligibleObserver(actor);
 const entry=entries.find(x=>x[0]===module)||entries[0];
 useEffect(()=>{
   let alive=true;setData(null);setFailed(false);
   if(!eligible)return;
   supabase.rpc('av_admin_observer_read',{p_module:entry[0],p_workspace_id:null,p_class_name:null,p_school_year:null,p_offset:offset}).then(({data,error})=>{
     if(!alive)return;
     if(error||!Array.isArray(data?.rows)){setFailed(true);return;}
     setData({key:entry[0],offset,rows:data.rows,total:data.total});
   }).catch(()=>{if(alive)setFailed(true)});
   return()=>{alive=false};
 },[eligible,actor?.id,entry[0],offset,revision]);
 const current=data?.key===entry[0]&&data?.offset===offset?data:null;
 const rows=(current?.rows||[]).filter(row=>entry[3].some(k=>display(row[k]).toLocaleLowerCase().includes(query.trim().toLocaleLowerCase())));
 if(!eligible)return null;
 return <div className="page gradebook-studio" style={{padding:20}}>
   <header className="ags-card"><h1>{tr(entry[1],entry[2])}</h1><p>{tr('Dữ liệu quản trị · Chỉ đọc · Giao diện tạm thời','Admin data · Read only · Interim interface')}</p></header>
   <nav className="aug-tabs">{entries.map(x=><button key={x[0]} type="button" aria-pressed={entry[0]===x[0]} onClick={()=>{setData(null);setModule(x[0]);setOffset(0);setQuery('')}}>{tr(x[1],x[2])}</button>)}</nav>
   <section className="ags-card">
    <div style={{display:'flex',gap:12,flexWrap:'wrap',alignItems:'center'}}><input type="search" value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Tìm trong trang','Search this page')}/><button type="button" onClick={()=>{setData(null);setRevision(n=>n+1)}}>{tr('Làm mới','Refresh')}</button></div>
    {failed?<p role="alert">{tr('Không thể tải dữ liệu được cấp quyền.','Authorized data unavailable.')}</p>:!current?<p role="status">{tr('Đang tải…','Loading…')}</p>:<>
    <p>{current.total} {tr('bản ghi','records')} · {tr('Trang','Page')} {offset/50+1}</p>
    <div style={{overflow:'auto',maxHeight:'62vh'}}><table className="aug-class-table" style={{width:'100%'}}><thead><tr>{entry[3].map(k=><th key={k}>{labels[k]?.[vi?0:1]||k}</th>)}</tr></thead><tbody>{rows.map((row,i)=><tr key={row.id||i}>{entry[3].map(k=><td key={k} style={{minWidth:100,whiteSpace:'pre-wrap',overflowWrap:'anywhere'}}>{display(row[k])}</td>)}</tr>)}</tbody></table></div>
    {!rows.length&&<p>{tr('Không có bản ghi phù hợp.','No matching records.')}</p>}
    <div style={{display:'flex',gap:12}}><button type="button" disabled={offset===0} onClick={()=>{setData(null);setOffset(n=>Math.max(0,n-50))}}>{tr('Trang trước','Previous')}</button><button type="button" disabled={offset+50>=current.total} onClick={()=>{setData(null);setOffset(n=>n+50)}}>{tr('Trang sau','Next')}</button></div>
    </>}
   </section>
 </div>
}
