import React,{useState,useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {PracticeRunner} from './GlobalWeeklyPracticeBridge.jsx';
import {createWeeklyPractice,listPublicWeeklyPractices,listManagedWeeklyPractices,getWeeklyPracticeAvailability,readWeeklyPracticeProgress,initializeWeeklyPracticeProgress,updateWeeklyPracticeStatus,validateWeeklyPracticeFile,publishDailyPracticeGroup,loadDailyWeekSummary,loadOwnDailyWeekStatus,removePublishedWeeklyPractice} from '../utils/weeklyPractice.js';
import {supabase,invalidateSupabaseReadCacheForTable} from '../utils/supabase.js';
import {isDepartmentLeaderRole} from '../utils/roles.js';
import './WeeklyDailyStudio.css';
import { GradebookHero } from '../features/gradebook/shell/GradebookShell.jsx';
import GradebookHeroEditor from './GradebookHeroEditor.jsx';
import {
  normalizeWeeklyHero as normalizeGradebookHero,
  readWeeklyHero,
  saveWeeklyHeroDraft,
  publishWeeklyHero,
  WEEKLY_HERO_CHANGED_EVENT
} from '../utils/weeklyHeroCms.js';
import '../features/gradebook/design-system/tokens.css';
import '../features/gradebook/design-system/shell.css';
import WeeklyDailyFastImport from './WeeklyDailyFastImport.jsx';
import {WeeklySubmissionScopePanel} from './WeeklyPracticeStatisticsPanel.jsx';
import WeeklyCsvImport from './WeeklyCsvImport.jsx';
import WeeklyLearningAnalytics from './WeeklyLearningAnalytics.jsx';
import './GlobalWeeklyPracticeStatistics.css';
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
function StudioIcon({name}){
  const paths={upload:<><path d="M7 17H5a4 4 0 0 1-.3-8 7 7 0 0 1 13.5-1.2A4.5 4.5 0 0 1 18.5 17H17"/><path d="M12 20V11m-4 4 4-4 4 4"/></>,calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2m-8 3h2"/></>,chart:<><path d="M4 20h16M6 16v-5m6 5V4m6 12V8"/></>,file:<><path d="M6 3h8l4 4v14H6zM14 3v5h4M9 13h6m-6 4h6"/></>,trash:<><path d="M4 7h16m-10-3h4m-8 3 1 14h10l1-14m-8 4v6m4-6v6"/></>};
  return <svg viewBox="0 0 24 24" width="23" height="23" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
export function Manager({close,embedded=false,currentUser}){
  const canEditWeeklyHero = Boolean(
  currentUser?.id &&
  isDepartmentLeaderRole(currentUser?.role)
);
  const [tab,setTab]=useState('quick');
const [weeklyHeroEditorOpen, setWeeklyHeroEditorOpen] = useState(false);

const [weeklyHeroPublished, setWeeklyHeroPublished] = useState(
  () => normalizeGradebookHero()
);

const [weeklyHeroDraft, setWeeklyHeroDraft] = useState(null);

const [weeklyHeroPreview, setWeeklyHeroPreview] = useState(null);

const weeklyHero = normalizeGradebookHero(
  weeklyHeroPreview || weeklyHeroPublished
);

const weeklyHeroHasMedia =
  weeklyHero.backgroundType !== 'none' &&
  Boolean(weeklyHero.backgroundUrl);

useEffect(() => {
  let active = true;

  const loadHero = async () => {
    try {
      const result = await readWeeklyHero({
        includeDraft: true
      });

      if (!active) return;

      setWeeklyHeroPublished(
        normalizeGradebookHero(result.published)
      );
      setWeeklyHeroDraft(result.draft || null);
    } catch (error) {
      console.error('Weekly Hero:', error);
    }
  };

  loadHero();

  const handleChanged = () => loadHero();

  window.addEventListener(
    WEEKLY_HERO_CHANGED_EVENT,
    handleChanged
  );

  return () => {
    active = false;
    window.removeEventListener(
      WEEKLY_HERO_CHANGED_EVENT,
      handleChanged
    );
  };
}, []);
  const [csvOpen,setCsvOpen]=useState(false);
  const [csvRevision,setCsvRevision]=useState(0);
  const [summaryState,setSummaryState]=useState('idle');
  const [summaryError,setSummaryError]=useState('');
  const [summaryRefresh,setSummaryRefresh]=useState(0);
  const [importBusy,setImportBusy]=useState(false);
  const [scoreMode,setScoreMode]=useState('scored');
  const [summary,setSummary]=useState(null);
  const [cleanupProgress,setCleanupProgress]=useState(null);
  const [grade,setGrade]=useState('10'),[term,setTerm]=useState(2),[week,setWeek]=useState(1),[schedule,setSchedule]=useState(true),[files,setFiles]=useState(Array(5).fill(null)),[busy,setBusy]=useState(false),[message,setMessage]=useState(''),[items,setItems]=useState([]);
  const lock=useRef(false),key='SY26-HK'+term+'-W'+String(week).padStart(2,'0');
  const match=i=>sameWeek(i,{grade,school_year:YEAR,week_key:key})&&i.day_index!=null;
  const selected=items.filter(match);
  const cleanupTargets=publishedScope(items,'all');
  const currentScoreMode=selected[0]?.result_mode||scoreMode;
  useEffect(()=>{
    let live=true;setSummary(null);setSummaryError('');
    if(!selected.length){setSummaryState('empty');return;}
    setSummaryState('loading');
    loadDailyWeekSummary(grade,YEAR,key).then(rows=>{if(live){setSummary(Array.isArray(rows)?rows:[]);setSummaryState('ready');}}).catch(e=>{if(live){setSummaryError(e.message||'Không tải được thống kê');setSummaryState('error');}});
    return()=>{live=false;};
  },[key,grade,items,summaryRefresh,csvRevision]);
  async function refresh(){try{setItems(await listManagedWeeklyPractices());}catch(e){setMessage(e.message);}}
  useEffect(()=>{refresh();},[]);
  async function save(e){
    e.preventDefault();const draftOnly=e.nativeEvent?.submitter?.value==='draft';if(lock.current)return;lock.current=true;setBusy(true);setMessage('');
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
      if(draftOnly){
        setFiles(Array(5).fill(null));setMessage('Đã lưu đủ 5 bản nháp trên Google Drive.');
        await refresh();window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));return;
      }
      const published=await publishDailyPracticeGroup(saved);
      setFiles(Array(5).fill(null));setMessage('Đã công bố đủ 5 bài độc lập, lưu trên Google Drive.'+(published.folderWarnings?' Một số thư mục Drive chưa được cập nhật; file vẫn được giữ.':''));
      window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));await refresh();
    }catch(e){setMessage(e.message||'Không thể lưu. Các file đã tải được giữ dưới dạng nháp.');await refresh();}
    finally{lock.current=false;setBusy(false);}
  }
  async function status(item,next){if(lock.current)return;lock.current=true;setBusy(true);try{await updateWeeklyPracticeStatus(item,next);await refresh();window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));}catch(e){setMessage(e.message);}finally{lock.current=false;setBusy(false);}}
  async function clearPublished(){
    if(lock.current)return;
    lock.current=true;setBusy(true);setMessage('');setCleanupProgress(null);
    try{
      const fresh=await listManagedWeeklyPractices();
      const targets=publishedScope(fresh,'all');
      if(!targets.length){setMessage('Không có bài đã công bố trong phạm vi này.');return;}
      const scopeLabel='TOÀN BỘ CÁC KHỐI VÀ HỌC KỲ';
      if(!window.confirm('Xóa khỏi công bố '+targets.length+' bài trong phạm vi '+scopeLabel+'?\n\nBài có kết quả hoặc phiên làm bài sẽ được lưu trữ để bảo toàn dữ liệu. Bài còn lại sẽ bị xóa khỏi hệ thống và chuyển file Drive vào thùng rác.'))return;
      if(window.prompt('Nhập XÓA TẤT CẢ để xác nhận phạm vi toàn hệ thống.')!=='XÓA TẤT CẢ')return;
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
  const disabled=busy||importBusy;
  const library=items.filter(i=>String(i.grade)===String(grade)&&i.school_year===YEAR&&i.week_key===key);
  const ordered=[...library].sort((a,b)=>(a.day_index??0)-(b.day_index??0));
  const tabs=[{id:'quick',icon:'upload',label:'Import nhanh',detail:'Không giới hạn số file'},{id:'manual',icon:'calendar',label:'Giao bài theo tuần',detail:'Thiết lập 5 ngày học'},{id:'manage',icon:'file',label:'Quản lí bài tập',detail:'Công bố · Ẩn · Lưu trữ'},{id:'stats',icon:'chart',label:'Thống kê',detail:'Học kỳ · Tuần · Khối · Lớp'},{id:'submissions',icon:'file',label:'Bài nộp học sinh',detail:'Điểm · Minh chứng · Excel'}];
  const sums=(summary||[]).reduce((a,x)=>({roster:a.roster+Number(x.roster_count||0),submitted:a.submitted+Number(x.submitted_count||0),started:a.started+Number(x.started_count||0),scored:a.scored+(x.average_score_10==null?0:Number(x.scored_count||0)),points:a.points+(x.average_score_10==null?0:Number(x.average_score_10)*Number(x.scored_count||0))}),{roster:0,submitted:0,started:0,scored:0,points:0});
  const rate=sums.roster?Math.round(sums.submitted/sums.roster*1000)/10:null;
  const pct=x=>x==null?'—':x.toLocaleString('vi-VN',{maximumFractionDigits:1})+'%';
  const counts=summaryState==='ready';
  const filter=<div className="wd-controls">
    <label>Khối<select disabled={disabled} value={grade} onChange={e=>{setGrade(e.target.value);clear();}}>{[10,11,12].map(g=><option key={g}>{g}</option>)}</select></label>
    <label>Học kỳ<select disabled={disabled} value={term} onChange={e=>{setTerm(+e.target.value);clear();}}><option value={1}>I</option><option value={2}>II</option></select></label>
    <label>Tuần<select disabled={disabled} value={week} onChange={e=>{setWeek(+e.target.value);clear();}}>{Array.from({length:21},(_,i)=><option key={i+1}>{i+1}</option>)}</select></label>
  </div>;
  const libraryList=(actions=false)=><div className="wd-v3-library">
    {!ordered.length&&<p className="wd-v3-empty">Chưa có bài trong tuần này.</p>}
    {ordered.map(i=><article key={i.id}><span className="wd-v3-file-icon"><StudioIcon name="file"/></span><div className="wd-v3-file-copy"><strong>{i.title}</strong><small>{i.day_index==null?'Bài tuần cũ':'Ngày '+i.day_index} · {i.file_name}</small><span className={'wd-v3-status is-'+i.status}>{({published:'Đã công bố',draft:'Nháp',maintenance:'Bảo trì',archived:'Lưu trữ'})[i.status]||i.status}</span></div>{actions&&<div className="wd-v3-item-actions"><button type="button" disabled={disabled} onClick={()=>status(i,i.status==='published'?'draft':'published')}>{i.status==='published'?'Ẩn':'Công bố'}</button><button type="button" disabled={disabled} onClick={()=>status(i,'maintenance')}>Bảo trì</button><button type="button" disabled={disabled} onClick={()=>status(i,'archived')}>Lưu trữ</button></div>}</article>)}
  </div>;
  const host=embedded?null:document.querySelector('#bes-main-content[data-route="home"]');
  const readyToPublish=selected.length===5&&new Set(selected.map(i=>i.day_index)).size===5&&selected.every(i=>i.status==='draft');
  const weekPublished=selected.filter(i=>i.status==='published').length;
  const selectedDate=monday(term,week);
  const lastDate=new Date(selectedDate);lastDate.setUTCDate(lastDate.getUTCDate()+4);
  const shortDate=d=>d.toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit'});
  const metrics=[{icon:'file',label:'Tổng bài đã công bố',value:cleanupTargets.length,scope:'Toàn hệ thống'},{icon:'calendar',label:'Kết quả ghi nhận',value:counts?sums.submitted.toLocaleString('vi-VN'):'—',scope:'Tuần đang chọn'},{icon:'chart',label:'Tỉ lệ ghi nhận',value:counts?pct(rate):'—',scope:'Tuần đang chọn'},{icon:'chart',label:'Điểm trung bình',value:counts&&sums.scored?(sums.points/sums.scored).toLocaleString('vi-VN',{maximumFractionDigits:1})+'/10':'—',scope:'Tuần đang chọn'}];
  function exportSummary(){
    if(!counts||!summary?.length)return;
    const csv=[['Day','Roster','Started (logged)','Recorded results','Direct submissions','Teacher CSV records','Scored','Average / 10'],...summary.map(x=>[x.day_index,x.roster_count,x.started_count,x.submitted_count,x.direct_submitted_count,x.csv_recorded_count,x.scored_count,x.average_score_10??''])].map(row=>row.map(v=>'"'+String(v??'').replaceAll('"','""')+'"').join(',')).join('\r\n');
    const href=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));
    const a=document.createElement('a');a.href=href;a.download='WeeklyPractice_G'+grade+'_'+key+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(href),1000);
  }
  const content=<div className={'wd-v3-screen wd-v4-screen'+(embedded?' wd-app-page':'')} role={embedded||host?'region':'dialog'} aria-modal={embedded||host?undefined:true} aria-label="Weekly Practice Studio">
   
    <div className="weekly-gradebook-hero">
      <GradebookHero
        screen="overview"
        vi={true}
        customTitle={
          tab === 'stats'
            ? 'Thống kê học tập'
            : 'Luyện tập tiếng Anh'
        }
        studentCount={''}
        subject="Tiếng Anh"
        schoolYear={YEAR}

