import React,{useEffect,useMemo,useState} from 'react';
import {CalendarDays,RefreshCw,ExternalLink} from 'lucide-react';
import {supabase} from '../../utils/supabase.js';
import {isDepartmentLeaderRole} from '../../utils/roles.js';
import './pek-timetable.css';

async function api(action,method='GET'){
  const {data}=await supabase.auth.getSession();
  const token=data?.session?.access_token;
  if(!token)throw new Error('Authentication required.');
  const res=await fetch('/api/gateway?handler=pek-timetable&action='+action,{method,headers:{Authorization:'Bearer '+token},cache:'no-store'});
  const result=await res.json();
  if(!res.ok)throw new Error(result.error||'Timetable unavailable.');
  return result;
}
const normalize=s=>String(s||'').normalize('NFC').trim().toLocaleLowerCase('vi').replace(/\s+/g,' ');
const dates=s=>s?s.split('-').reverse().join('/'):'–';

export default function PekTimetablePanel({currentUser,language='vi'}){
  const vi=language!=='en';
  const t=(a,b)=>vi?a:b;
  const [data,setData]=useState(null),[error,setError]=useState(''),[busy,setBusy]=useState(false),[mode,setMode]=useState('teacher'),[selection,setSelection]=useState('');
  const [loading,setLoading]=useState(true);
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
  const matches=teachers.filter(x=>normalize(x.name)===normalize(currentUser?.name));
  const options=mode==='teacher'?teachers.map(x=>({id:x.id,name:x.name})):mode==='class'?classes.map(x=>({id:x.name,name:x.name})):subjects.map(x=>({id:x,name:x}));
  const selected=options.some(x=>x.id===selection)?selection:(mode==='teacher'&&matches.length===1?matches[0].id:'');
  const filtered=slots.filter(x=>mode==='teacher'?x.teacherId===selected:mode==='class'?x.className===selected:x.subject===selected);
  const names=new Map(teachers.map(x=>[x.id,x.name]));
  const today=new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Ho_Chi_Minh',weekday:'short'}).format(new Date());
  const weekday=['Sun','Mon','Tue','Wed','Thu','Fri','Sat'].indexOf(today)+1;
  async function sync(){
    setBusy(true);setError('');
    try{await api('sync','POST');await refresh();}catch(e){setError(e.message);}finally{setBusy(false);}
  }
  return <section className="brian-pek-panel" aria-label={t('Thời khóa biểu Pétrus Ký','Pétrus Ký timetable')}>
    <header className="brian-pek-head"><div><CalendarDays size={24} aria-hidden="true"/><div><h2>{t('Thời khóa biểu Pétrus Ký','Pétrus Ký timetable')}</h2><p>{data?.active?`${data.active.source_name} · ${t('Áp dụng','Effective')} ${dates(data.active.effective_date)}`:t('Đồng bộ từ nguồn tra cứu chính thức','Synced from the official lookup')}</p></div></div>
      <div className="brian-pek-actions"><button type="button" onClick={refresh} disabled={loading||busy}><RefreshCw size={16}/>{t('Tải lại','Reload')}</button>{leader&&<button type="button" disabled={busy||loading} onClick={sync}>{busy?t('Đang đồng bộ…','Syncing…'):t('Đồng bộ nguồn','Sync source')}</button>}<a href="https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3" target="_blank" rel="noopener noreferrer">{t('Nguồn','Source')} <ExternalLink size={14}/></a></div>
    </header>
    {error&&<p role="alert" className="brian-pek-error">{error}</p>}
    {loading&&<p role="status">{t('Đang tải thời khóa biểu…','Loading timetable…')}</p>}
    {!loading&&!snapshot&&<p>{t('Chưa có bản đồng bộ đang áp dụng. Không hiển thị dữ liệu giả định.','No active synced timetable. No sample data is displayed.')}</p>}
    {snapshot&&<><div className="brian-pek-meta">
      <span>{t('Kiểm tra thành công lần cuối','Last successful check')}: {data.status?.last_success_at?new Date(data.status.last_success_at).toLocaleString(vi?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'}):'–'}</span>
      {data.status?.last_error_at&&Date.parse(data.status.last_error_at)>Date.parse(data.status.last_success_at||0)&&<strong>{t('Lần đồng bộ mới nhất thất bại; giữ bản hợp lệ.','Last sync failed; retaining validated snapshot.')}</strong>}
      {data.upcoming&&<span>{t('TKB sắp áp dụng','Upcoming')}: {data.upcoming.source_name} · {dates(data.upcoming.effective_date)}</span>}
    </div>
    <div className="brian-pek-filters"><label>{t('Tra cứu','View')} <select value={mode} onChange={e=>{setMode(e.target.value);setSelection('')}}><option value="teacher">{t('Giáo viên','Teacher')}</option><option value="class">{t('Lớp','Class')}</option><option value="subject">{t('Tổ / môn','Subject')}</option></select></label>
    <label>{t('Chọn đối tượng','Select')} <select value={selected} onChange={e=>setSelection(e.target.value)}><option value="">{t('Chọn…','Select…')}</option>{options.map(x=><option key={x.id} value={x.id}>{x.name}</option>)}</select></label>
    {selected&&<span>{filtered.length} {t('tiết/tuần','periods/week')}</span>}</div>
    {selected&&<div className="brian-pek-scroll" tabIndex={0} aria-label={t('Bảng thời khóa biểu cuộn ngang','Scrollable timetable')}><table><thead><tr><th>{t('Buổi / tiết','Session / period')}</th>{[2,3,4,5,6,7].map(d=><th key={d} className={d===weekday?'brian-pek-today':''}>{vi?'Thứ '+d:['Mon','Tue','Wed','Thu','Fri','Sat'][d-2]}</th>)}</tr></thead><tbody>
      {['S','C'].flatMap(shift=>[1,2,3,4,5].map(period=><tr key={shift+period}><th scope="row">{shift==='S'?t('Sáng','AM'):t('Chiều','PM')} {period}</th>{[2,3,4,5,6,7].map(day=><td key={day} className={day===weekday?'brian-pek-today':''}>{filtered.filter(x=>x.shift===shift&&x.period===period&&x.day===day).map(s=><div className="brian-pek-lesson" key={s.teacherId+'-'+s.className}><strong>{mode==='class'?s.subject:s.className}</strong><small>{mode==='teacher'?s.subject:names.get(s.teacherId)}</small></div>)}</td>)}</tr>))}
    </tbody></table></div>}
    {!selected&&<p>{t('Chọn giáo viên, lớp hoặc môn để xem thời khóa biểu.','Choose a teacher, class or subject to view the timetable.')}</p>}
    </>}
  </section>;
}
