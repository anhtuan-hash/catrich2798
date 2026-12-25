import React,{useEffect,useMemo,useState} from 'react';
import {CalendarDays,CalendarCheck,RefreshCw,ExternalLink,Layers3,Users,AlertCircle,ChevronLeft,ChevronRight} from 'lucide-react';
import {supabase} from '../../utils/supabase.js';
import {isDepartmentLeaderRole} from '../../utils/roles.js';
import {PEK_PERIODS,classColor,calendarStats,groupSlots,schoolWeek,weekStartForISO,shiftWeek} from './calendar-model.mjs';
import TeachingInsights from './TeachingInsights.jsx';
import TeachingStudio from './TeachingStudio.jsx';
import {matchTimetableTeacher} from './studio-model.mjs';
import {timetableHealth,timetableErrorText} from './sync-status.mjs';
import './pek-timetable.css';

async function api(action,method='GET',week=null){
  const {data}=await supabase.auth.getSession();
  const token=data?.session?.access_token;
  if(!token)throw new Error('Authentication required.');
  const res=await fetch('/api/gateway?handler=pek-timetable&action='+action+(week?'&week='+encodeURIComponent(week):''),{method,headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await res.json();
  if(!res.ok)throw Object.assign(new Error(result.error||'Timetable unavailable.'),{code:result.code});
  return result;
}
const dates=s=>s?s.split('-').reverse().join('/'):'–';

export default function PekTimetablePanel({currentUser,language='vi',homeroom=null}){
  const vi=language!=='en';
  const t=(a,b)=>vi?a:b;
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState('teacher'),[selection,setSelection]=useState('');
  const [loading,setLoading]=useState(true),[view,setView]=useState('calendar'),[advanced,setAdvanced]=useState(false);
  const [chosenWeek,setChosenWeek]=useState(null),[clock,setClock]=useState(()=>new Date()),[refreshTick,setRefreshTick]=useState(0),[syncError,setSyncError]=useState('');
  const currentWeek=schoolWeek(clock), currentStart=currentWeek.dates[0].iso, start=chosenWeek||currentStart;
  const isCurrent=start===currentStart;
  const week=schoolWeek(new Date(start+'T12:00:00Z')).dates;
  const weekday=isCurrent?currentWeek.weekday:0;
  const leader=isDepartmentLeaderRole(currentUser?.role);
  const refresh=()=>setRefreshTick(x=>x+1);
  function chooseWeek(value){
    const monday=weekStartForISO(value);
    if(!monday)return;
    setChosenWeek(monday===currentStart?null:monday);setView('calendar');setAdvanced(false);
  }
  useEffect(()=>{const id=setInterval(()=>setClock(new Date()),60000);return()=>clearInterval(id)},[]);
  useEffect(()=>{setSelection('');setChosenWeek(null);setView('calendar');setAdvanced(false);},[currentUser?.id]);
  useEffect(()=>{
    let alive=true,inFlight=false;
    setLoading(true);setError('');
    async function load(){
      if(inFlight)return;
      inFlight=true;
      try{const result=await api('read','GET',start);if(alive){setData({...result,viewer:currentUser?.id});setError('');if(!timetableHealth(result.status).unverified)setSyncError('');}}
      catch(e){if(alive)setError(timetableErrorText(e,vi));}
      finally{inFlight=false;if(alive)setLoading(false);}
    }
    load();
    // Read only the validated Brian snapshot, never re-scrape the school on each visit.
    const timer=setInterval(()=>{if(document.visibilityState==='visible')load()},60000);
    const onVisible=()=>{if(document.visibilityState==='visible'){setClock(new Date());load()}};
    document.addEventListener('visibilitychange',onVisible);
    return()=>{alive=false;clearInterval(timer);document.removeEventListener('visibilitychange',onVisible);};
  },[currentUser?.id,start,refreshTick,vi]);
  const shown=data?.week===start&&data?.viewer===currentUser?.id?data:null;
  const snapshot=shown?.active?.payload;
  const teachers=snapshot?.teachers||[], classes=snapshot?.classes||[], slots=(snapshot?.slots||[]).filter(s=>(week.find(w=>w.day===s.day)?.iso||'')>=shown?.active?.effective_date);
  const subjects=useMemo(()=>[...new Set(slots.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'vi')),[slots]);
  const matchedTeacher=matchTimetableTeacher(currentUser?.name||currentUser?.full_name,teachers);
  const options=mode==='teacher'?teachers.map(x=>({id:x.id,name:x.name})):mode==='class'?classes.map(x=>({id:x.name,name:x.name})):subjects.map(x=>({id:x,name:x}));
  const selected=options.some(x=>x.id===selection)?selection:(mode==='teacher'&&matchedTeacher?matchedTeacher.id:'');
  const filtered=slots.filter(x=>mode==='teacher'?x.teacherId===selected:mode==='class'?x.className===selected:x.subject===selected);
  const names=new Map(teachers.map(x=>[x.id,x.name]));
  const health=timetableHealth(shown?.status,clock.getTime());
  const stats=calendarStats(filtered), cells=groupSlots(filtered);
  const failed=health.failed;
  const updated=shown?.status?.last_success_at?new Date(shown.status.last_success_at).toLocaleString(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'}):'–';
  const failedAt=shown?.status?.last_error_at?new Date(shown.status.last_error_at).toLocaleString(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'}):'–';
  function changeMode(value){setMode(value);setSelection('');}
  async function sync(){
    setBusy(true);setSyncError('');
    try{await api('sync','POST');}catch(e){setSyncError(timetableErrorText(e,vi));}finally{refresh();setBusy(false);}
  }
  return <section className="brian-pek-panel" aria-label={t('Thời khóa biểu Pétrus Ký','Pétrus Ký timetable')}>
    <header className="brian-pek-head">
      <div className="brian-pek-title"><CalendarDays size={30} strokeWidth={1.9} aria-hidden="true"/><div><h2>{t('Thời khóa biểu','Timetable')}</h2><p>{shown?.active?`Pétrus Ký · ${shown.active.source_name} · ${t('Áp dụng','Effective')} ${dates(shown.active.effective_date)}`:t('Pétrus Ký · Nguồn tra cứu chính thức','Pétrus Ký · Official timetable')}</p></div></div>
      <div className="brian-pek-actions">
        <button type="button" onClick={refresh} disabled={loading||busy} title={t('Tải lại','Reload')} aria-label={t('Tải lại','Reload')}><RefreshCw size={17} aria-hidden="true"/></button>
        {leader&&<button className="brian-pek-sync" type="button" disabled={busy||loading} onClick={sync}><RefreshCw size={16} aria-hidden="true"/>{busy?t('Đang đồng bộ…','Syncing…'):t('Đồng bộ nguồn','Sync source')}</button>}
        <a href="https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3" target="_blank" rel="noopener noreferrer">{t('Nguồn','Source')} <ExternalLink size={14} aria-hidden="true"/></a>
      </div>
    </header>
    <div className="brian-pek-weekbar" aria-label={t('Bộ lọc tuần','Week filter')}>
      <div className="brian-pek-weeknav">
        <button type="button" aria-label={t('Tuần trước','Previous week')} disabled={busy} onClick={()=>chooseWeek(shiftWeek(start,-1))}><ChevronLeft size={20} aria-hidden="true"/></button>
        <div className="brian-pek-weekrange"><strong>{dates(start)} – {dates(week.at(-1)?.iso)}</strong><small>{isCurrent?t('Tuần hiện tại','Current week'):start<currentStart?t('Tuần trước đây','Past week'):t('Tuần sắp tới','Upcoming week')}</small></div>
        <button type="button" aria-label={t('Tuần sau','Next week')} disabled={busy} onClick={()=>chooseWeek(shiftWeek(start,1))}><ChevronRight size={20} aria-hidden="true"/></button>
      </div>
      <div className="brian-pek-weekcontrols"><label><span>{t('Chọn tuần (ngày bất kỳ)','Choose week (any day)')}</span><input type="date" aria-label={t('Chọn tuần','Choose week')} value={start} onChange={e=>chooseWeek(e.target.value)} disabled={busy}/></label>
      <button type="button" disabled={isCurrent||busy} onClick={()=>chooseWeek(currentStart)}>{t('Tuần này','This week')}</button></div>
    </div>
    {(syncError||error)&&<p role="alert" className="brian-pek-error">{syncError||error}</p>}
    {(loading||!shown&&!error)&&<p role="status" className="brian-pek-message">{t('Đang tải thời khóa biểu…','Loading timetable…')}</p>}
    {shown&&<><div className="brian-pek-meta">
        <span>{t('Kiểm tra thành công gần nhất','Last successful check')}: {updated}</span>
        {failed&&<span className="brian-pek-warning" role="status"><AlertCircle size={15} aria-hidden="true"/>{t('Đồng bộ lỗi · Giữ lịch đã lưu','Sync failed · Saved timetable retained')}</span>}
        {failed&&<span>{t('Lần kiểm tra lỗi','Failed check')}: {failedAt}</span>}
        {!failed&&health.stale&&<span className="brian-pek-warning" role="status">{t('Chưa kiểm tra nguồn trong 36 giờ','Source not checked within 36 hours')}</span>}
        {shown.upcoming&&<span>{t('TKB sắp áp dụng','Upcoming')}: {shown.upcoming.source_name} · {dates(shown.upcoming.effective_date)}</span>}
      </div>
      {health.unverified&&<p className="brian-pek-message" role="status">{t('Chưa xác minh được thay đổi từ website trường. Lịch hiển thị là bản đã lưu.','School changes are unverified. Displayed schedules are saved versions.')}</p>}
      {!snapshot&&!loading&&<div className="brian-pek-weekempty"><CalendarDays size={28} aria-hidden="true"/><strong>{t('Chưa có thời khóa biểu cho tuần này','No timetable for this week')}</strong><p>{t('Chỉ hiển thị lịch đã được công bố và lưu vào Brian.','Only published schedules saved in Brian are shown.')}</p>{shown.current&&weekStartForISO(shown.current.effective_date)!==start&&<button type="button" onClick={()=>chooseWeek(shown.current.effective_date)}>{t('Xem bản lưu gần nhất','View latest saved version')} · {dates(shown.current.effective_date)}</button>}</div>}
      </>}
    {snapshot&&<>
      {shown.active.effective_date>start&&<p className="brian-pek-message">{t('Lịch này áp dụng từ','Effective from')} {dates(shown.active.effective_date)}.</p>}
      <div className="brian-pek-toolbar">
        <div className="brian-pek-filters">
          <label><span>{t('Tra cứu theo','View by')}</span><select aria-label={t('Tra cứu theo','View by')} value={mode} onChange={e=>changeMode(e.target.value)}><option value="teacher">{t('Giáo viên','Teacher')}</option><option value="class">{t('Lớp','Class')}</option><option value="subject">{t('Bộ môn','Subject')}</option></select></label>
          <label><span>{mode==='teacher'?t('Giáo viên','Teacher'):mode==='class'?t('Lớp','Class'):t('Bộ môn','Subject')}</span><select aria-label={mode==='teacher'?t('Giáo viên','Teacher'):mode==='class'?t('Lớp','Class'):t('Bộ môn','Subject')} value={selected} onChange={e=>setSelection(e.target.value)}><option value="">{t('Chọn…','Select…')}</option>{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
        </div>
        {selected&&<div className="brian-pek-metrics" aria-label={t('Tổng quan thời khóa biểu','Timetable overview')}>
          <div><CalendarDays size={20} aria-hidden="true"/><span><strong>{stats.periods}</strong> {t('tiết/tuần','periods/week')}</span></div>
          <div><CalendarCheck size={20} aria-hidden="true"/><span><strong>{stats.days}</strong> {t('ngày dạy','days')}</span></div>
          <div>{mode==='class'?<Users size={20} aria-hidden="true"/>:<Layers3 size={20} aria-hidden="true"/>}<span><strong>{mode==='class'?stats.teachers:stats.classes}</strong> {mode==='class'?t('giáo viên','teachers'):t('lớp','classes')}</span></div>
        </div>}
      </div>
      {isCurrent&&<div className="brian-pek-advanced"><button type="button" aria-expanded={advanced} onClick={()=>{setAdvanced(!advanced);if(advanced)setView('calendar')}}>{t('Công cụ giảng dạy','Teaching tools')}</button></div>}
      {isCurrent&&advanced&&<div className="pek-intel-tabs" aria-label={t('Chế độ xem','View mode')}><button type="button" aria-pressed={view==='calendar'} onClick={()=>setView('calendar')}>{t('Lịch tuần','Weekly calendar')}</button><button type="button" aria-pressed={view==='insights'} onClick={()=>setView('insights')}>{t('Điều hành giảng dạy','Teaching intelligence')}</button><button type="button" aria-pressed={view==='studio'} onClick={()=>setView('studio')}>{t('Trung tâm giảng dạy 2.0','Teaching Studio 2.0')}</button></div>}
      {isCurrent&&advanced&&view==='studio'&&<TeachingStudio key={currentUser.id+'-'+shown.active.effective_date+'-'+mode+'-'+selected} currentUser={currentUser} slots={slots} teachers={teachers} mode={mode} selected={selected} effective={shown.active.effective_date} sourceName={shown.active.source_name} language={language}/> }
      {isCurrent&&advanced&&selected&&view==='insights'&&<TeachingInsights key={mode+'-'+selected} mode={mode} selected={selected} filtered={filtered} slots={slots} names={names} week={week} weekday={weekday} source={shown.active.source_name+' · '+dates(shown.active.effective_date)} homeroom={homeroom} language={language} onSelect={(m,s)=>{setMode(m);setSelection(s);}}/>}
      {selected&&(!isCurrent||!advanced||view==='calendar')&&<div className="brian-pek-scroll" tabIndex={0} aria-label={t('Bảng thời khóa biểu cuộn ngang','Scrollable timetable')}>
        <table>
          <colgroup><col className="brian-pek-session-col"/><col className="brian-pek-period-col"/>{week.map(w=><col key={w.day}/>)}</colgroup>
          <thead><tr><th colSpan={2} className="brian-pek-corner" scope="colgroup">{t('Buổi / Tiết','Session / Period')}</th>{week.map(w=><th key={w.day} scope="col" className={w.day===weekday?'brian-pek-today':''}><span>{vi?'Thứ '+w.day:['Mon','Tue','Wed','Thu','Fri','Sat'][w.day-2]}</span><span className="brian-pek-date">{w.date}/{w.month}</span></th>)}</tr></thead>
          {['S','C'].map(shift=><tbody key={shift} className="brian-pek-session">{PEK_PERIODS.map(period=><tr key={period}>
            {period===1&&<th scope="rowgroup" rowSpan={5} className="brian-pek-session-label">{shift==='S'?t('Sáng','AM'):t('Chiều','PM')}</th>}
            <th scope="row" className="brian-pek-period"><span>{period}</span></th>
            {week.map(w=><td key={w.day} className={w.day===weekday?'brian-pek-today':''}>{(cells.get(shift+'-'+period+'-'+w.day)||[]).map(s=><div className="brian-pek-lesson" data-color={classColor(s.className)} key={s.teacherId+'-'+s.className}><strong>{mode==='class'?s.subject:s.className}</strong><small>{mode==='teacher'?s.subject:names.get(s.teacherId)}</small></div>)}</td>)}
          </tr>)}</tbody>)}
        </table>
      </div>}
      {!selected&&(!advanced||view!=='studio')&&<p className="brian-pek-message">{t('Chọn giáo viên, lớp hoặc bộ môn để xem thời khóa biểu.','Choose a teacher, class or subject to view the timetable.')}</p>}
    </>}
  </section>;
}