config={weeklyHero}
resolved={true}
hasMedia={weeklyHeroHasMedia}
canEdit={canEditWeeklyHero}
loadState="ready"
onEdit={() => setWeeklyHeroEditorOpen(true)}
      >
        <div className="aug-hero-selectors">
          <label>
            <span>Giáo viên</span>
            <strong>{'Nguyễn Anh Tuấn'}</strong>
          </label>
          <label>
            <span>Năm học</span>
            <strong>{YEAR}</strong>
          </label>
        </div>
        <button
          type="button"
          className="wd-v4-exit"
          disabled={disabled}
          onClick={close}
        >
          ← Trở về trang chủ
        </button>
      </GradebookHero>
    </div>
{canEditWeeklyHero && (
  <GradebookHeroEditor
    open={weeklyHeroEditorOpen}
    initialConfig={weeklyHeroDraft || weeklyHeroPublished}
    currentUser={currentUser}
    language="vi"
    onClose={() => {
      setWeeklyHeroEditorOpen(false);
      setWeeklyHeroPreview(null);
    }}
    onPreview={setWeeklyHeroPreview}
    onPublished={(config) => {
      setWeeklyHeroPublished(config);
      setWeeklyHeroDraft(null);
      setWeeklyHeroPreview(null);
      setWeeklyHeroEditorOpen(false);
    }}
    saveDraft={saveWeeklyHeroDraft}
    publishConfig={publishWeeklyHero}
  />
)}
<nav className="wd-v4-tabs" aria-label="Chọn công cụ">
  {tabs.map(t => (
    <button
      key={t.id}
      type="button"
      aria-pressed={tab === t.id}
      disabled={disabled}
      onClick={() => setTab(t.id)}
    >
      <StudioIcon name={t.icon}/>
      <span>
        <strong>{t.label}</strong>
        <small>{t.detail}</small>
      </span>
    </button>
  ))}
