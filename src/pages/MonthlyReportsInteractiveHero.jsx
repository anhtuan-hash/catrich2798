import React, {useRef} from 'react';
import {CalendarDays, CheckCircle2, ChevronDown, ClipboardList, BarChart3, FileText, Flag, MessageSquare, Eye, PencilLine, Save, Send, ShieldCheck} from 'lucide-react';
import './MonthlyReportsInteractiveHero.css';
import './MonthlyReportsHueEditorial.css';

export const REPORT_PAGES = Object.freeze([
 {number:'01',title:'Công tác tổ chức',icon:ClipboardList},
 {number:'02',title:'Số liệu chuyên môn',icon:BarChart3},
 {number:'03',title:'Tình hình chuyên môn',icon:FileText},
 {number:'04',title:'Kế hoạch thời gian tới',icon:Flag},
 {number:'05',title:'Ý kiến, kiến nghị',icon:MessageSquare},
]);
const STATUS={draft:'Bản nháp',submitted:'Đã gửi',approved:'Đã duyệt',revision:'Cần chỉnh sửa',missing:'Chưa có báo cáo'};
const monthLabel=value=>/^\d{4}-\d{2}$/.test(value||'')?'Tháng '+Number(value.slice(5,7))+' năm '+value.slice(0,4):'Chọn tháng';

export default function MonthlyReportsInteractiveHero({month,onMonthChange,contexts,contextIndex,onContextChange,status,completion,sectionComplete,page,onPageChange,locked,saving,canSave,canSubmit,onPreview,onEdit,onSave,onSubmit,deadline}){
 const monthRef=useRef(null);
 const monthNumber=/^\d{4}-\d{2}$/.test(month||'')?Number(month.slice(5,7)):'';
 const percent=Math.max(0,Math.min(100,completion.percent||0));
 const openMonth=()=>{const el=monthRef.current;if(!el)return;el.focus();try{el.showPicker?.();}catch{}};
 return <>
   <section className="mr-report-lead" aria-label="Báo cáo công việc tháng">
     <div className="mr-report-copy">
       <div className="mr-report-lead__eyebrow">BÁO CÁO CÔNG VIỆC</div>
       <h1>Báo cáo công việc tháng{monthNumber!==''&&<span> {monthNumber}</span>}</h1>
     </div>
     <div className="mr-studio-hero-actions" aria-label="Thao tác báo cáo">
       <button type="button" title="Đến phần cần hoàn thiện" onClick={onEdit}><BarChart3/><span>Tiến độ</span></button>
       <button type="button" title="Xem toàn bộ báo cáo" onClick={onPreview}><FileText/><span>Xem báo cáo</span></button>
       <button type="button" title="Chọn tháng báo cáo" onClick={openMonth}><CalendarDays/><span>Tháng</span></button>
       <button type="button" title="Gửi báo cáo đến TTCM" disabled={!canSubmit} onClick={onSubmit}><Send/><span>Gửi</span></button>
     </div>
   </section>
   <nav className="mr-studio-pages" aria-label="Các phần báo cáo">
     <div className="mr-studio-pages-title"><strong>Nội dung báo cáo</strong><small>{page+1} / {REPORT_PAGES.length}</small></div>
     {REPORT_PAGES.map((item,index)=>{const Icon=item.icon,done=sectionComplete[index];return <button key={item.number} type="button" className={page===index?'is-current':''} aria-current={page===index?'page':undefined} aria-controls={'mr-page-'+item.number} onClick={()=>onPageChange(index)}><Icon/><span className="mr-studio-page-num">{item.number}</span><div><strong>{item.title}</strong><small>{done?'Đã hoàn thành':index===4?'Không bắt buộc':'Chưa hoàn thành'}</small></div>{done?<CheckCircle2 className="mr-studio-check"/>:<span className="mr-studio-empty-dot" aria-hidden="true"/>}</button>})}
   </nav>
   <aside className="mr-studio-status" aria-label="Trạng thái báo cáo">
     <h2>Trạng thái báo cáo</h2>
     <label className="mr-studio-month"><CalendarDays/><span>{monthLabel(month)}</span><ChevronDown/><input ref={monthRef} type="month" aria-label="Chọn tháng báo cáo" value={month} onChange={e=>onMonthChange(e.target.value)}/></label>
     {contexts.length>1&&<label className="mr-studio-context">Tổ chuyên môn<select value={contextIndex} onChange={e=>onContextChange(Number(e.target.value))}>{contexts.map((item,index)=><option key={item.departmentHeadId+'-'+item.departmentId} value={index}>{item.departmentName}</option>)}</select></label>}
     <div className={'mr-studio-status-label is-'+status}><ShieldCheck/><strong>{STATUS[status]||status}</strong></div>
     <div className="mr-studio-progress"><div className="mr-studio-ring" style={{'--mr-progress':percent+'%'}}><strong>{percent}%</strong></div><div><strong>{completion.completed||0}/{completion.total||0}</strong><small>Tiêu chí bắt buộc đã hoàn thành (không phải số trang)</small><div className="mr-studio-track" role="progressbar" aria-label="Tiến độ báo cáo" aria-valuenow={percent} aria-valuemin={0} aria-valuemax={100}><i style={{width:percent+'%'}}/></div></div></div>
     {deadline&&<div className="mr-studio-deadline">{deadline}</div>}
     <div className="mr-studio-actions">
       <button type="button" className="mr-studio-preview" onClick={onPreview}><Eye/> Xem báo cáo</button>
       <div><button type="button" onClick={onEdit}><PencilLine/> {locked?'Xem các phần':'Chỉnh sửa'}</button><button type="button" className="mr-studio-save" disabled={!canSave} onClick={onSave}><Save/> {saving?'Đang lưu…':'Lưu bản nháp'}</button></div>
       {!locked&&<button type="button" className="mr-studio-submit" disabled={!canSubmit} onClick={onSubmit}><Send/> Gửi TTCM</button>}
     </div>
   </aside>
 </>;
}

