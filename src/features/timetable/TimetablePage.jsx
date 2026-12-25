import React,{useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,CalendarCheck,RefreshCw,ChevronLeft,ChevronRight,ChevronDown,ExternalLink,CheckCircle2,AlertCircle} from 'lucide-react';
import {supabase} from '../../utils/supabase.js';
import {validateSnapshot,slotsFor,teachersFor,displayPeriods,SOURCE} from './model.mjs';
import {syncFromPek,fingerprint,dateAt,dateKey,todayKey,preferredEntity,sharedHistoryOrder,nextSharedVersion} from './syncClient.mjs';
import './timetable.css';

const DAYS=[2,3,4,5,6,7];
const PALETTE=['pink','blue','green','violet','sand','teal'];
const CLASS_COLORS={'12.3':'pink','12.6':'green','11.4':'blue','11.3':'violet'};
const recordColor=slot=>{
  const value=slot.kind==='teacher'?slot.raw.split(' - ')[0]:slot.raw;
  return (slot.kind==='teacher'&&CLASS_COLORS[value])||PALETTE[Array.from(value).reduce((h,c)=>(h*31+c.codePointAt(0))>>>0,0)%PALETTE.length];
};
const shortDate=d=>d?d.toLocaleDateString('vi-VN',{day:'2-digit',month:'2-digit',timeZone:'UTC'}):'';
const dateTime=(v,language)=>new Date(v).toLocaleString(language==='vi'?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const historyOrder=sharedHistoryOrder;

export default function TimetablePage(props){
  // A different account gets a fresh state tree; never reveal the previous
  // account's selected timetable during an authentication change.
  return <TimetablePanel key={props.currentUser?.id||'signed-out'} {...props}/>;
}
function TimetablePanel({currentUser,language='vi',embedded=false}){
  const vi=language==='vi',t=(a,b)=>vi?a:b,owner=currentUser?.id;
  const [data,setData]=useState(null),[kind,setKind]=useState('teacher'),[entity,setEntity]=useState(''),[mode,setMode]=useState('week'),[day,setDay]=useState(2);
  const [history,setHistory]=useState([]),[selectedId,setSelectedId]=useState(''),[busy,setBusy]=useState('loading'),[progress,setProgress]=useState(null),[notice,setNotice]=useState(''),[failed,setFailed]=useState(false),[collapsed,setCollapsed]=useState(false),[lastCheck,setLastCheck]=useState('');
  const [canPublish,setCanPublish]=useState(false),[refreshFailed,setRefreshFailed]=useState(false);
  const input=useRef(null),operation=useRef(null),alive=useRef(false),view=useRef({});
  view.current={data,history,selectedId,kind,day};
  const today=todayKey();
  const entities=useMemo(()=>data?.entities.filter(e=>e.kind===kind)||[],[data,kind]);
  const current=entities.find(e=>e.id===entity)||entities.find(e=>e.id===preferredEntity(entities,currentUser))||entities[0];
  const slots=useMemo(()=>data&&current?slotsFor(data,kind,current.id):[],[data,kind,current?.id]);
  const lookup=useMemo(()=>new Map(slots.map(r=>[r.day+':'+r.session+':'+r.period,r])),[slots]);
  const todayDay=data?DAYS.find(d=>dateKey(dateAt(data.week.name,d))===today):null;
  const weeks=useMemo(()=>{
    const map=new Map();for(const row of [...history].sort(historyOrder))if(!map.has(row.week_id))map.set(row.week_id,row);
    return Array.from(map.values());
  },[history]);
  const weekIndex=weeks.findIndex(r=>r.week_id===data?.week.id);
  const statusTime=lastCheck||data?.exportedAt;
  const setMessage=(text,isError=false)=>{if(alive.current){setNotice(text);setFailed(isError);}};
  async function request(body,signal){
    const {data:auth,error}=await supabase.auth.getSession();
    if(error||auth.session?.user?.id!==owner||!auth.session?.access_token)throw new Error(t('Phiên đăng nhập đã hết hạn.','Session expired.'));
    const res=await fetch('/api/gateway?handler=pek-timetable-sync',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+auth.session.access_token},body:JSON.stringify(body),signal,cache:'no-store'});
    const result=await res.json().catch(()=>null);
    if(!res.ok||!result)throw new Error(result?.error||t('Không thể kết nối Brian.','Could not connect to Brian.'));
    return result;
  }
  async function rows(signal){
    const result=await request({action:'shared-list'},signal);
    if(!Array.isArray(result.rows))throw new Error('Invalid shared timetable list.');
    if(!signal?.aborted&&alive.current)setCanPublish(result.canPublish===true);
    return result.rows;
  }
  async function readSnapshot(id,signal){
    const row=await request({action:'shared-read',id},signal);
    if(row.id!==id)throw new Error('Invalid shared timetable version.');
    return {id:row.id,payload:validateSnapshot(row.payload)};
  }
  function show(snapshot,id='',keepSelection=false,preserveDay=false){
    if(!alive.current)return;
    const value=validateSnapshot(snapshot);
    setData(value);setSelectedId(id);setLastCheck('');
    if(!keepSelection){setKind(value.scope.includes('teacher')?'teacher':'class');setEntity('');}
    else if(!value.scope.includes(view.current.kind)){setKind(value.scope[0]);setEntity('');}
    if(!preserveDay){const d=DAYS.find(x=>dateKey(dateAt(value.week.name,x))===todayKey());setDay(d||2);}
  }
  useEffect(()=>{
    alive.current=true;
    async function refresh(initial=false){
      if(operation.current||!alive.current||(!initial&&document.visibilityState!=='visible'))return;
      if(!owner||!supabase){setBusy('');setMessage(t('Chưa kết nối tài khoản Brian.','Brian account is not connected.'),true);return;}
      const ctl=new AbortController();operation.current=ctl;
      if(initial)setBusy('loading');
      try{
        const list=await rows(ctl.signal);if(ctl.signal.aborted)return;
        const currentView=view.current;
        // Follow newly published versions automatically only when the user
        // was viewing the newest version. Never interrupt historical browsing.
        const next=nextSharedVersion(list,currentView.history,currentView.selectedId);
        if(next&&next.id!==currentView.selectedId){
          const row=await readSnapshot(next.id,ctl.signal);
          if(ctl.signal.aborted)return;
          show(row.payload,row.id,!!currentView.data,currentView.data?.week.id===row.payload.week.id);
        }
        if(!ctl.signal.aborted){
          setHistory(list);
          setRefreshFailed(false);
        }
      }catch{if(!ctl.signal.aborted&&alive.current)setRefreshFailed(true);}
      finally{if(!ctl.signal.aborted&&alive.current){if(initial)setBusy('');if(operation.current===ctl)operation.current=null;}}
    }
    refresh(true);
    const interval=window.setInterval(()=>refresh(),30000);
    const visible=()=>{if(document.visibilityState==='visible')refresh();};
    window.addEventListener('focus',visible);document.addEventListener('visibilitychange',visible);
    return()=>{alive.current=false;window.clearInterval(interval);window.removeEventListener('focus',visible);document.removeEventListener('visibilitychange',visible);operation.current?.abort();operation.current=null;};
  },[owner]);
  async function verifyUser(){
    const {data:auth,error}=await supabase.auth.getUser();if(error||!auth?.user||auth.user.id!==owner)throw new Error(t('Phiên đăng nhập thay đổi. Vui lòng tải lại trang.','Your session changed. Reload the page.'));
    return auth.user;
  }
  async function saveSnapshot(snapshot,signal){
    await verifyUser();if(signal?.aborted)throw signal.reason;
    const list=await rows(signal),latest=list.find(r=>r.week_id===snapshot.week.id);
    let chosen=null,unchanged=false;
    if(latest){
      const row=await readSnapshot(latest.id,signal);
      if(fingerprint(row.payload)===fingerprint(snapshot)){chosen=row;unchanged=true;}
    }
    if(!chosen){
      if(signal?.aborted)throw signal.reason;
      const row=await request({action:'shared-publish',snapshot},signal);
      chosen={id:row.id,payload:snapshot};
    }
    if(signal?.aborted||!alive.current)return;
    show(chosen.payload,chosen.id,true);setLastCheck(snapshot.exportedAt);
    // The saved record is already confirmed; a history refresh failure must
    // not falsely say the sync itself failed.
    setHistory(prev=>[{id:chosen.id,week_id:chosen.payload.week.id,week_label:chosen.payload.week.name,exported_at:chosen.payload.exportedAt},...prev.filter(h=>h.id!==chosen.id)]);
    setRefreshFailed(false);setMessage(unchanged?t('Lịch chung đã mới nhất.','Shared timetable is current.'):t('Đã đồng bộ lịch chung cho tất cả giáo viên.','Shared timetable published to all teachers.'));
    try{const updated=await rows(signal);if(alive.current&&!signal?.aborted)setHistory(updated);}catch{/* keep confirmed row */}
  }
  async function sync(){
    if(!canPublish||busy||operation.current||!supabase||!owner)return;
    const ctl=new AbortController();operation.current=ctl;setBusy('sync');setProgress(null);setMessage('');setCollapsed(false);
    try{
      await verifyUser();
      const snapshot=await syncFromPek({request,signal:ctl.signal,onProgress:(done,total)=>{if(alive.current)setProgress({done,total});}});
      if(!ctl.signal.aborted){setBusy('saving');await saveSnapshot(snapshot,ctl.signal);}
    }catch(error){if(alive.current)setMessage(ctl.signal.aborted?t('Đã dừng. Không thay đổi bản lịch cũ.','Cancelled. Prior timetable kept.'):error.message||t('Đồng bộ thất bại, giữ bản cũ.','Sync failed; prior timetable kept.'),!ctl.signal.aborted);}
    finally{if(alive.current){operation.current=null;setBusy('');setProgress(null);}}
  }
  async function load(id){
    if(!id||busy||operation.current)return;
    const ctl=new AbortController();operation.current=ctl;setBusy('loading');setMessage('');
    try{const row=await readSnapshot(id,ctl.signal);if(!ctl.signal.aborted)show(row.payload,row.id,true);}
    catch{setMessage(t('Không thể mở bản lịch đã lưu.','Could not open saved timetable.'),true);}
    finally{if(alive.current){setBusy('');operation.current=null;}}
  }
  async function importBackup(event){
    const file=event.target.files?.[0];event.target.value='';if(!canPublish||!file||busy||operation.current)return;
    const ctl=new AbortController();operation.current=ctl;setBusy('saving');setMessage('');
    try{if(file.size>8000000)throw new Error('File vượt 8 MB.');const d=validateSnapshot(JSON.parse(await file.text()));await saveSnapshot(d,ctl.signal);}
    catch(error){setMessage(error.message,true);}
    finally{if(alive.current){setBusy('');operation.current=null;}}
  }
  const weekText=data?.week.name.split(/\s*-\s*Ngày áp dụng:/i)[0]||'';
  const first=data&&dateAt(data.week.name,2),last=data&&dateAt(data.week.name,7);
  const dateRange=first&&last?shortDate(first)+' – '+shortDate(last):'';
  const visibleDays=mode==='week'?DAYS:[day];
  return <section className={'pek-timetable'+(embedded?' is-dashboard':' is-full-page')} aria-label={t('Thời khóa biểu PEK','PEK timetable')}>
    {!embedded&&<a className="pek-back" href="#/dashboard">{t('← Bảng điều khiển','← Dashboard')}</a>}
    <header className="pek-timetable-heading">
      <div className="pek-title-group"><CalendarDays size={28} strokeWidth={1.9} aria-hidden="true"/><div>
        <h2>{t('Thời khóa biểu','Timetable')}</h2>
        <p>Pétrus Ký{data?' · '+data.week.name:''}</p>
      </div></div>
      <div className="pek-timetable-actions">
        {statusTime&&<span className="pek-updated" title={dateTime(statusTime,language)}><CheckCircle2 size={14} aria-hidden="true"/>{lastCheck?t('Đã kiểm tra','Checked'):t('Lịch chung','Shared')} {dateTime(statusTime,language)}</span>}
        {canPublish&&<button className="pek-sync" onClick={sync} disabled={!!busy||!owner||!supabase}><RefreshCw size={15} className={busy==='sync'?'pek-spinner':''} aria-hidden="true"/>{busy==='sync'?t('Đang đồng bộ','Syncing'):busy==='saving'?t('Đang lưu','Saving'):t('Đồng bộ','Sync')}</button>}
        <a className="pek-control" href={SOURCE} target="_blank" rel="noopener noreferrer" title={t('Mở nguồn PEK','Open PEK source')}>{t('Nguồn','Source')} <ExternalLink size={13} aria-hidden="true"/></a>
        <button className="pek-collapse" aria-expanded={!collapsed} aria-label={collapsed?t('Mở thời khóa biểu','Expand timetable'):t('Thu gọn thời khóa biểu','Collapse timetable')} onClick={()=>setCollapsed(v=>!v)}><ChevronDown size={16} style={{transform:collapsed?'rotate(-90deg)':undefined}} aria-hidden="true"/></button>
      </div>
    </header>
    {busy==='sync'&&<div className="pek-sync-progress" role="status"><span>{progress?t('Đang tải','Loading')+' '+progress.done+'/'+progress.total+' '+t('bảng','tables'):t('Đang kết nối PEK…','Connecting to PEK…')}</span>{progress&&<progress value={progress.done} max={progress.total}/>}<button onClick={()=>operation.current?.abort()}>{t('Dừng','Cancel')}</button></div>}
    {refreshFailed&&<p className="pek-timetable-notice is-error" role="status"><AlertCircle size={15} aria-hidden="true"/>{t('Chưa tải được lịch chung. Brian sẽ tự thử lại, giữ nguyên lịch đang xem.','Shared timetable unavailable. Brian will retry automatically and keep the displayed schedule.')}</p>}
    {notice&&<p className={'pek-timetable-notice'+(failed?' is-error':'')} role="status">{failed?<AlertCircle size={15} aria-hidden="true"/>:<CheckCircle2 size={15} aria-hidden="true"/>}{notice}</p>}
    {!collapsed&&<>
      {data?<><div className="pek-timetable-toolbar">
        <div className="pek-filters"><select aria-label={t('Xem theo','View by')} value={kind} onChange={e=>{setKind(e.target.value);setEntity('');}}>{data.scope.map(k=><option key={k} value={k}>{k==='teacher'?t('Theo giáo viên','By teacher'):t('Theo lớp','By class')}</option>)}</select>
        <select aria-label={kind==='teacher'?t('Giáo viên','Teacher'):t('Lớp học','Class')} value={current?.id||''} onChange={e=>setEntity(e.target.value)}>{entities.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select></div>
        <div className="pek-segments" aria-label={t('Chế độ hiển thị','View mode')}><button aria-pressed={mode==='day'} onClick={()=>setMode('day')}>{t('Ngày','Day')}</button><button aria-pressed={mode==='week'} onClick={()=>setMode('week')}>{t('Cả tuần','Week')}</button></div>
        <div className="pek-week-nav"><button aria-label={t('Tuần trước đã lưu','Previous saved week')} disabled={!!busy||weekIndex<0||weekIndex>=weeks.length-1} onClick={()=>load(weeks[weekIndex+1]?.id)}><ChevronLeft size={15}/></button><span title={data.week.name}>{weekText}{dateRange?' ('+dateRange+')':''}</span><button aria-label={t('Tuần sau đã lưu','Next saved week')} disabled={!!busy||weekIndex<=0} onClick={()=>load(weeks[weekIndex-1]?.id)}><ChevronRight size={15}/></button></div>
      </div>
      <nav className="pek-day-tabs" aria-label={t('Ngày trong tuần','Days of the week')}>{DAYS.map(d=><button key={d} className={(mode==='day'?day===d:todayDay===d)?'is-active':''} aria-current={todayDay===d?'date':undefined} aria-pressed={mode==='day'?day===d:undefined} onClick={()=>{setDay(d);setMode('day');}}>{vi?'T'+d:['Mon','Tue','Wed','Thu','Fri','Sat'][d-2]} {dateAt(data.week.name,d)?.getUTCDate()||''}</button>)}</nav>
      <div className={'pek-timetable-grid'+(mode==='day'?' is-day':'')}>{visibleDays.map(d=><article key={d} className={'pek-day'+(todayDay===d?' is-today':'')}>
        <h3><CalendarDays size={16} strokeWidth={1.9} aria-hidden="true"/>{vi?'T'+d:['Mon','Tue','Wed','Thu','Fri','Sat'][d-2]}{dateAt(data.week.name,d)?' · '+shortDate(dateAt(data.week.name,d)):''}</h3>
        {['S','C'].map(session=><section key={session} className="pek-session"><h4>{session==='S'?t('Sáng','Morning'):t('Chiều','Afternoon')}</h4>
          {displayPeriods(slots,session).map(period=>{const slot=lookup.get(d+':'+session+':'+period),names=slot?teachersFor(data,slot):[];return <div className="pek-period" key={period}><span>{period}</span><div className={'pek-cell '+(slot&&!slot.empty?'tone-'+recordColor(slot):'is-empty')}>{slot&&!slot.empty?<><strong>{slot.raw}</strong>{names.length>0&&<small>{names.join(' · ')}</small>}</>:<span>—</span>}</div></div>;})}
        </section>)}
      </article>)}</div>
      </>:<div className="pek-timetable-empty"><CalendarCheck size={30} aria-hidden="true"/><strong>{busy==='loading'?t('Đang tải lịch đã lưu…','Loading saved timetable…'):t('Chưa có thời khóa biểu','No timetable yet')}</strong>{busy!=='loading'&&<span>{canPublish?t('Bấm Đồng bộ để cập nhật lịch chung từ PEK.','Click Sync to publish the shared timetable from PEK.'):t('Lịch sẽ tự hiển thị khi Admin hoặc tổ trưởng đồng bộ.','The timetable will appear automatically after an admin or department leader syncs.')}</span>}</div>}
      {history.length>1&&<details className="pek-history"><summary>{t('Lịch sử các bản đã lưu','Saved versions')}</summary><select aria-label={t('Chọn bản lịch đã lưu','Select a saved version')} value={selectedId} onChange={e=>load(e.target.value)} disabled={!!busy}><option value="">{t('Chọn phiên bản','Select a version')}</option>{history.map(h=><option key={h.id} value={h.id}>{h.week_label} · {dateTime(h.exported_at,language)}</option>)}</select></details>}
      {!embedded&&canPublish&&<details className="pek-history"><summary>{t('Nhập bản sao lưu JSON (tùy chọn)','Import JSON backup (optional)')}</summary><button disabled={!!busy} onClick={()=>input.current?.click()}>{t('Chọn và lưu file JSON','Choose and save JSON')}</button><input type="file" accept=".json,application/json" hidden ref={input} onChange={importBackup}/></details>}
    </>}
  </section>;
}

