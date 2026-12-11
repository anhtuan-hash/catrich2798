import React, {useLayoutEffect,useRef,useState} from 'react';
import {createPortal} from 'react-dom';
import {X,FileText,CheckCircle2,ChevronRight} from 'lucide-react';
import {PROFESSIONAL_STAT_DEFINITIONS,REPORT_STATUS,reportCompletion,reportMonthLabel} from '../utils/monthlyReports.js';
import {translateLegacyUi} from '../utils/globalI18n.js';
import './MonthlyReportDocumentPreview.css';

const COPY={
 title:['Xem trước báo cáo','Report preview'],
 heading:['BÁO CÁO CÔNG VIỆC','MONTHLY WORK REPORT'],
 month:['Tháng báo cáo','Reporting month'],
 year:['Năm học','School year'],
 teacher:['Giáo viên','Teacher'],
 department:['Tổ chuyên môn','Department'],
 nav:['Nội dung báo cáo','Report contents'],
 close:['Đóng','Close'],
 back:['Quay lại báo cáo','Back to report'],
 empty:['Chưa có nội dung','No content yet'],
 none:['Không có.','None.'],
 ready:['Đã hoàn thành các mục bắt buộc','All required items completed'],
 unfinished:['Mục bắt buộc hoàn thành','Required items completed'],
 confirmed:['Số liệu đã được xác nhận','Figures confirmed'],
 unconfirmed:['Số liệu chưa được xác nhận','Figures not confirmed'],
 content:['Nội dung','Item'],
 quantity:['Số lượng','Quantity'],
 organization:['Công tác tổ chức','Organisation'],
 rules:['Thực hiện nội quy, nề nếp giáo viên','Compliance with school and professional regulations'],
 development:['Công tác bồi dưỡng thường xuyên','Continuing professional development'],
 stats:['Số liệu chuyên môn','Professional statistics'],
 monthly:['Tình hình thực hiện chuyên môn trong tháng','Professional activities during the month'],
 plan:['Kế hoạch thực hiện trong thời gian tới','Plans for the coming period'],
 recommendations:['Một số ý kiến, kiến nghị (nếu có)','Comments and recommendations (if any)'],
 optional:['Không bắt buộc','Optional'],
 pending:['Chưa hoàn thành','Incomplete'],
 done:['Đã hoàn thành','Complete'],
};
const SECTIONS=['organization','stats','monthly','plan','recommendations'];
const STATUS_EN={draft:'Draft',submitted:'Submitted',revision:'Revision requested',approved:'Approved'};
function Paragraph({value,empty}){const v=String(value??'');return <p className={'mr-doc-text'+(v.trim()?'':' is-empty')} data-user-content>{v.trim()?v:empty}</p>;}
export default function MonthlyReportDocumentPreview({payload,context,user,report,onClose}){
 const dialog=useRef(null),scroll=useRef(null),sections=useRef([]),closeRef=useRef(onClose);
 closeRef.current=onClose;
 const [active,setActive]=useState(0);
 const en=typeof document!=='undefined'&&document.documentElement.lang==='en';
 const t=key=>COPY[key][en?1:0];
 const completion=reportCompletion(payload),checks=completion.checks||[];
 const done=[Boolean(checks[0]&&checks[1]),Boolean(checks[2]),Boolean(checks[3]),Boolean(checks[4]),Boolean(String(payload.recommendationNarrative||'').trim())];
 const status=report?.status||'draft';
 const month=en?new Intl.DateTimeFormat('en',{month:'long',year:'numeric'}).format(new Date(payload.month+'-01T12:00:00')):reportMonthLabel(payload.month);
 const teacher=user?.full_name||user?.name||user?.email||t('teacher');
 useLayoutEffect(()=>{
  const el=dialog.current;if(!el)return;
  const previous=document.activeElement;
  // Native modal top layer: independent of editor overflow, fixed footer and global transforms.
  if(!el.open){if(typeof el.showModal==='function')el.showModal();else el.setAttribute('open','');}
  return()=>{if(el.open&&typeof el.close==='function')el.close();if(previous?.isConnected)previous.focus({preventScroll:true});};
 },[]);
 const jump=index=>{
  const box=scroll.current,target=sections.current[index];if(!box||!target)return;
  const y=target.getBoundingClientRect().top-box.getBoundingClientRect().top+box.scrollTop-14;
  box.scrollTo({top:Math.max(0,y),behavior:window.matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'});setActive(index);
 };
 const updateActive=()=>{
  const box=scroll.current;if(!box)return;const top=box.getBoundingClientRect().top+42;let index=0;
  sections.current.forEach((node,i)=>{if(node&&node.getBoundingClientRect().top<=top)index=i;});
  if(box.scrollTop+box.clientHeight>=box.scrollHeight-4&&box.scrollTop>0)index=SECTIONS.length-1;
  setActive(index);
 };
 if(typeof document==='undefined')return null;
 return createPortal(<dialog ref={dialog} className="mr-doc-dialog" aria-label={t('title')} onCancel={e=>{e.preventDefault();closeRef.current();}} onClick={e=>{if(e.target===e.currentTarget)closeRef.current();}} data-i18n-ignore>
  <div className="mr-doc-frame">
   <header className="mr-doc-toolbar"><div className="mr-doc-toolbar-title"><FileText/><div><small>REPORT STUDIO</small><h2>{t('title')}</h2></div></div><div className="mr-doc-toolbar-right"><span>{month}</span><button type="button" autoFocus aria-label={t('close')} onClick={()=>closeRef.current()}><X/></button></div></header>
   <div className="mr-doc-layout">
    <nav className="mr-doc-nav" aria-label={t('nav')}>
     <h3>{t('nav')}</h3>
     {SECTIONS.map((key,i)=><button type="button" key={key} aria-current={active===i?'location':undefined} className={active===i?'is-current':''} onClick={()=>jump(i)}><span className="mr-doc-nav-number">{String(i+1).padStart(2,'0')}</span><span><strong>{t(key)}</strong><small>{done[i]?t('done'):i===4?t('optional'):t('pending')}</small></span>{done[i]?<CheckCircle2/>:<ChevronRight/>}</button>)}
     <div className="mr-doc-progress"><strong>{completion.percent}%</strong><div><i style={{width:completion.percent+'%'}}/></div><small>{completion.completed}/{completion.total} · {t('unfinished')}</small></div>
    </nav>
    <div className="mr-doc-scroll" ref={scroll} onScroll={updateActive} tabIndex={0} aria-label={t('title')}>
     <article className="mr-doc-paper">
      <div className="mr-doc-masthead"><div className="mr-doc-kicker"><span>@augustophile</span><span>{payload.schoolYear}</span></div><h1>{t('heading')}</h1><div className="mr-doc-month-title">{month}</div><div className="mr-doc-meta"><div><small>{t('teacher')}</small><strong data-user-content>{teacher}</strong></div><div><small>{t('department')}</small><strong data-user-content>{context?.departmentName||'—'}</strong></div><div><small>{t('year')}</small><strong>{payload.schoolYear}</strong></div><div className={'mr-doc-status is-'+status}>{en?STATUS_EN[status]:REPORT_STATUS[status]||status}</div></div></div>
      {SECTIONS.map((key,i)=><section key={key} className="mr-doc-section" ref={node=>{sections.current[i]=node;}} aria-labelledby={'mr-doc-section-'+i}>
       <h2 id={'mr-doc-section-'+i}><span>{String(i+1).padStart(2,'0')}</span>{t(key)}</h2>
       {i===0&&<><h3>{t('rules')}</h3><Paragraph value={payload.organizationNarrative} empty={t('empty')}/><h3>{t('development')}</h3><Paragraph value={payload.professionalDevelopmentNarrative} empty={t('empty')}/></>}
       {i===1&&<><table className="mr-doc-table"><thead><tr><th scope="col">{t('content')}</th><th scope="col">{t('quantity')}</th></tr></thead><tbody>{PROFESSIONAL_STAT_DEFINITIONS.map(({key,label})=><tr key={key}><td>{translateLegacyUi(label,en?'en':'vi')}</td><td>{Number(payload.professionalStats?.[key]||0)}</td></tr>)}</tbody></table><p className={'mr-doc-confirm'+(payload.professionalStatsConfirmed?' is-confirmed':'')}>{payload.professionalStatsConfirmed?t('confirmed'):t('unconfirmed')}</p></>}
       {i===2&&<Paragraph value={payload.monthlyProfessionalNarrative} empty={t('empty')}/>}
       {i===3&&<Paragraph value={payload.nextPlanNarrative} empty={t('empty')}/>}
       {i===4&&<Paragraph value={payload.recommendationNarrative} empty={t('none')}/>}
      </section>)}
      <div className="mr-doc-end"><span>@augustophile</span><span>{month}</span></div>
     </article>
    </div>
   </div>
   <footer className="mr-doc-footer"><span>{completion.ready?t('ready'):completion.completed+'/'+completion.total+' · '+t('unfinished')}</span><button type="button" onClick={()=>closeRef.current()}>{t('back')}</button></footer>
  </div>
 </dialog>,document.body);
}
