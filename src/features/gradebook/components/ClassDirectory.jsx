import React,{useMemo,useState} from 'react';
import {UsersRound,GraduationCap,BookOpen,CalendarDays,Search,Plus,ArrowUpRight,Check} from 'lucide-react';
import {PrimaryButton,SecondaryButton,DataTable} from './Primitives.jsx';

export default function ClassDirectory({vi,classes,assignments,activeId,activeSubject,studentCount,lifecycle,rosterLabel,saving,assignmentSource,assignedReadyCount,findLinked,onOpenClass,onOpenAssignment,onAdd,onRoster,hasWorkspace,readOnly=false}){
 const [tab,setTab]=useState('managed');
 const [query,setQuery]=useState('');
 const L=(v,en)=>vi?v:en;
 const rows=useMemo(()=>{
   const links=new Map();
   for(const a of assignments){const linked=findLinked(classes,a);if(linked&&!links.has(linked.id))links.set(linked.id,a);}
   const normalize=(item,a)=>({
     key:item?.id||a.id,item,assignment:a,className:item?.className||a.className,
     subject:a?.subject||item?.teachingSubject||item?.subject||(item?.id===activeId?activeSubject:'')||'—',
     count:item?.id===activeId&&hasWorkspace?studentCount:(Number.isFinite(item?.studentCount)?item.studentCount:null),
     homeroom: Boolean(item?.classType==='homeroom'||(a?.homeroomClass&&a.homeroomClass.toLowerCase()===String(item?.className||a.className).toLowerCase()))
   });
   return {managed:classes.map(item=>normalize(item,links.get(item.id))),
     teaching:assignments.map(a=>normalize(findLinked(classes,a),a))};
 },[classes,assignments,findLinked,activeId,activeSubject,studentCount,hasWorkspace]);
 const homeroomRows=rows.managed.filter(r=>r.homeroom);
 const homeroomNames=new Set(homeroomRows.map(r=>r.className.toLowerCase()));
 for(const a of assignments){
   const name=a.homeroomClass?.trim();
   if(name&&!homeroomNames.has(name.toLowerCase())){
     homeroomNames.add(name.toLowerCase());
     homeroomRows.push({key:'homeroom-'+name,className:name,subject:'—',count:null,homeroom:true});
   }
 }
 const tabs=[['managed',UsersRound,L('Quản lý lớp học','Managed classes'),rows.managed.length],['teaching',GraduationCap,L('Phân công giảng dạy','Teaching assignments'),rows.teaching.length],['homeroom',UsersRound,L('Phân công chủ nhiệm','Homeroom assignments'),homeroomRows.length]];
 const current=tab==='managed'?rows.managed:tab==='teaching'?rows.teaching:homeroomRows;
 const shown=current.filter(r=>[r.className,r.subject].join(' ').toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()));
 const subjects=[...new Set(rows.teaching.concat(rows.managed).map(r=>r.subject).filter(s=>s&&s!=='—'))];
 const counts=rows.managed.map(r=>r.count);
 const complete=counts.every(n=>n!==null);
 // weeklyPeriods is a teacher-level load copied into each assignment, not a per-class number.
 const loads=[...new Set(assignments.map(a=>a.weeklyPeriods).filter(n=>Number.isFinite(n)&&n>0))];
 const weekly=loads.length===1?loads[0]:'—';
 const label=tab==='managed'?L('Lớp học đang quản lý','Managed classes'):tab==='teaching'?L('Lớp được phân công','Teaching assignments'):L('Lớp chủ nhiệm','Homeroom classes');
 return <div className="aug-class-directory">
  <nav className="aug-tabs aug-class-tabs" role="tablist" aria-label={L('Lớp & phân công','Classes and assignments')}>
    {tabs.map(([id,Icon,title,n])=><button key={id} type="button" role="tab" aria-selected={tab===id} onClick={()=>{setTab(id);setQuery('');}}><Icon size={17} aria-hidden="true"/><span>{title}</span><small>{n}</small></button>)}
  </nav>
  <section className="aug-class-panel" role="tabpanel">
    <div className="aug-class-head">
      <h2>{label} <span>({current.length})</span></h2>
      <div className="aug-class-controls">
        <label className="aug-search"><Search size={16} aria-hidden="true"/><input type="search" value={query} onChange={ev=>setQuery(ev.target.value)} placeholder={L('Tìm lớp học…','Find a class…')} aria-label={L('Tìm lớp học','Find a class')}/></label>
        <PrimaryButton type="button" onClick={readOnly?undefined:onAdd} disabled={readOnly||saving}><Plus size={16}/>{L('Thêm lớp bộ môn','Add subject class')}</PrimaryButton>
      </div>
    </div>
    {tab==='teaching'&&assignmentSource==='brian-team-sync'?<div className="aug-class-sync"><Check size={14}/>{L('Đã đồng bộ','Synced')} · {assignedReadyCount}/{assignments.length}</div>:null}
    <DataTable className="aug-class-table-wrap">
      <table className="aug-class-table"><thead><tr>
        {[L('STT','No.'),L('Lớp','Class'),L('Môn học','Subject'),L('Số học sinh','Students'),L('Chủ nhiệm','Homeroom'),L('Trạng thái','Status'),L('Thao tác','Actions')].map(h=><th key={h} scope="col">{h}</th>)}
      </tr></thead><tbody>
        {shown.map((r,i)=><tr key={r.key} data-current={r.item?.id===activeId?'true':undefined}>
          <td>{i+1}</td><td><strong className="aug-class-name">{r.className}</strong></td><td>{r.subject}</td><td>{r.count??'—'}</td>
          <td>{r.homeroom?<span className="aug-class-yes"><Check size={14}/>{L('Có','Yes')}</span>:'—'}</td>
          <td><span className={'aug-class-status '+(r.item?'is-ready':'is-pending')}>{r.item?L('Đã có sổ','Ready'):L('Chưa khởi tạo','Not created')}</span></td>
          <td><div className="aug-class-row-actions">
            {r.item?<SecondaryButton type="button" disabled={saving} onClick={()=>onOpenClass(r.item)}>{L('Mở sổ điểm','Open gradebook')}<ArrowUpRight size={14}/></SecondaryButton>:r.assignment?<SecondaryButton type="button" disabled={readOnly||saving} onClick={readOnly?undefined:()=>onOpenAssignment(r.assignment)}>{L('Tạo sổ điểm','Create gradebook')}</SecondaryButton>:'—'}
          </div></td>
        </tr>)}
        {!shown.length?<tr><td colSpan={7} className="aug-class-empty">{L('Không có lớp phù hợp.','No matching classes.')}</td></tr>:null}
      </tbody></table>
    </DataTable>
    <div className="aug-class-metrics">
      {[[UsersRound,classes.length,L('Lớp học','Classes')],[UsersRound,complete?counts.reduce((a,b)=>a+b,0):'—',L('Học sinh','Students')],[BookOpen,subjects.join(' · ')||'—',L('Môn giảng dạy','Teaching subject')],[CalendarDays,weekly,L('Tiết/tuần','Periods per week')]].map(([Icon,value,title])=><div key={title} className="aug-class-metric"><span className="aug-class-metric-icon"><Icon size={22} aria-hidden="true"/></span><div><strong>{value}</strong><small>{title}</small></div></div>)}
    </div>
  </section>
  {hasWorkspace?<div className="aug-class-current"><span>{lifecycle.label}</span><span>{rosterLabel}</span><SecondaryButton type="button" disabled={saving} onClick={onRoster}>{L('Danh sách học sinh','Students')}</SecondaryButton></div>:null}
 </div>;
}
