import React,{useEffect,useMemo,useState} from 'react';
import {CalendarDays,CalendarCheck,RefreshCw,ExternalLink,Layers3,Users,AlertCircle} from 'lucide-react';
import {supabase} from '../../utils/supabase.js';
import {isDepartmentLeaderRole} from '../../utils/roles.js';
import {PEK_PERIODS,classColor,calendarStats,groupSlots} from './calendar-model.mjs';
import TeachingInsights from './TeachingInsights.jsx';
import TeachingStudio from './TeachingStudio.jsx';
import {matchTimetableTeacher} from './studio-model.mjs';
import {timetableHealth,timetableErrorText,displayTimetableWeek} from './sync-status.mjs';
import './pek-timetable.css';

async function api(action,method='GET'){
  const {data}=await supabase.auth.getSession();
  const token=data?.session?.access_token;
  if(!token)throw new Error('Authentication required.');
  const res=await fetch('/api/gateway?handler=pek-timetable&action='+action,{method,headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await res.json();
  if(!res.ok)throw Object.assign(new Error(result.error||'Timetable unavailable.'),{code:result.code});
  return result;
}
const dates=s=>s?s.split('-').reverse().join('/'):'–';

export default function PekTimetablePanel({currentUser,language='vi',homeroom=null}){
  const vi=language!=='en';
  const t=(a,b)=>vi?a:b;
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState('teacher'),[selection,setSelection]=useState('');
  const [loading,setLoading]=useState(true),[view,setView]=useState('calendar');
  const leader=isDepartmentLeaderRole(currentUser?.role);
  async function refresh(){
    setLoading(true);setError('');
    try{setData(await api('read'));}catch(e){setError(e.message);}finally{setLoading(false);}
  }
  useEffect(()=>{let alive=true;setLoading(true);setData(null);setError('');setSelection('');
    api('read').then(x=>{if(alive)setData(x)}).catch(e=>{if(alive)setError(e.message)}).finally(()=>{if(alive)setLoading(false)});
    return()=>{alive=false};
  },[currentUser?.id]);
  const snapshot=data?.active?.payload;
  const teachers=snapshot?.teachers||[], classes=snapshot?.classes||[], slots=snapshot?.slots||[];
  const subjects=useMemo(()=>[...new Set(slots.map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'vi')),[slots]);
  const matchedTeacher=matchTimetableTeacher(currentUser?.name||currentUser?.full_name,teachers);
  const options=mode==='teacher'?teachers.map(x=>({id:x.id,name:x.name})):mode==='class'?classes.map(x=>({id:x.name,name:x.name})):subjects.map(x=>({id:x,name:x}));
  const selected=options.some(x=>x.id===selection)?selection:(mode==='teacher'&&matchedTeacher?matchedTeacher.id:'');
  const filtered=slots.filter(x=>mode==='teacher'?x.teacherId===selected:mode==='class'?x.className===selected:x.subject===selected);
  const names=new Map(teachers.map(x=>[x.id,x.name]));
  const health=timetableHealth(data?.status);
  const {week,weekday,historical}=displayTimetableWeek(data?.active?.effective_date,health.unverified);
  const stats=calendarStats(filtered), cells=groupSlots(filtered);
  const failed=health.failed;
  const updated=data?.status?.last_success_at?new Date(data.status.last_success_at).toLocaleString(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'}):'–';
  const failedAt=data?.status?.last_error_at?new Date(data.status.last_error_at).toLocaleString(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'}):'–';
  function changeMode(value){setMode(value);setSelection('');}
  async function sync(){
    setBusy(true);setError('');
    try{await api('sync','POST');await refresh();}catch(e){await refresh();setError(timetableErrorText(e,vi));}finally{setBusy(false);}
  }
  return <section className="brian-pek-panel" aria-label={t('Thời khóa biểu Pétrus Ký','Pétrus Ký timetable')}>
    <header className="brian-pek-head">
      <div className="brian-pek-title"><CalendarDays size={30} strokeWidth={1.9} aria-hidden="true"/><div><h2>{t('Thời khóa biểu','Timetable')}</h2><p>{data?.active?`Pétrus Ký · ${data.active.source_name} · ${t('Áp dụng','Effective')} ${dates(data.active.effective_date)}`:t('Pétrus Ký · Nguồn tra cứu chính thức','Pétrus Ký · Official timetable')}</p></div></div>
      <div className="brian-pek-actions">
        <button type="button" onClick={refresh} disabled={loading||busy} title={t('Tải lại','Reload')} aria-label={t('Tải lại','Reload')}><RefreshCw size={17} aria-hidden="true"/></button>
        {leader&&<button className="brian-pek-sync" type="button" disabled={busy||loading} onClick={sync}><RefreshCw size={16} aria-hidden="true"/>{busy?t('Đang đồng bộ…','Syncing…'):t('Đồng bộ nguồn','Sync source')}</button>}
        <a href="https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3" target="_blank" rel="noopener noreferrer">{t('Nguồn','Source')} <ExternalLink size={14} aria-hidden="true"/></a>
      </div>
    </header>
    {error&&<p role="alert" className="brian-pek-error">{error}</p>}
    {loading&&<p role="status" className="brian-pek-message">{t('Đang tải thời khóa biểu…','Loading timetable…')}</p>}
    {!loading&&!snapshot&&<p className="brian-pek-message">{t('Chưa có bản đồng bộ đang áp dụng. Không hiển thị dữ liệu giả định.','No active synced timetable. No sample data is displayed.')}</p>}
    {snapshot&&<>
      <div className="brian-pek-meta">
        <span>{t('Kiểm tra thành công gần nhất','Last successful check')}: {updated}</span>
        {failed&&<span className="brian-pek-warning" role="status"><AlertCircle size={15} aria-hidden="true"/>{t('Đồng bộ lỗi · Giữ lịch đã lưu','Sync failed · Saved timetable retained')}</span>}
        {failed&&<span>{t('Lần kiểm tra lỗi','Failed check')}: {failedAt}</span>}
        {!failed&&health.stale&&<span className="brian-pek-warning" role="status">{t('Chưa kiểm tra nguồn trong 36 giờ','Source not checked within 36 hours')}</span>}
        {data.upcoming&&<span>{t('TKB sắp áp dụng','Upcoming')}: {data.upcoming.source_name} · {dates(data.upcoming.effective_date)}</span>}
      </div>
      {health.unverified&&<p className="brian-pek-message" role="status">{historical?t('Đang hiển thị tuần của bản lưu, không phải tuần hiện tại. Chưa xác minh được lịch mới.','Showing the saved version’s week, not the current week. The new schedule is unverified.'):t('Lịch đang hiển thị là bản lưu gần nhất; chưa xác minh được thay đổi từ nguồn trường.','The displayed schedule is the last saved version; changes at the school source are unverified.')} {t('Vui lòng đối chiếu nút Nguồn trước khi xác nhận tiết dạy.','Check the Source link before confirming lessons.')}</p>}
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
      {snapshot&&<div className="pek-intel-tabs" aria-label={t('Chế độ xem','View mode')}><button type="button" aria-pressed={view==='calendar'} onClick={()=>setView('calendar')}>{t('Lịch tuần','Weekly calendar')}</button><button type="button" aria-pressed={view==='insights'} onClick={()=>setView('insights')}>{t('Điều hành giảng dạy','Teaching intelligence')}</button><button type="button" aria-pressed={view==='studio'} onClick={()=>setView('studio')}>{t('Trung tâm giảng dạy 2.0','Teaching Studio 2.0')}</button></div>}
      {view==='studio'&&<TeachingStudio key={currentUser.id+'-'+data.active.effective_date+'-'+mode+'-'+selected} currentUser={currentUser} slots={slots} teachers={teachers} mode={mode} selected={selected} effective={data.active.effective_date} sourceName={data.active.source_name} language={language}/> }
      {selected&&view==='insights'&&<TeachingInsights key={mode+'-'+selected} mode={mode} selected={selected} filtered={filtered} slots={slots} names={names} week={week} weekday={weekday} source={data.active.source_name+' · '+dates(data.active.effective_date)} homeroom={homeroom} language={language} onSelect={(m,s)=>{setMode(m);setSelection(s);}}/>}
      {selected&&view==='calendar'&&<div className="brian-pek-scroll" tabIndex={0} aria-label={t('Bảng thời khóa biểu cuộn ngang','Scrollable timetable')}>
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
      {!selected&&view!=='studio'&&<p className="brian-pek-message">{t('Chọn giáo viên, lớp hoặc bộ môn để xem thời khóa biểu.','Choose a teacher, class or subject to view the timetable.')}</p>}
    </>}
  </section>;
}
