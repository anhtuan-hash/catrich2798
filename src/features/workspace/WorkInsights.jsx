import React,{useState,useMemo} from 'react';
import {dailyActivity,unionDuration,projectRelations,localDay} from './insights.js';
const dur=ms=>Math.floor(ms/3600000)+'h '+Math.floor(ms/60000)%60+'m';
export function ActivityOverview({events,docs,tasks,projects,t,compact=false}){
 const [days,setDays]=useState(7);
 const data=useMemo(()=>dailyActivity(events,compact?7:days),[events,days,compact]);
 const max=Math.max(60000,...data.map(d=>d.ms));
 const today=localDay(Date.now());
 const upcoming=tasks.filter(x=>!x.completed&&x.due).sort((a,b)=>a.due.localeCompare(b.due)).slice(0,5);
 return <div className="aws-insights"><div className="aws-insights-head"><h3>{t('Hoạt động theo ngày')}</h3>{!compact&&<select value={days} onChange={e=>setDays(Number(e.target.value))}><option value={7}>7 {t('Ngày')}</option><option value={30}>30 {t('Ngày')}</option><option value={90}>90 {t('Ngày')}</option></select>}</div><div className="aws-chart" aria-label={t('Hoạt động theo ngày')}>{data.map((d,i)=><div className="aws-chart-col" key={d.day} title={d.day+' · '+dur(d.ms)}><div className="aws-chart-track"><div className="aws-chart-bar" style={{height:(d.ms/max*100)+'%'}}/></div>{(data.length<=7||i===0||i===data.length-1||i%7===0)&&<small>{d.day.slice(5)}</small>}</div>)}</div><div className="aws-insights-head"><small>{t('Thời gian hôm nay')}: {dur(data[data.length-1]?.ms||0)}</small><small>{t('Thời gian tương tác ước tính (không cộng trùng)')}</small></div>{!compact&&<><h3>{t('Theo dự án')}</h3>{projects.map(p=>{const items=docs.filter(d=>d.projectId===p.id);const ids=new Set(items.map(d=>d.id));return <div className="aws-row" key={p.id}><span>{p.title}</span><b>{dur(unionDuration(events.filter(e=>e.projectId?e.projectId===p.id:ids.has(e.documentId))))}</b></div>;})}</>}<h3>{t('Hạn công việc')}</h3>{upcoming.length?upcoming.map(x=><div className="aws-row" key={x.id}><span>{x.title}</span><small className={x.due<today?'aws-overdue':''}>{x.due}{x.due<today?' · '+t('Quá hạn'):''}</small></div>):<p className="aws-empty">{t('Chưa có dữ liệu.')}</p>}</div>;
}
export function ProjectGraph({rows,projects,t,onOpen}){
 const [chosen,setChosen]=useState('');
 const id=projects.some(p=>p.id===chosen)?chosen:projects[0]?.id;
 const p=projects.find(p=>p.id===id);
 const groups=projectRelations(rows,id);
 const categories=[['documents','Tài liệu'],['notes','Sổ tay'],['tasks','Nhiệm vụ'],['annotations','Ghi chú theo trang']];
 const tasks=groups.tasks;
 return <div className="aws-graph"><div className="aws-insights-head"><select aria-label={t('Dự án')} value={id||''} onChange={e=>setChosen(e.target.value)}>{projects.map(x=><option key={x.id} value={x.id}>{x.title}</option>)}</select></div>{p?<><div className="aws-graph-center"><small>{t('Dự án')}</small><h3>{p.title}</h3><p>{p.body}</p><small>{t('Nhiệm vụ')}: {tasks.filter(x=>x.completed).length}/{tasks.length}</small></div><div className="aws-graph-branches">{categories.map(([key,label])=><section className="aws-graph-branch" key={key}><h4>{t(label)} <small>{groups[key].length}</small></h4>{groups[key].map(r=><button key={r.id} onClick={()=>onOpen(r)}>{r.name||r.title||r.body||r.quote||r.id}</button>)}</section>)}</div></>:<p className="aws-empty">{t('Chưa có dữ liệu.')}</p>}</div>;
}
