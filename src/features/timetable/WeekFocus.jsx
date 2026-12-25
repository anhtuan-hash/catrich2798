import React,{useMemo,useState} from 'react';
import {Sun,Sunset} from 'lucide-react';
import {teachersFor,displayPeriods} from './model.mjs';
import {dateAt} from './syncClient.mjs';
import {DAYS,tone,shortSubject,teacherLabel,mergePeriods,periodLabel,countPeriods,teamGroups,freePeriods} from './week-focus.mjs';
import './week-focus.css';

export default function WeekFocus({data,kind,current,slots,mode,day,setDay,todayDay,embedded=false,language='vi'}){
 const vi=language==='vi',t=(a,b)=>vi?a:b;
 const [gridView,setGridView]=useState(true);
 const [teacherFilter,setTeacherFilter]=useState('');
 const classes=useMemo(()=>new Set(data.entities.filter(e=>e.kind==='class').map(e=>e.name)),[data]);
 const grouped=useMemo(()=>{
  const result=new Map();
  for(const d of DAYS)for(const session of ['S','C']){
   if(kind==='team'){result.set(d+session,teamGroups(current,d,session));continue;}
   const records=slots.filter(r=>r.day===d&&r.session===session&&!r.empty).map(r=>{
    const labels=kind==='teacher'?teacherLabel(r.raw,classes):{primary:r.raw,secondary:teachersFor(data,r).join(' · ')};
    return {...r,...labels,color:tone(labels.primary)};
   });
   result.set(d+session,mergePeriods(records));
  }
  return result;
 },[data,kind,current,slots,classes]);
 const get=(d,s)=>grouped.get(d+s)||[];
 const total=(d,s)=>kind==='team'?get(d,s).reduce((n,g)=>n+countPeriods(g.groups),0):countPeriods(get(d,s));
 const dayName=d=>vi?'T'+d:['Mon','Tue','Wed','Thu','Fri','Sat'][d-2];
 const date=d=>dateAt(data.week.name,d)?.toLocaleDateString(vi?'vi-VN':'en-GB',{day:'2-digit',month:'2-digit',timeZone:'UTC'})||'';
 const sessionName=s=>s==='S'?t('Sáng','Morning'):t('Chiều','Afternoon');
 const countText=n=>n+' '+t('tiết','periods');
 const chip=(g,compact=false)=><span className={'wf-chip tone-'+g.color} key={g.start+'-'+g.raw} style={compact?{flexGrow:g.end-g.start+1}:undefined} title={t('Tiết','Period')+' '+periodLabel(g)+' · '+g.raw+(g.secondary?' · '+g.secondary:'')}>
  {compact?<><strong>{kind==='class'?shortSubject(g.primary):g.primary}</strong><small>{periodLabel(g)}</small></>:<><span className="wf-period">{periodLabel(g)}</span><strong>{g.primary}</strong>{g.secondary&&<small>{g.secondary}</small>}</>}
 </span>;
 const sessionIcon=s=>s==='S'?<Sun size={19} aria-hidden="true"/>:<Sunset size={19} aria-hidden="true"/>;
 const daysNav=<nav className="wf-day-nav" aria-label={t('Chọn ngày','Select day')}>{DAYS.map(d=><button type="button" key={d} aria-current={todayDay===d?'date':undefined} aria-pressed={day===d} onClick={()=>setDay(d)}><strong>{dayName(d)}</strong> <span>{date(d)}</span></button>)}</nav>;
 const showPeriods=embedded&&kind!=='team'&&mode==='week';
 const periodGrid=showPeriods&&gridView;
 return <div className="wf-root">
  {showPeriods&&<div className="night-view-mode" role="group" aria-label={t('Bố cục lịch tuần','Week layout')}><button type="button" aria-pressed={gridView} onClick={()=>setGridView(true)}>{t('Theo tiết','Periods')}</button><button type="button" aria-pressed={!gridView} onClick={()=>setGridView(false)}>{t('Tổng quan','Overview')}</button></div>}
  {periodGrid&&<div className="pek-timetable-grid night-period-grid">{DAYS.map(d=><article className={'pek-day'+(todayDay===d?' is-today':'')} key={d}>
    <h3><button type="button" aria-pressed={day===d} onClick={()=>setDay(d)}>{dayName(d)} · {date(d)}</button></h3>
    {['S','C'].map(session=><section key={session} className="pek-session"><h4>{sessionName(session)}</h4>{displayPeriods(slots,session).map(period=>{const matches=get(d,session).filter(g=>g.start<=period&&g.end>=period);return <div className="pek-period" key={period}><span>{period}</span><button type="button" className={'pek-cell '+(matches.length?'tone-'+matches[0].color:'is-empty')} onClick={()=>setDay(d)} aria-label={dayName(d)+' '+sessionName(session)+' '+period+': '+(matches.map(g=>g.raw).join(' / ')||t('Trống','Free'))}>{matches.length?matches.map(g=><strong key={g.raw}>{g.raw}</strong>):'—'}</button></div>})}</section>)}
  </article>)}</div>}
  {mode==='week'?(periodGrid?null:<div className="wf-week-scroll" tabIndex={0} aria-label={t('Tổng quan cả tuần','Week overview')}>
   <div className="wf-week">
    <div aria-hidden="true"/>{DAYS.map(d=><button type="button" className="wf-date" key={d} aria-current={todayDay===d?'date':undefined} aria-pressed={day===d} onClick={()=>setDay(d)}><strong>{dayName(d)}</strong> <span>{date(d)}</span></button>)}
    {['S','C'].map(s=><React.Fragment key={s}><div className="wf-session-label">{sessionIcon(s)}<strong>{sessionName(s)}</strong></div>{DAYS.map(d=><button type="button" key={d+s} className={'wf-day-strip'+(day===d?' is-selected':'')} aria-label={dayName(d)+' '+sessionName(s)+': '+countText(total(d,s))+(kind==='team'?'':get(d,s).map(g=>' · '+periodLabel(g)+' '+g.raw).join(''))} onClick={()=>setDay(d)}>
     {kind==='team'?<span className={'wf-team-total'+(total(d,s)?' has-lessons':'')}><strong>{total(d,s)}</strong> {t('tiết','periods')}<span className="wf-load" aria-hidden="true">{get(d,s).filter(g=>g.groups.length).map(g=><i key={g.index} style={{flex:countPeriods(g.groups),background:['#b6d9c1','#a9c7e6','#d7c8ec','#eac3cb','#e9d4ac'][g.index%5]}}/>)}</span></span>:get(d,s).length?get(d,s).map(g=>chip(g,true)):<span className="wf-empty">{t('Không có tiết','No lessons')}</span>}
    </button>)}</React.Fragment>)}
   </div>
  </div>):daysNav}
  <div className="wf-detail">
   <div className="wf-focus-date"><strong>{dayName(day)}</strong><b>{date(day)}</b><span>{t('Chi tiết ngày','Day detail')}</span></div>
   <div className="wf-detail-body">
    {kind==='team'&&<div className="wf-team-filter"><strong>{current?.name}</strong><select aria-label={t('Lọc giáo viên','Filter teacher')} value={teacherFilter} onChange={e=>setTeacherFilter(e.target.value)}><option value="">{t('Tất cả giáo viên','All teachers')}</option>{current?.columns.map((name,i)=><option key={i} value={String(i)}>{name}</option>)}</select></div>}
    <div className="wf-detail-sessions">
    {['S','C'].map(s=><section key={s} className="wf-detail-session"><h3>{sessionIcon(s)} {sessionName(s)} <small>({countText(kind==='team'&&teacherFilter!==''?countPeriods(get(day,s).find(g=>String(g.index)===teacherFilter)?.groups||[]):total(day,s))})</small></h3>
    {kind==='team'?<div className="wf-roster">{get(day,s).filter(g=>teacherFilter===''||String(g.index)===teacherFilter).map(g=><div className="wf-teacher" key={g.index}><strong>{g.name}</strong><div>{g.groups.length?g.groups.map(x=>chip(x)):<span className="wf-empty">{t('Không có tiết','No lessons')}</span>}</div></div>)}</div>:<div className="wf-lessons">{get(day,s).length?get(day,s).map(g=>chip(g)):<span className="wf-empty">{t('Không có tiết','No lessons')}</span>}{get(day,s).length>0&&freePeriods(get(day,s),s).length>0&&<p className="wf-free">{t('Tiết trống','Free periods')}: {freePeriods(get(day,s),s).join(', ')}</p>}</div>}
    </section>)}
    </div>
   </div>
  </div>
 </div>;
}
