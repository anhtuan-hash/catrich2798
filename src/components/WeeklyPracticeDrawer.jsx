import React,{useMemo,useState,useRef,useEffect} from 'react';
import {BookOpen,Layers,Play,CalendarDays,CheckCircle2,Lock,Search,ChevronDown,ChevronRight,ArrowRight,X,List,LayoutGrid} from 'lucide-react';
import {getWeeklyPracticeAvailability,readWeeklyPracticeProgress,initializeWeeklyPracticeProgress} from '../utils/weeklyPractice.js';
import './WeeklyPracticeDrawer.css';
const fmtDate=(date,vi)=>{const d=new Date(date||'');return Number.isFinite(d.getTime())?new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}).format(d):'—';};
function weekMeta(item){
 const key=String(item.week_key||'');
 const w=key.match(/W(\d{1,2})$/i)||String(item.title||'').match(/Week\s*(\d{1,2})/i);
 const t=key.match(/HK([12])/i)||String(item.title||'').match(/Term\s*([12])/i);
 return {key:[item.school_year||'',t?.[1]||'',w?.[1]||key||item.id].join('|'),term:t?.[1]||'',week:w?Number(w[1]):null};
}
export default function WeeklyPracticeDrawer({grade,items,language,loading,error,onRetry,onClose,onOpen,onSchedule}){
 const vi=language!=='en',tr=(a,b)=>vi?a:b;
 const [query,setQuery]=useState(''),[sort,setSort]=useState('alpha'),[filter,setFilter]=useState('all'),[grouped,setGrouped]=useState(true),[view,setView]=useState('list'),[collapsed,setCollapsed]=useState({}),[clock,setClock]=useState(Date.now());
 const search=useRef(null),body=useRef(null);
 useEffect(()=>{let live=true;initializeWeeklyPracticeProgress().then(()=>{if(live)setClock(Date.now());});const timer=setInterval(()=>setClock(Date.now()),30000);return()=>{live=false;clearInterval(timer);};},[]);
 const rows=useMemo(()=>items.map(item=>({item,availability:getWeeklyPracticeAvailability(item,new Date(clock)),done:Boolean(readWeeklyPracticeProgress(item.id)?.submitted),meta:weekMeta(item)})),[items,clock]);
 const totals={all:rows.length,open:rows.filter(x=>x.availability.canOpen).length,upcoming:rows.filter(x=>x.availability.state==='upcoming').length,done:rows.filter(x=>x.done).length};
 const sorted=rows.filter(x=>(filter==='all'||(filter==='done'?x.done:x.availability.state===filter))&&String([x.item.title,x.item.week_key,x.item.file_name,fmtDate(x.item.opens_at,vi)].join(' ')).toLowerCase().includes(query.trim().toLowerCase())).sort((a,b)=>sort==='date'?(new Date(a.item.opens_at||0)-new Date(b.item.opens_at||0))||String(a.item.title).localeCompare(String(b.item.title),undefined,{numeric:true}):String(a.item.title).localeCompare(String(b.item.title),vi?'vi':'en',{numeric:true}));
 const groups=new Map();for(const row of sorted){const key=grouped?row.meta.key:'all';if(!groups.has(key))groups.set(key,{meta:row.meta,rows:[]});groups.get(key).rows.push(row);}
 const latest=rows.filter(x=>x.availability.canOpen).sort((a,b)=>new Date(b.item.opens_at||0)-new Date(a.item.opens_at||0))[0];
 const next=rows.filter(x=>x.availability.state==='upcoming').sort((a,b)=>new Date(a.item.opens_at||0)-new Date(b.item.opens_at||0))[0];
 const statuses={open:tr('Đang mở','Open'),upcoming:tr('Sắp mở','Upcoming'),closed:tr('Hết hạn','Closed'),maintenance:tr('Bảo trì','Maintenance')};
 const action=row=>row.availability.canOpen?onOpen(row.item):onSchedule(row.item);
 const chooseFilter=value=>{setFilter(value);setCollapsed({});body.current?.scrollTo({top:0});};
 const stats=[['all',Layers,tr('Tổng số bài','Total lessons')],['open',Play,tr('Đang mở','Open lessons')],['upcoming',CalendarDays,tr('Sắp mở','Upcoming')],['done',CheckCircle2,tr('Đã nộp trên máy','Submitted on device')]];
 const groupTitle=g=>g.meta.week==null?tr('Bài luyện tập','Practice lessons'):tr('Tuần ','Week ')+String(g.meta.week).padStart(2,'0')+(g.meta.term?' · '+tr('HK ','Term ')+g.meta.term:'');
 return <div className="av-weekly-drawer" onKeyDown={e=>{if((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==='k'){e.preventDefault();search.current?.focus();}}}>
   <aside className="av-wd-rail" aria-label={tr('Tổng quan bài tập','Lesson overview')}>
     <div className="av-wd-book"><BookOpen size={23}/></div>
     <div className="av-wd-statlist">{stats.map(([key,Icon,label])=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>chooseFilter(key)}><Icon size={19}/><span>{label}</span><b>{totals[key]}</b></button>)}</div>
     <button type="button" className="av-wd-calendar" onClick={()=>{setGrouped(true);chooseFilter('upcoming');}}><CalendarDays size={19}/><span>{tr('Lịch công bố','Release schedule')}</span><ChevronRight size={16}/></button>
     <div className="av-wd-rail-art" aria-hidden="true"/>
   </aside>
   <main className="av-wd-main">
     <header className="av-wd-heading"><div><small>AUGUSTOPHILE / WEEKLY ENGLISH PRACTICE</small><div className="av-wd-titleline"><h2 id="av-scene-dialog-title">{tr('Tiếng Anh ','English ')}{grade}</h2><span>{totals.all} {tr('bài luyện tập','lessons')}</span></div></div><button type="button" className="av-wd-close" onClick={onClose} aria-label={tr('Đóng','Close')}><X size={24}/></button></header>
     <div className="av-wd-controls">
       <label className="av-wd-search"><Search size={18}/><input ref={search} value={query} onChange={e=>setQuery(e.target.value)} placeholder={tr('Tìm bài luyện tập…','Search lessons…')} aria-label={tr('Tìm bài luyện tập','Search lessons')}/><kbd>⌘K</kbd></label>
       <select value={sort} onChange={e=>setSort(e.target.value)} aria-label={tr('Sắp xếp','Sort')}><option value="alpha">ABC</option><option value="date">{tr('Ngày công bố','Release date')}</option></select>
       <div className="av-wd-segment"><button type="button" aria-pressed={grouped} onClick={()=>{setGrouped(true);setCollapsed({});}}>{tr('Theo tuần','By week')}</button><button type="button" aria-pressed={!grouped} onClick={()=>setGrouped(false)}>{tr('Theo ngày','By day')}</button></div>
       <div className="av-wd-segment av-wd-filters">{[['all',tr('Tất cả','All')],['open',tr('Đang mở','Open')],['upcoming',tr('Sắp mở','Upcoming')],['done',tr('Đã nộp','Submitted')]].map(([key,label])=><button key={key} type="button" aria-pressed={filter===key} onClick={()=>chooseFilter(key)}>{label}</button>)}</div>
       <div className="av-wd-segment av-wd-view"><button type="button" aria-pressed={view==='list'} aria-label={tr('Danh sách','List')} onClick={()=>setView('list')}><List size={18}/></button><button type="button" aria-pressed={view==='grid'} aria-label={tr('Lưới','Grid')} onClick={()=>setView('grid')}><LayoutGrid size={17}/></button></div>
     </div>
     <div className="av-wd-body" ref={body} tabIndex={0} aria-label={tr('Danh sách bài luyện tập','Lesson list')}>
       {loading?<p role="status">{tr('Đang tải bài tập…','Loading lessons…')}</p>:error?<button type="button" onClick={onRetry}>{tr('Không tải được. Thử lại','Could not load. Retry')}</button>:sorted.length===0?<div className="av-wd-empty"><BookOpen size={30}/><p>{tr('Không tìm thấy bài tập.','No lessons found.')}</p><button type="button" onClick={()=>{setQuery('');chooseFilter('all');}}>{tr('Xem tất cả','View all')}</button></div>:[...groups.entries()].map(([key,g])=>{
         const days=g.rows.map(x=>x.item.opens_at).filter(Boolean).sort();const range=days.length?fmtDate(days[0],vi)+(days.length>1?' – '+fmtDate(days[days.length-1],vi):''):'';
         return <section className="av-wd-week" key={key}>
          {grouped&&<button type="button" className="av-wd-week-head" aria-expanded={!collapsed[key]} onClick={()=>setCollapsed(old=>({...old,[key]:!old[key]}))}><strong>{groupTitle(g)}</strong><span>{g.rows.length} {tr('bài','lessons')}</span><span className="av-wd-week-date"><CalendarDays size={15}/>{range}</span>{collapsed[key]?<ChevronRight size={17}/>:<ChevronDown size={17}/>}</button>}
          {(!grouped||!collapsed[key])&&<div className={'av-wd-rows is-'+view}>{g.rows.map(row=>{const {item,availability,done}=row;const Icon=done?CheckCircle2:availability.canOpen?Play:Lock;return <button type="button" className="av-wd-row" key={item.id} data-status={availability.state} onClick={()=>action(row)}><span className="av-wd-row-icon"><Icon size={16}/></span><strong>{item.title}</strong><span className="av-wd-status">{done?tr('Đã nộp (máy này)','Submitted (device)'):statuses[availability.state]||availability.label}</span><span className="av-wd-row-date"><CalendarDays size={14}/>{fmtDate(item.opens_at||item.published_at,vi)}</span>{availability.canOpen?<ArrowRight size={18}/>:<CalendarDays size={18}/>}</button>;})}</div>}
         </section>;
       })}
     </div>
     <footer className="av-wd-footer"><button type="button" className="av-wd-primary" disabled={!latest} onClick={()=>latest&&onOpen(latest.item)}><Play size={17}/>{tr('Mở bài gần nhất','Open latest lesson')}</button><button type="button" onClick={()=>{setGrouped(true);chooseFilter('upcoming');}}><CalendarDays size={17}/>{tr('Xem lịch tuần','View schedule')}</button><span className="av-wd-next">{latest||next?<>{tr(latest?'Bài gần nhất: ':'Bài sắp mở: ',latest?'Latest: ':'Next: ')}<b>{(latest||next).item.title}</b><small>{fmtDate((latest||next).item.opens_at,vi)}</small></>:tr('Chưa có bài luyện tập','No lessons available')}</span></footer>
   </main>
 </div>;
}