</nav>
    <div className="wd-v4-content">
      {message&&<div className="wd-v3-message" role="status">{message}</div>}
      <div className="wd-v4-quick" hidden={tab!=='quick'}>
        <section className="wd-v3-paper wd-v4-import"><WeeklyDailyFastImport onChanged={refresh} onBusy={setImportBusy}/></section>
        <section className="wd-v3-paper wd-v4-week"><div className="wd-v3-section-title"><h2><StudioIcon name="calendar"/>{'Tuần '+String(week).padStart(2,'0')+' · Khối '+grade+' · HK '+(term===1?'I':'II')}</h2><span className="wd-v4-date">{shortDate(selectedDate)} – {shortDate(lastDate)}</span></div>
          {filter}
          <div className="wd-v4-preview-days">{DAYS.map((d,i)=>{const entry=selected.find(x=>Number(x.day_index)===i+1);return <div className={'wd-v4-preview-day '+(entry?'is-'+entry.status:'')} key={d}><strong>{d}</strong><small>Day 0{i+1}</small><span><StudioIcon name={entry?'file':'upload'}/></span><small>{entry?({published:'Đã công bố',draft:'Nháp',maintenance:'Bảo trì',archived:'Lưu trữ'})[entry.status]||entry.status:'Chưa công bố'}</small></div>;})}</div>
          <div className="wd-v4-progress"><div><strong>Tiến độ tuần</strong><b>{weekPublished}/5</b></div><progress value={weekPublished} max={5}/></div>
          <div className="wd-v4-week-actions"><button type="button" disabled={disabled} onClick={()=>setTab('manual')}>Xem lịch tuần</button><button type="button" className="wd-v4-red" disabled={disabled||!readyToPublish} onClick={save}>Công bố tuần này</button></div>
          {!readyToPublish&&<small className="wd-v4-note">{weekPublished===5?'Đã công bố đủ 5 bài.':'Cần đủ 5 bản nháp để công bố cả tuần.'}</small>}
        </section>
      </div>
      <section className="wd-v3-paper" hidden={tab!=='manual'}>
          <form onSubmit={save}>
            <div className="wd-v3-section-title"><h2>Thiết lập giao bài</h2><small>05 bài · độc lập từng ngày</small></div>
            {filter}
            <div className="wd-v3-options"><label className="wd-schedule-option"><input type="checkbox" checked={schedule} disabled={disabled} onChange={e=>setSchedule(e.target.checked)}/> Mở từng ngày từ thứ Hai đến thứ Sáu</label><label className="wd-score-option">Kiểu thu kết quả<select value={currentScoreMode} disabled={disabled||selected.length>0} onChange={e=>setScoreMode(e.target.value)}><option value="confirmation">Xác nhận hoàn thành</option><option value="scored">Thu điểm và câu trả lời</option></select></label></div>
            <div className="wd-v3-section-title"><h3>Lịch bài tập trong tuần</h3><small>Khối {grade} · HK {term===1?'I':'II'} · Tuần {week}</small></div>
            <div className="wd-v3-days">{DAYS.map((d,i)=>{const existing=selected.find(x=>x.day_index===i+1);const date=monday(term,week);date.setUTCDate(date.getUTCDate()+i);const formatted=date.toLocaleDateString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh',day:'2-digit',month:'2-digit'});return <label key={key+grade+i} className={'wd-v3-day'+(existing||files[i]?' is-filled':'')}><div className="wd-v3-day-head"><small>NGÀY 0{i+1}</small><span>{formatted}</span></div><strong>{d}</strong><StudioIcon name={existing||files[i]?'file':'upload'}/><span className="wd-v3-day-file">{existing?existing.file_name:files[i]?.name||'Chọn file HTML'}</span>{existing?<span className={'wd-v3-status is-'+existing.status}>{existing.status==='published'?'Đã công bố':existing.status==='draft'?'Nháp':existing.status}</span>:<input type="file" accept=".html,.htm,text/html" disabled={disabled} required={tab==='manual'} onChange={e=>setFiles(prev=>prev.map((f,j)=>i===j?e.target.files[0]:f))}/>}</label>;})}</div>
            <div className="wd-v3-form-footer"><small>Google Drive · tối thiểu 20 phút/bài · kết quả độc lập</small><div><button type="submit" value="draft" disabled={disabled||selected.some(i=>i.status!=='draft')}>Lưu nháp</button><button className="wd-primary" type="submit" value="publish" disabled={disabled||selected.some(i=>i.status!=='draft')}>{busy?'Đang xử lí…':'Giao bài tuần này'}</button></div></div>
          </form>
        </section>
        
      <section className="wd-v3-paper" hidden={tab!=='manage'}><div className="wd-v3-section-title"><h2>Quản lí bài hiện có</h2><small>{library.length} bài</small></div>{filter}{libraryList(true)}</section>
      {tab==='stats'&&<WeeklyLearningAnalytics revision={csvRevision} />}
      {tab==='submissions'&&<section className="wd-v3-paper wd-app-submissions wd-sub-editorial" aria-label="Bài nộp học sinh"><div className="wd-csv-calendar-bar"><div><strong>Import Excel toàn lịch</strong><small>Toàn bộ khối, học kỳ và tuần</small></div><button type="button" className="wd-primary" disabled={disabled} onClick={()=>setCsvOpen(v=>!v)}><StudioIcon name="upload"/>{csvOpen?'Đóng':'Import Excel'}</button></div>{csvOpen&&<WeeklyCsvImport items={items} onBusy={setImportBusy} onImported={()=>setCsvRevision(v=>v+1)} onClose={()=>setCsvOpen(false)}/>}<WeeklySubmissionScopePanel items={items} archiveRevision={csvRevision} disabled={disabled} onDeleteBusy={v=>{if(v)setCsvOpen(false);setImportBusy(v);}} onDeleted={()=>setCsvRevision(v=>v+1)}/></section>}
      <section hidden={tab==='submissions'||tab==='stats'} className="wd-v4-metrics" aria-label="Thống kê tuần">{metrics.map((m,i)=><div key={m.label}><StudioIcon name={m.icon}/><div><small>{m.label}</small><strong>{m.value}</strong><small className="wd-v4-metric-scope">{m.scope}</small></div></div>)}</section>
      <div className="wd-cleanup wd-v3-cleanup" hidden={tab!=='manage'}><div><h3><StudioIcon name="trash"/> Xóa tất cả bài đã công bố</h3><small>Toàn bộ khối, học kỳ và tuần. Không phụ thuộc bộ lọc. Bảo toàn kết quả học sinh.</small></div><button type="button" className="wd-danger" disabled={disabled||!cleanupTargets.length} onClick={clearPublished}>{busy&&cleanupProgress?cleanupProgress.done+'/'+cleanupProgress.total:'Xóa tất cả · '+cleanupTargets.length+' bài'}</button>{busy&&cleanupProgress&&<progress max={cleanupProgress.total} value={cleanupProgress.done}/>}</div>
    </div>
    {!embedded&&!host&&<footer className="wd-v3-footer"><span>© augustophile.</span><span>Weekly Practice Studio</span><span>2026–2027</span></footer>}
  </div>;
  return embedded?content:createPortal(content,host||document.body);
}
export default function WeeklyDailyStudio({currentUser}){
  const [ownStatus,setOwnStatus]=useState(null);
  const [progressReady,setProgressReady]=useState(false);
  useEffect(()=>{let active=true;initializeWeeklyPracticeProgress().then(()=>{if(active)setProgressReady(true);});return()=>{active=false;};},[]);
  const [manager,setManager]=useState(false),[group,setGroup]=useState(null),[runner,setRunner]=useState(null),[error,setError]=useState(''),[,tick]=useState(0);
  useEffect(()=>{
    const onOpen=async e=>{const item=e.detail;if(!item)return;setError('');setOwnStatus(null);if(item.openDailyDirect){setGroup(null);if(getWeeklyPracticeAvailability(item).canOpen)setRunner(item);else setError('Bài chưa mở hoặc đã hết hạn.');return;}if(item.day_index==null){if(getWeeklyPracticeAvailability(item).canOpen)setRunner(item);else setError('Bài chưa mở hoặc đã hết hạn.');return;}try{const all=await listPublicWeeklyPractices();setGroup({item,days:all.filter(x=>sameWeek(x,item)&&x.day_index!=null)});}catch(err){setError(err.message);}};
    const onManager=()=>{if(isDepartmentLeaderRole(currentUser?.role))window.location.hash='#/weekly-practice';};
    const onRoute=()=>setManager(false);
    window.addEventListener('hashchange',onRoute);window.addEventListener('bes-weekly-v2-open',onOpen);window.addEventListener('bes-weekly-v2-manager',onManager);window.__weeklyDailyReady=true;
    return()=>{window.removeEventListener('hashchange',onRoute);window.removeEventListener('bes-weekly-v2-open',onOpen);window.removeEventListener('bes-weekly-v2-manager',onManager);delete window.__weeklyDailyReady;};
  },[currentUser?.role]);
  return <>{manager&&<Manager currentUser={currentUser} close={()=>setManager(false)}/>}
    {group&&!runner&&progressReady&&<Panel title={'Khối '+group.item.grade+' · '+group.item.week_key} close={()=>setGroup(null)}><p>{ownStatus?ownStatus.filter(x=>x.submitted).length:group.days.filter(d=>readWeeklyPracticeProgress(d.id)?.submitted).length}/5 {ownStatus?'bài đã nộp (máy chủ xác nhận)':'bài đã nộp trên thiết bị này'}</p><div className="wd-days">{DAYS.map((day,i)=>{const item=group.days.find(x=>x.day_index===i+1);const local=item?readWeeklyPracticeProgress(item.id):null;const verified=ownStatus?.find(x=>x.day_index===i+1);const progress=ownStatus?{submitted:verified?.submitted,identity:verified?.started}:local;const availability=item?getWeeklyPracticeAvailability(item):null;const parsed=item?parseDailyFilename(item.file_name):null;return <article className="wd-day" key={day}><b>{parsed&&!parsed.error?'Day '+(i+1)+' · '+parsed.date:day}</b><span>{progress?.submitted?'✓ Đã nộp':availability?.label||'Chưa công bố'}</span><button disabled={!availability?.canOpen} onClick={()=>setRunner(item)}>{progress?.submitted?'Xem lại':progress?.identity?'Tiếp tục':'Làm bài'}</button></article>;})}</div></Panel>}
    {runner&&<PracticeRunner key={runner.id} item={runner} onClose={async token=>{setRunner(null);tick(v=>v+1);if(token&&group){try{setOwnStatus(await loadOwnDailyWeekStatus(token));}catch{setOwnStatus(null);}}}} onProgressChanged={()=>tick(v=>v+1)}/>}
    {error&&<Panel title="Bài luyện tập" close={()=>setError('')}><p>{error}</p></Panel>}</>;
}
