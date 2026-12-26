import React,{useEffect,useMemo,useRef,useState} from 'react';
import {CalendarDays,CalendarCheck,RefreshCw,ChevronLeft,ChevronRight,ChevronDown,ExternalLink,CheckCircle2,AlertCircle} from 'lucide-react';
import {supabase} from '../../utils/supabase.js';
import {sessionForRequest} from '../../utils/sessionForRequest.mjs';
import {validateSnapshot,slotsFor,SOURCE} from './model.mjs';
import {syncFromPek,fingerprint,dateAt,dateKey,todayKey,preferredEntity,sharedHistoryOrder,nextSharedVersion,currentSharedVersion,defaultSharedVersion} from './syncClient.mjs';
import {createSharedCache,indexedSnapshotStorage} from './sharedCache.mjs';
import './timetable.css';
import '../../components/GlobalTimetableApprovedLight.css';
import WeekFocus from './WeekFocus.jsx';

const DAYS=[2,3,4,5,6,7];
const dateTime=(v,language)=>new Date(v).toLocaleString(language==='vi'?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',year:'numeric',hour:'2-digit',minute:'2-digit',timeZone:'Asia/Ho_Chi_Minh'});
const historyOrder=sharedHistoryOrder;
const sharedCache=createSharedCache({storage:indexedSnapshotStorage,validate:validateSnapshot});
let cacheOwner=null;
let sharedChannel=null;
try{
  if(typeof BroadcastChannel!=='undefined'){
    sharedChannel=new BroadcastChannel('brian-tkb-v3');
    sharedChannel.onmessage=({data})=>{
      // Cross-tab signals never authorize access or contain snapshot data.
      // Catalog refresh retains the existing authenticated checks.
      if(data?.type==='catalog-changed'&&data.owner===cacheOwner)sharedCache.invalidate(cacheOwner);
      if(data?.type==='session-changed')Promise.resolve(sharedCache.clear()).catch(()=>{});
    };
  }
}catch{/* Unsupported/private browser mode retains prior cache behavior. */}
const notifyCache=message=>{try{sharedChannel?.postMessage(message);}catch{/* optional */}};
supabase?.auth.onAuthStateChange((event,session)=>{
  const next=session?.user?.id||null;
  if(event==='SIGNED_OUT'||(cacheOwner&&cacheOwner!==next)) {
    Promise.resolve(sharedCache.clear()).catch(()=>{});
    notifyCache({type:'session-changed'});
  }
  cacheOwner=next;
});

export default function TimetablePage(props){
  // A different account gets a fresh state tree; never reveal the previous
  // account's selected timetable during an authentication change.
  return <TimetablePanel key={props.currentUser?.id||'signed-out'} {...props}/>;
}
function TimetablePanel({currentUser,language='vi',embedded=false,modal=false}){
  const vi=language==='vi',t=(a,b)=>vi?a:b,owner=currentUser?.id;
  const [data,setData]=useState(null),[kind,setKind]=useState('teacher'),[entity,setEntity]=useState(''),[mode,setMode]=useState('week'),[day,setDay]=useState(2);
  const [history,setHistory]=useState([]),[selectedId,setSelectedId]=useState(''),[busy,setBusy]=useState('loading'),[progress,setProgress]=useState(null),[notice,setNotice]=useState(''),[failed,setFailed]=useState(false),[collapsed,setCollapsed]=useState(false),[lastCheck,setLastCheck]=useState('');
  const [canPublish,setCanPublish]=useState(false),[refreshFailed,setRefreshFailed]=useState(false);
  const input=useRef(null),operation=useRef(null),alive=useRef(false),view=useRef({});
  view.current={data,history,selectedId,kind,day};
  const today=todayKey();
  const entities=useMemo(()=>kind==='team'?(data?.teams||[]):(data?.entities.filter(e=>e.kind===kind)||[]),[data,kind]);
  const current=entities.find(e=>e.id===entity)||entities.find(e=>e.id===preferredEntity(entities,currentUser))||entities[0];
  const slots=useMemo(()=>data&&current&&kind!=='team'?slotsFor(data,kind,current.id):[],[data,kind,current?.id]);
  const todayDay=data?DAYS.find(d=>dateKey(dateAt(data.week.name,d))===today):null;
  const weeks=useMemo(()=>{
    const map=new Map();for(const row of [...history].sort(historyOrder))if(!map.has(row.week_id))map.set(row.week_id,row);
    return Array.from(map.values());
  },[history]);
  const modalWeekLabel=label=>{
    const first=dateAt(label,2),last=dateAt(label,7);
    const fmt=date=>date.toLocaleDateString(vi?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'UTC'});
    return first&&last?fmt(first)+' – '+fmt(last):label;
  };
  const currentWeek=currentSharedVersion(weeks,today);
  const weekIndex=weeks.findIndex(r=>r.week_id===data?.week.id);
  const statusTime=lastCheck||data?.exportedAt;
  const setMessage=(text,isError=false)=>{if(alive.current){setNotice(text);setFailed(isError);}};
  async function request(body,signal){
    const session=await sessionForRequest(supabase.auth,{owner});
    if(!session)throw new Error(t('Phiên đăng nhập đã hết hạn.','Session expired.'));
    const res=await fetch('/api/gateway?handler=pek-timetable-sync',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.access_token},body:JSON.stringify(body),signal,cache:'no-store'});
    const result=await res.json().catch(()=>null);
    if(res.status===401)throw new Error(t('Phiên đăng nhập đã hết hạn. Vui lòng đăng nhập lại.','Session expired. Please sign in again.'));
    if(!res.ok||!result)throw new Error(result?.error||t('Không thể kết nối Brian.','Could not connect to Brian.'));
    return result;
  }
  async function rows(signal,force=false){
    const result=await sharedCache.list(owner,request,signal,{force});
    if(!signal?.aborted&&alive.current)setCanPublish(result.canPublish===true);
    return result.rows;
  }
  async function readSnapshot(id,signal){
    return sharedCache.read(owner,id,request,signal);
  }
  function show(snapshot,id='',keepSelection=false,preserveDay=false){
    if(!alive.current)return;
    const value=validateSnapshot(snapshot);
    setData(value);setSelectedId(id);setLastCheck('');
    if(!keepSelection){setKind(value.scope.includes('teacher')?'teacher':'class');setEntity('');}
    else if(!value.scope.includes(view.current.kind)&&!(view.current.kind==='team'&&value.teamsComplete===true)){setKind(value.scope[0]);setEntity('');}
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
        const next=!currentView.selectedId?defaultSharedVersion(list,todayKey()):nextSharedVersion(list,currentView.history,currentView.selectedId);
        if(next&&next.id!==currentView.selectedId){
          const row=await readSnapshot(next.id,ctl.signal);
          if(ctl.signal.aborted)return;
          show(row.payload,row.id,!!currentView.data,currentView.data?.week.id===row.payload.week.id);
        }
        if(!ctl.signal.aborted){
          if(!next){setData(null);setSelectedId('');}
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
  async function saveSnapshot(snapshot,signal,{quiet=false}={}){
    await verifyUser();if(signal?.aborted)throw signal.reason;
    const list=await rows(signal,true),latest=list.find(r=>r.week_id===snapshot.week.id);
    let chosen=null,unchanged=false;
    if(latest){
      const row=await readSnapshot(latest.id,signal);
      if(fingerprint(row.payload)===fingerprint(snapshot)){chosen=row;unchanged=true;}
    }
    if(!chosen){
      if(signal?.aborted)throw signal.reason;
      const row=await request({action:'shared-publish',snapshot},signal);
      chosen={id:row.id,payload:snapshot};
      sharedCache.invalidate(owner);
      notifyCache({type:'catalog-changed',owner});
    }
    if(signal?.aborted||!alive.current)return;
    if(!quiet){show(chosen.payload,chosen.id,true);setLastCheck(snapshot.exportedAt);}
    // The saved record is already confirmed; a history refresh failure must
    // not falsely say the sync itself failed.
    setHistory(prev=>[{id:chosen.id,week_id:chosen.payload.week.id,week_label:chosen.payload.week.name,exported_at:chosen.payload.exportedAt,teams_complete:chosen.payload.teamsComplete===true},...prev.filter(h=>h.id!==chosen.id)]);
    setRefreshFailed(false);if(!quiet)setMessage(unchanged?t('Lịch chung đã mới nhất.','Shared timetable is current.'):t('Đã đồng bộ lịch chung cho tất cả giáo viên.','Shared timetable published to all teachers.'));
    try{const updated=await rows(signal,true);if(alive.current&&!signal?.aborted)setHistory(updated);}catch{/* keep confirmed row */}
  }
  async function sync(){
    if(!canPublish||busy||operation.current||!supabase||!owner)return;
    const ctl=new AbortController();operation.current=ctl;setBusy('sync');setProgress(null);setMessage('');setCollapsed(false);
    try{
      await verifyUser();
      const snapshot=await syncFromPek({request,signal:ctl.signal,includeTeams:true,onProgress:(done,total)=>{if(alive.current)setProgress({done,total});}});
      if(!ctl.signal.aborted){setBusy('saving');await saveSnapshot(snapshot,ctl.signal);}
    }catch(error){if(alive.current)setMessage(ctl.signal.aborted?t('Đã dừng. Không thay đổi bản lịch cũ.','Cancelled. Prior timetable kept.'):error.message||t('Đồng bộ thất bại, giữ bản cũ.','Sync failed; prior timetable kept.'),!ctl.signal.aborted);}
    finally{if(alive.current){operation.current=null;setBusy('');setProgress(null);}}
  }
  async function archive(){
    if(!canPublish||busy||operation.current||!owner)return;
    const ctl=new AbortController();operation.current=ctl;setBusy('archive');setProgress(null);setMessage('');setCollapsed(false);
    let completed=0,pending=[];
    const initialView=view.current;
    try{
      await verifyUser();
      const {weeks:published}=await request({action:'published-weeks'},ctl.signal);
      if(!Array.isArray(published)||!published.length)throw new Error('Danh sách tuần PEK chưa hợp lệ.');
      const list=await rows(ctl.signal,true);
      pending=published.filter(w=>list.find(r=>r.week_id===w.id)?.teams_complete!==true);
      const errors=[];
      for(const w of pending){
        if(ctl.signal.aborted)throw ctl.signal.reason;
        try{
          setProgress({done:0,total:1,week:completed+errors.length+1,weekCount:pending.length,label:w.name});
          const snapshot=await syncFromPek({request,signal:ctl.signal,weekId:w.id,includeTeams:true,onProgress:(done,total)=>{if(alive.current)setProgress({done,total,week:completed+errors.length+1,weekCount:pending.length,label:w.name});}});
          await saveSnapshot(snapshot,ctl.signal,{quiet:true});
          completed++;
        }catch(error){
          if(ctl.signal.aborted||/403|401|429|hết hạn|session expired/i.test(error.message))throw error;
          errors.push(w.name);
        }
      }
      const updated=await rows(ctl.signal,true);setHistory(updated);
      const next=nextSharedVersion(updated,initialView.history,initialView.selectedId);
      if(next&&next.id!==view.current.selectedId){const row=await readSnapshot(next.id,ctl.signal);show(row.payload,row.id,true);}
      setMessage(errors.length?t('Đã nhập '+completed+' tuần; chưa nhập được: '+errors.join('; '),'Imported '+completed+' weeks; failed: '+errors.join('; ')):t('Đã nhập '+completed+' tuần còn thiếu.','Imported '+completed+' missing weeks.'),errors.length>0);
    }catch(error){setMessage(t('Đã lưu '+completed+' tuần. ','Saved '+completed+' weeks. ')+(ctl.signal.aborted?t('Đã dừng.','Cancelled.'):error.message),!ctl.signal.aborted);}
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
  return <section className={'pek-timetable'+(embedded?(modal?' is-dashboard':' is-dashboard is-huong-giang'):' is-full-page')} aria-label={t('Thời khóa biểu PEK','PEK timetable')}>
    {!embedded&&<a className="pek-back" href="#/dashboard">{t('← Bảng điều khiển','← Dashboard')}</a>}
    <header className="pek-timetable-heading">
      <div className="pek-title-group"><CalendarDays size={28} strokeWidth={1.9} aria-hidden="true"/><div>
        <h2>{t('Thời khóa biểu','Timetable')}</h2>
        <p>Pétrus Ký{data?' · '+data.week.name:''}</p>
      </div></div>
      <div className="pek-timetable-actions">
        {statusTime&&<span className="pek-updated" title={dateTime(statusTime,language)}><CheckCircle2 size={14} aria-hidden="true"/>{lastCheck?t('Đã kiểm tra','Checked'):t('Lịch chung','Shared')} {dateTime(statusTime,language)}</span>}
        {canPublish&&<button className="pek-control" onClick={archive} disabled={!!busy}>{t('Nhập tuần còn thiếu','Import missing weeks')}</button>}
        {canPublish&&<button className="pek-sync" onClick={sync} disabled={!!busy||!owner||!supabase}><RefreshCw size={15} className={busy==='sync'?'pek-spinner':''} aria-hidden="true"/>{busy==='sync'?t('Đang đồng bộ','Syncing'):busy==='saving'?t('Đang lưu','Saving'):t('Đồng bộ','Sync')}</button>}
        <a className="pek-control" href={SOURCE} target="_blank" rel="noopener noreferrer" title={t('Mở nguồn PEK','Open PEK source')}>{t('Nguồn','Source')} <ExternalLink size={13} aria-hidden="true"/></a>
        <button className="pek-collapse" aria-expanded={!collapsed} aria-label={collapsed?t('Mở thời khóa biểu','Expand timetable'):t('Thu gọn thời khóa biểu','Collapse timetable')} onClick={()=>setCollapsed(v=>!v)}><ChevronDown size={16} style={{transform:collapsed?'rotate(-90deg)':undefined}} aria-hidden="true"/></button>
      </div>
    </header>
    {(busy==='sync'||busy==='archive')&&<div className="pek-sync-progress" role="status"><span>{progress?.week&&(`[${progress.week}/${progress.weekCount}] ${progress.label} · `)}{progress?t('Đang tải','Loading')+' '+progress.done+'/'+progress.total+' '+t('bảng','tables'):t('Đang kết nối PEK…','Connecting to PEK…')}</span>{progress&&<progress value={progress.done} max={progress.total}/>}<button onClick={()=>operation.current?.abort()}>{t('Dừng','Cancel')}</button></div>}
    {refreshFailed&&<p className="pek-timetable-notice is-error" role="status"><AlertCircle size={15} aria-hidden="true"/>{t('Chưa tải được lịch chung. Brian sẽ tự thử lại, giữ nguyên lịch đang xem.','Shared timetable unavailable. Brian will retry automatically and keep the displayed schedule.')}</p>}
    {notice&&<p className={'pek-timetable-notice'+(failed?' is-error':'')} role="status">{failed?<AlertCircle size={15} aria-hidden="true"/>:<CheckCircle2 size={15} aria-hidden="true"/>}{notice}</p>}
    {!collapsed&&<>
      {data?<><div className="pek-timetable-toolbar">
        <div className="pek-filters"><select aria-label={t('Xem theo','View by')} value={kind} onChange={e=>{setKind(e.target.value);setEntity('');}}>{[...data.scope,...(data.teamsComplete===true?['team']:[])].map(k=><option key={k} value={k}>{k==='teacher'?t('Theo giáo viên','By teacher'):k==='team'?t('Theo tổ','By department'):t('Theo lớp','By class')}</option>)}</select>
        <select aria-label={kind==='teacher'?t('Giáo viên','Teacher'):kind==='team'?t('Tổ chuyên môn','Department'):t('Lớp học','Class')} value={current?.id||''} onChange={e=>setEntity(e.target.value)}>{entities.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select></div>
        <div className="pek-segments" aria-label={t('Chế độ hiển thị','View mode')}><button aria-pressed={mode==='day'} onClick={()=>setMode('day')}>{t('Ngày','Day')}</button><button aria-pressed={mode==='week'} onClick={()=>setMode('week')}>{t('Cả tuần','Week')}</button></div>
        <div className="pek-week-nav"><button aria-label={t('Tuần trước đã lưu','Previous saved week')} disabled={!!busy||weekIndex<0||weekIndex>=weeks.length-1} onClick={()=>load(weeks[weekIndex+1]?.id)}><ChevronLeft size={15}/></button><select aria-label={t('Chọn tuần','Select week')} value={weeks[weekIndex]?.id||''} title={data.week.name} disabled={!!busy} onChange={e=>load(e.target.value)}>{weeks.map(w=><option key={w.id} value={w.id}>{embedded?modalWeekLabel(w.week_label):w.week_label}</option>)}</select><button aria-label={t('Tuần sau đã lưu','Next saved week')} disabled={!!busy||weekIndex<=0} onClick={()=>load(weeks[weekIndex-1]?.id)}><ChevronRight size={15}/></button></div>
      </div>
      <div className="pek-current-week"><button type="button" className="pek-control" disabled={!!busy||!currentWeek} title={!currentWeek?t('Chưa có lịch tuần hiện tại','Current week has not been saved'):undefined} onClick={()=>{if(currentWeek?.id===selectedId){const d=DAYS.find(d=>dateKey(dateAt(data.week.name,d))===today);if(d)setDay(d);}else load(currentWeek?.id);}}><CalendarCheck size={14} aria-hidden="true"/>{t('Hôm nay','Today')}</button>{!todayDay&&<span>{currentWeek?t('Đang xem tuần khác','Viewing a different week'):t('Chưa có lịch tuần hiện tại','Current week not saved')}</span>}</div>
      <WeekFocus key={kind+'-'+current?.id+'-'+data.week.id} data={data} kind={kind} current={current} slots={slots} mode={mode} day={day} setDay={setDay} todayDay={todayDay} language={language} modal={embedded}/>
      </>:<div className="pek-timetable-empty"><CalendarCheck size={30} aria-hidden="true"/><strong>{busy==='loading'?t('Đang tải lịch đã lưu…','Loading saved timetable…'):t('Chưa có thời khóa biểu','No timetable yet')}</strong>{busy!=='loading'&&<span>{canPublish?t('Bấm Đồng bộ để cập nhật lịch chung từ PEK.','Click Sync to publish the shared timetable from PEK.'):t('Lịch sẽ tự hiển thị khi Admin hoặc tổ trưởng đồng bộ.','The timetable will appear automatically after an admin or department leader syncs.')}</span>}</div>}
      {history.length>1&&<details className="pek-history"><summary>{t('Lịch sử các bản đã lưu','Saved versions')}</summary><select aria-label={t('Chọn bản lịch đã lưu','Select a saved version')} value={selectedId} onChange={e=>load(e.target.value)} disabled={!!busy}><option value="">{t('Chọn phiên bản','Select a version')}</option>{history.map(h=><option key={h.id} value={h.id}>{h.week_label} · {dateTime(h.exported_at,language)}</option>)}</select></details>}
      {!embedded&&canPublish&&<details className="pek-history"><summary>{t('Nhập bản sao lưu JSON (tùy chọn)','Import JSON backup (optional)')}</summary><button disabled={!!busy} onClick={()=>input.current?.click()}>{t('Chọn và lưu file JSON','Choose and save JSON')}</button><input type="file" accept=".json,application/json" hidden ref={input} onChange={importBackup}/></details>}
    </>}
  </section>;
}




