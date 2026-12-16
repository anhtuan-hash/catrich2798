import React,{useState,useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {PracticeRunner} from './GlobalWeeklyPracticeBridge.jsx';
import {createWeeklyPractice,listPublicWeeklyPractices,listManagedWeeklyPractices,getWeeklyPracticeAvailability,readWeeklyPracticeProgress,updateWeeklyPracticeStatus,validateWeeklyPracticeFile,publishDailyPracticeGroup,loadDailyWeekSummary,loadOwnDailyWeekStatus,removePublishedWeeklyPractice} from '../utils/weeklyPractice.js';
import {supabase,invalidateSupabaseReadCacheForTable} from '../utils/supabase.js';
import {isDepartmentLeaderRole} from '../utils/roles.js';
import './WeeklyDailyStudio.css';
import WeeklyDailyFastImport from './WeeklyDailyFastImport.jsx';
import {parseDailyFilename} from '../utils/weeklyDailyImport.js';
import {publishedScope} from '../utils/weeklyPublishedCleanup.js';
const DAYS=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu'];
const YEAR='2026-2027';
const sameWeek=(a,b)=>a.grade===b.grade&&a.school_year===b.school_year&&a.week_key===b.week_key;
function monday(term,week){
  const start=term===1?'2026-07-20':week<=7?'2026-12-14':'2027-02-15';
  const d=new Date(start+'T00:00:00+07:00');d.setUTCDate(d.getUTCDate()+7*(week-(term===2&&week>7?8:1)));return d;
}
function Panel({title,children,close}){return createPortal(<div className="wd-backdrop" data-guest-allow="public-weekly-practice"><section className="wd-panel" role="dialog" aria-modal="true" aria-label={title}><header><div><small>WEEKLY PRACTICE STUDIO</small><h2>{title}</h2></div><button type="button" onClick={close} aria-label="Đóng">×</button></header>{children}</section></div>,document.body);}
function Manager({close}){
  const [tab,setTab]=useState('quick');
  const [importBusy,setImportBusy]=useState(false);
  const [scoreMode,setScoreMode]=useState('scored');
  const [summary,setSummary]=useState(null);
  const [cleanupScope,setCleanupScope]=useState('week');
  const [cleanupProgress,setCleanupProgress]=useState(null);
  const [grade,setGrade]=useState('10'),[term,setTerm]=useState(2),[week,setWeek]=useState(1),[schedule,setSchedule]=useState(true),[files,setFiles]=useState(Array(5).fill(null)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[items,setItems]=useState([]);
  const lock=useRef(false),key='SY26-HK'+term+'-W'+String(week).padStart(2,'0');
  const match=i=>sameWeek(i,{grade,school_year:YEAR,week_key:key})&&i.day_index!=null;
  const selected=items.filter(match);
  const cleanupTargets=publishedScope(items,cleanupScope,grade,YEAR,key);
  const currentScoreMode=selected[0]?.result_mode||scoreMode;
  useEffect(()=>{setSummary(null);},[key,grade]);
  async function refresh(){try{setItems(await listManagedWeeklyPractices());}catch(e){setMessage(e.message);}}
  useEffect(()=>{refresh();},[]);
  async function save(e){
    e.preventDefault();if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
    try{
      const saved=(await listManagedWeeklyPractices()).filter(match);
      if(saved.some(i=>i.status!=='draft'))throw Error('Tuần đã có bài công bố hoặc bảo trì. Dùng danh sách quản lí bên dưới.');
      for(let i=0;i<5;i++){if(saved.some(x=>x.day_index===i+1))continue;const file=files[i];validateWeeklyPracticeFile(file);if(currentScoreMode==='scored'&&!/BrianWeeklyPractice\s*\.\s*complete\s*\(/.test(await file.text()))throw Error(DAYS[i]+': HTML chưa có giao thức thu kết quả BrianWeeklyPractice.');}
      const {data,error}=await supabase.auth.getUser();if(error||!data?.user?.id)throw Error('Phiên đăng nhập hết hạn.');
      for(let i=0;i<5;i++){
        if(saved.some(x=>x.day_index===i+1))continue;
        const date=monday(term,week);date.setUTCDate(date.getUTCDate()+i);setMessage('Đang lưu '+DAYS[i]+' lên Google Drive…');
        saved.push(await createWeeklyPractice({form:{title:'Term '+term+' | Grade '+grade+' | Week '+String(week).padStart(2,'0')+' | Day '+(i+1),week_key:key,school_year:YEAR,grade,day_index:i+1,result_mode:currentScoreMode,category:'HTML tương tác',duration_minutes:45,opens_at:schedule?date.toISOString():new Date().toISOString(),status:'draft',collect_results:true,allow_retake:false,max_attempts:1,show_answers:true,is_featured:true},file:files[i],currentUser:data.user}));
      }
      if(saved.length!==5||new Set(saved.map(i=>i.day_index)).size!==5)throw Error('Chưa đủ năm ngày.');
      const published=await publishDailyPracticeGroup(saved);
      setFiles(Array(5).fill(null));setMessage('Đã công bố đủ 5 bài độc lập, lưu trên Google Drive.'+(published.folderWarnings?' Một số thư mục Drive chưa được cập nhật; file vẫn được giữ.':''));
      window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));await refresh();
    }catch(e){setMessage(e.message||'Không thể lưu. Các file đã tải được giữ dưới dạng nháp.');await refresh();}
    finally{lock.current=false;setBusy(false);}
  }
  async function status(item,next){if(lock.current)return;lock.current=true;setBusy(true);try{await updateWeeklyPracticeStatus(item,next);await refresh();window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));}catch(e){setMessage(e.message);}finally{lock.current=false;setBusy(false);}}
  async function clearPublished(){
    if(lock.current)return;
    const scope=cleanupScope;
    lock.current=true;setBusy(true);setMessage('');setCleanupProgress(null);
    try{
      const fresh=await listManagedWeeklyPractices();
      const targets=publishedScope(fresh,scope,grade,YEAR,key);
      if(!targets.length){setMessage('Không có bài đã công bố trong phạm vi này.');return;}
      const scopeLabel=scope==='all'?'TOÀN BỘ CÁC KHỐI VÀ HỌC KỲ':scope==='grade'?'Khối '+grade+' · '+YEAR:'Khối '+grade+' · '+key;
      if(!window.confirm('Xóa khỏi công bố '+targets.length+' bài trong phạm vi '+scopeLabel+'?\n\nBài có kết quả hoặc phiên làm bài sẽ được lưu trữ để bảo toàn dữ liệu. Bài còn lại sẽ bị xóa khỏi hệ thống và chuyển file Drive vào thùng rác.'))return;
      if(scope==='all'&&window.prompt('Nhập XÓA TẤT CẢ để xác nhận phạm vi toàn hệ thống.')!=='XÓA TẤT CẢ')return;
      let removed=0,archived=0,failed=0,driveWarnings=0,skipped=0;
      const errors=[];
      for(let j=0;j<targets.length;j++){
        const item=targets[j];setCleanupProgress({done:j,total:targets.length});
        try{
          const result=await removePublishedWeeklyPractice(item);
          if(result.outcome==='deleted')removed++;
          else if(result.outcome==='archived')archived++;
          else if(result.outcome==='skipped')skipped++;
          else throw Error('Không nhận được trạng thái xử lí.');
          if(result.driveWarning){driveWarnings++;errors.push(item.file_name+': '+result.driveWarning);}
        }catch(e){failed++;errors.push(item.file_name+': '+(e?.message||'Không thể xử lí'));}
        setCleanupProgress({done:j+1,total:targets.length});
      }
      setMessage('Đã xóa '+removed+' · lưu trữ bảo toàn dữ liệu '+archived+' · bỏ qua '+skipped+' · lỗi '+failed+' · cảnh báo Drive '+driveWarnings+(errors.length?'\n'+errors.join('\n'):''));
      setSummary(null);await refresh();window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));
    }catch(e){setMessage(e?.message||'Không thể kiểm tra danh sách công bố.');}
    finally{lock.current=false;setBusy(false);}
  }
  const clear=()=>setFiles(Array(5).fill(null));
  return <Panel title="Giao bài theo tuần" close={()=>{if(!busy&&!importBusy)close();}}><nav className="wd-manager-tabs"><button type="button" aria-pressed={tab==='quick'} disabled={busy||importBusy} onClick={()=>setTab('quick')}>Import nhanh · 50 file</button><button type="button" aria-pressed={tab==='manual'} disabled={busy||importBusy} onClick={()=>setTab('manual')}>Giao 5 bài theo tuần</button><button type="button" aria-pressed={tab==='manage'} disabled={busy||importBusy} onClick={()=>setTab('manage')}>Quản lí và thống kê</button></nav>{tab==='quick'&&<WeeklyDailyFastImport onChanged={refresh} onBusy={setImportBusy}/>}<div hidden={tab!=='manual'}><form onSubmit={save}><div className="wd-controls"><label>Khối<select disabled={busy} value={grade} onChange={e=>{setGrade(e.target.value);clear();}}>{[10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Học kỳ<select disabled={busy} value={term} onChange={e=>{setTerm(+e.target.value);clear();}}><option value={1}>I</option><option value={2}>II</option></select></label><label>Tuần<select disabled={busy} value={week} onChange={e=>{setWeek(+e.target.value);clear();}}>{Array.from({length:21},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label></div><label className="wd-schedule-option"><input type="checkbox" checked={schedule} disabled={busy} onChange={e=>setSchedule(e.target.checked)}/> Mở từng ngày từ thứ Hai đến thứ Sáu (giờ Việt Nam)</label><label className="wd-score-option">Kiểu thu kết quả<select value={currentScoreMode} disabled={busy||selected.length>0} onChange={e=>setScoreMode(e.target.value)}><option value="confirmation">Xác nhận hoàn thành (HTML bất kỳ)</option><option value="scored">Thu điểm và câu trả lời (HTML tích hợp)</option></select></label><div className="wd-days">{DAYS.map((d,i)=>{const existing=selected.find(x=>x.day_index===i+1);return <label key={key+grade+i} className="wd-day"><b>{d} · Day {i+1}</b>{existing?<span>{existing.file_name} · {existing.status}</span>:<input type="file" accept=".html,.htm,text/html" disabled={busy} required onChange={e=>setFiles(prev=>prev.map((f,j)=>i===j?e.target.files[0]:f))}/>}</label>;})}</div><p>Mỗi ngày có tiến độ và bài nộp độc lập; điểm số tùy kiểu thu kết quả.</p><button className="wd-primary" disabled={busy||selected.some(i=>i.status!=='draft')}>{busy?'Đang xử lí…':'Tải lên và công bố 5 bài'}</button></form></div>{message&&<p className="wd-cleanup-message" role="status">{message}</p>}{tab==='manage'&&<><div className="wd-controls"><label>Khối<select value={grade} disabled={busy} onChange={e=>setGrade(e.target.value)}>{[10,11,12].map(g=><option key={g}>{g}</option>)}</select></label><label>Học kỳ<select value={term} disabled={busy} onChange={e=>setTerm(+e.target.value)}><option value={1}>I</option><option value={2}>II</option></select></label><label>Tuần<select value={week} disabled={busy} onChange={e=>setWeek(+e.target.value)}>{Array.from({length:21},(_,j)=><option key={j+1}>{j+1}</option>)}</select></label></div><h3>Thống kê tuần</h3><button type="button" disabled={busy||selected.length===0} onClick={async()=>{try{setSummary(await loadDailyWeekSummary(grade,YEAR,key));}catch(e){setMessage(e.message);}}}>Xem thống kê 5 ngày</button>{summary&&<div className="wd-library">{summary.map(x=><article key={x.day_index}><span>{DAYS[x.day_index-1]}<small>{x.submitted_count}/{x.roster_count} đã nộp · {x.started_count} đã bắt đầu · {x.scored_count} có điểm</small></span><b>{x.average_score_10==null?'—':Number(x.average_score_10).toFixed(1)+'/10'}</b></article>)}</div>}<div className="wd-cleanup"><div><h3>Xóa sạch bài đã công bố</h3><small>Bảo toàn kết quả và phiên làm bài đã ghi nhận.</small></div><label>Phạm vi<select value={cleanupScope} disabled={busy} onChange={e=>{setCleanupScope(e.target.value);setCleanupProgress(null);}}><option value="week">Khối, học kỳ và tuần đang chọn</option><option value="grade">Toàn bộ khối đang chọn</option><option value="all">Tất cả khối và học kỳ</option></select></label><button type="button" className="wd-danger" disabled={busy||!cleanupTargets.length} onClick={clearPublished}>{busy&&cleanupProgress?cleanupProgress.done+'/'+cleanupProgress.total:'Xóa sạch · '+cleanupTargets.length+' bài'}</button>{cleanupProgress&&<progress max={cleanupProgress.total} value={cleanupProgress.done}/>}</div><h3>Quản lí bài hiện có</h3><div className="wd-library">{items.filter(i=>String(i.grade)===String(grade)&&i.school_year===YEAR&&i.week_key===key).map(i=><article key={i.id}><span>{i.title}<small>{i.day_index==null?'Bài tuần cũ':'Ngày '+i.day_index} · {i.status}</small></span><button disabled={busy} onClick={()=>status(i,i.status==='published'?'draft':'published')}>{i.status==='published'?'Ẩn':'Công bố'}</button><button disabled={busy} onClick={()=>status(i,'maintenance')}>Bảo trì</button><button disabled={busy} onClick={()=>status(i,'archived')}>Lưu trữ</button></article>)}</div></>}</Panel>;
}
export default function WeeklyDailyStudio({currentUser}){
  const [ownStatus,setOwnStatus]=useState(null);
  const [manager,setManager]=useState(false),[group,setGroup]=useState(null),[runner,setRunner]=useState(null),[error,setError]=useState(''),[,tick]=useState(0);
  useEffect(()=>{
    const onOpen=async e=>{const item=e.detail;if(!item)return;setError('');setOwnStatus(null);if(item.day_index==null){if(getWeeklyPracticeAvailability(item).canOpen)setRunner(item);else setError('Bài chưa mở hoặc đã hết hạn.');return;}try{const all=await listPublicWeeklyPractices();setGroup({item,days:all.filter(x=>sameWeek(x,item)&&x.day_index!=null)});}catch(err){setError(err.message);}};
    const onManager=()=>{if(isDepartmentLeaderRole(currentUser?.role))setManager(true);};
    window.addEventListener('bes-weekly-v2-open',onOpen);window.addEventListener('bes-weekly-v2-manager',onManager);window.__weeklyDailyReady=true;
    return()=>{window.removeEventListener('bes-weekly-v2-open',onOpen);window.removeEventListener('bes-weekly-v2-manager',onManager);delete window.__weeklyDailyReady;};
  },[currentUser?.role]);
  return <>{manager&&<Manager close={()=>setManager(false)}/>}
    {group&&!runner&&<Panel title={'Khối '+group.item.grade+' · '+group.item.week_key} close={()=>setGroup(null)}><p>{ownStatus?ownStatus.filter(x=>x.submitted).length:group.days.filter(d=>readWeeklyPracticeProgress(d.id)?.submitted).length}/5 {ownStatus?'bài đã nộp (máy chủ xác nhận)':'bài đã nộp trên thiết bị này'}</p><div className="wd-days">{DAYS.map((day,i)=>{const item=group.days.find(x=>x.day_index===i+1);const local=item?readWeeklyPracticeProgress(item.id):null;const verified=ownStatus?.find(x=>x.day_index===i+1);const progress=ownStatus?{submitted:verified?.submitted,identity:verified?.started}:local;const availability=item?getWeeklyPracticeAvailability(item):null;const parsed=item?parseDailyFilename(item.file_name):null;return <article className="wd-day" key={day}><b>{parsed&&!parsed.error?'Day '+(i+1)+' · '+parsed.date:day}</b><span>{progress?.submitted?'✓ Đã nộp':availability?.label||'Chưa công bố'}</span><button disabled={!availability?.canOpen} onClick={()=>setRunner(item)}>{progress?.submitted?'Xem lại':progress?.identity?'Tiếp tục':'Làm bài'}</button></article>;})}</div></Panel>}
    {runner&&<PracticeRunner key={runner.id} item={runner} onClose={async token=>{setRunner(null);tick(v=>v+1);if(token&&group){try{setOwnStatus(await loadOwnDailyWeekStatus(token));}catch{setOwnStatus(null);}}}} onProgressChanged={()=>tick(v=>v+1)}/>}
    {error&&<Panel title="Bài luyện tập" close={()=>setError('')}><p>{error}</p></Panel>}</>;
}
