import React, { useLayoutEffect, useRef } from 'react';
import { Home, BookOpen, CalendarCheck, Users, GraduationCap, FileUp, ChartNoAxesCombined, ShieldAlert, ClipboardList, FileDown, History, Settings, BookOpenCheck, Pencil } from 'lucide-react';
export const SCREENS = [
 ['overview',Home,'Tổng quan','Overview'], ['grades',BookOpen,'Sổ điểm chính khóa','Gradebook'],
 ['classes',CalendarCheck,'Lớp & phân công','Classes'], ['students',Users,'Danh sách học sinh','Students'],
 ['mock',GraduationCap,'Sổ điểm thi thử','Mock exams'], ['import',FileUp,'Nhập điểm hàng loạt','Import'],
 ['analysis',ChartNoAxesCombined,'Phân tích học tập','Analytics'], ['alerts',ShieldAlert,'Cảnh báo & can thiệp','Interventions'],
 ['rubric',ClipboardList,'Đánh giá Rubric','Rubrics'], ['reports',FileDown,'Báo cáo & xuất file','Reports'],
 ['audit',History,'Chốt điểm & nhật ký','Audit & lock'], ['settings',Settings,'Thiết lập','Settings']
];
export function GradebookSidebar({screen,vi,hasWorkspace,onNavigate}) {
 return <aside className="aug-sidebar" aria-label="Điều hướng Sổ điểm">
   <div className="aug-brand"><BookOpenCheck size={24} aria-hidden="true"/><strong>AUGUSTVERSE</strong></div>
   <nav>{SCREENS.map(([id,Icon,v,e],i)=><button key={id} type="button" title={vi?v:e} aria-label={vi?v:e}
     disabled={!hasWorkspace&&!['classes','overview','settings'].includes(id)} aria-current={screen===id?'page':undefined}
     onClick={()=>onNavigate(id)}><Icon size={18} aria-hidden="true"/><span>{vi?v:e}</span><small>{String(i+1).padStart(2,'0')}</small></button>)}</nav>
 </aside>;
}
export function GradebookHero({screen,vi,studentCount,subject,schoolYear,config,resolved,loadState,hasMedia,canEdit,onEdit,children}) {
 const title=SCREENS.find(x=>x[0]===screen)?.[vi?2:3]||'Sổ điểm';
 const useCustom=resolved&&hasMedia;
 const source=useCustom?config.backgroundUrl:'/assets/hue-editorial/collection-2026/04-dien-thai-hoa.webp';
 const artStyle=useCustom?{objectFit:config.backgroundFit,objectPosition:config.positionX+'% '+config.positionY+'%',opacity:config.opacity/100}:undefined;
 return <section className="aug-hero" data-ags-contained-hero="true" data-av-size-exclude="true" data-hero-config={resolved?'ready':loadState} aria-label="Sổ điểm">
   {(resolved||loadState==='error')?<div className="aug-hero-art" aria-hidden="true">
     {useCustom&&config.backgroundType==='video'?<video src={source} style={artStyle} autoPlay muted loop playsInline preload="metadata"/>:
       <img src={source} style={artStyle} alt="" decoding="async" loading="eager"/>}
   </div>:null}
   <div className="aug-hero-content"><h1 style={useCustom?{color:config.headingColor}:undefined}>{title}</h1>
     <div className="aug-meta"><span>{studentCount} {vi?'học sinh':'students'}</span><span>{subject||(vi?'Chưa có môn':'No subject')}</span><span>{schoolYear}</span></div>
     {children}
   </div>
   {canEdit?<button className="aug-hero-edit" type="button" disabled={!resolved} onClick={onEdit}
     aria-label={vi?'Chỉnh sửa hình nền Sổ điểm':'Customize Gradebook background'} title={vi?'Chỉnh sửa hình nền Sổ điểm':'Customize Gradebook background'}><Pencil size={16}/></button>:null}
 </section>;
}
export function ScrollArea({screen,children}){
 const ref=useRef(null);
 useLayoutEffect(()=>{if(ref.current)ref.current.scrollTop=0;},[screen]);
 return <div ref={ref} className="aug-scroll-area" data-screen={screen}>{children}</div>;
}
export function GradebookShell({screen,vi,hasWorkspace,onNavigate,hero,children}){
 const ref=useRef(null);
 useLayoutEffect(()=>{
   const element=ref.current;if(!element)return;
   const measure=()=>{const top=Math.max(0,element.getBoundingClientRect().top+window.scrollY);element.style.setProperty('--gb-top',top+'px');};
   measure();window.addEventListener('resize',measure);
   const observer=typeof ResizeObserver==='function'?new ResizeObserver(measure):null;
   if(element.parentElement)observer?.observe(element.parentElement);
   return()=>{window.removeEventListener('resize',measure);observer?.disconnect();};
 },[]);
 return <div ref={ref} className="august-gradebook" data-gradebook-shell="v1">
   <GradebookSidebar screen={screen} vi={vi} hasWorkspace={hasWorkspace} onNavigate={onNavigate}/>
   <div className="aug-main" data-ags-screen={screen}>{hero}{children}</div>
 </div>;
}
