import React, { useLayoutEffect, useRef, useState } from 'react';
import { Home, BookOpen, CalendarCheck, Users, GraduationCap, FileUp, ChartNoAxesCombined, ShieldAlert, ClipboardList, FileDown, History, Settings, BookOpenCheck, Pencil, Menu, X } from 'lucide-react';
export const SCREENS = [
 ['overview',Home,'Tổng quan','Overview'], ['grades',BookOpen,'Sổ điểm chính khóa','Gradebook'],
 ['classes',CalendarCheck,'Lớp & phân công','Classes'], ['students',Users,'Danh sách học sinh','Students'],
 ['mock',GraduationCap,'Sổ điểm thi thử','Mock exams'], ['import',FileUp,'Nhập điểm hàng loạt','Import'],
 ['analysis',ChartNoAxesCombined,'Phân tích học tập','Analytics'], ['alerts',ShieldAlert,'Cảnh báo & can thiệp','Interventions'],
 ['rubric',ClipboardList,'Đánh giá Rubric','Rubrics'], ['reports',FileDown,'Báo cáo & xuất file','Reports'],
 ['audit',History,'Chốt điểm & nhật ký','Audit & lock'], ['settings',Settings,'Thiết lập','Settings']
];
export function GradebookSidebar({screen,vi,hasWorkspace,onNavigate}) {
 const [compact,setCompact]=useState(()=>typeof window!=='undefined'&&window.matchMedia('(max-width:1023px)').matches);
 const [open,setOpen]=useState(false);
 const dialog=useRef(null);
 useLayoutEffect(()=>{
   const query=window.matchMedia('(max-width:1023px)');
   const sync=()=>{setCompact(query.matches);setOpen(false);};
   query.addEventListener('change',sync);return()=>query.removeEventListener('change',sync);
 },[]);
 useLayoutEffect(()=>{const el=dialog.current;if(!el)return;if(open&&!el.open)el.showModal();else if(!open&&el.open)el.close();},[open,compact]);
 const label=vi?'Điều hướng Sổ điểm':'Gradebook navigation';
 const navigation=<>
   <div className="aug-brand"><BookOpenCheck size={24} aria-hidden="true"/><strong>AUGUSTVERSE</strong>{compact?<button className="aug-nav-close" type="button" aria-label={vi?'Đóng':'Close'} onClick={()=>setOpen(false)}><X size={18}/></button>:null}</div>
   <nav>{SCREENS.map(([id,Icon,v,e],i)=><button key={id} type="button" title={vi?v:e} aria-label={vi?v:e}
     disabled={!hasWorkspace&&!['classes','overview','settings'].includes(id)} aria-current={screen===id?'page':undefined}
     onClick={()=>{onNavigate(id);if(compact)setOpen(false);}}><Icon size={18} aria-hidden="true"/><span>{vi?v:e}</span><small>{String(i+1).padStart(2,'0')}</small></button>)}</nav>
 </>;
 return compact?<><button className="aug-nav-trigger" type="button" aria-label={label} aria-expanded={open} onClick={()=>setOpen(true)}><Menu size={18}/><strong>AUGUSTVERSE</strong></button>
   <dialog ref={dialog} className="aug-sidebar aug-sidebar-drawer" aria-label={label} onCancel={e=>{e.preventDefault();setOpen(false);}} onClick={e=>{if(e.target===e.currentTarget)setOpen(false);}}><div className="aug-sidebar-drawer-body">{navigation}</div></dialog></>:<aside className="aug-sidebar" aria-label={label}>{navigation}</aside>;
}
export function GradebookHero({screen,vi,studentCount,subject,schoolYear,config,resolved,loadState,hasMedia,canEdit,onEdit,children}) {
 const title=SCREENS.find(x=>x[0]===screen)?.[vi?2:3]||'Sổ điểm';
 const useCustom=resolved&&hasMedia;
 const source=useCustom?config.backgroundUrl:'/assets/hue-editorial/collection-2026/04-dien-thai-hoa.webp';
 const artStyle=useCustom?{objectFit:config.backgroundFit,objectPosition:config.positionX+'% '+config.positionY+'%',opacity:config.opacity/100}:undefined;
 return <section className="aug-hero" data-hero-screen={screen} data-hero-media={useCustom?'custom':'default'} data-ags-contained-hero="true" data-av-size-exclude="true" data-hero-config={resolved?'ready':loadState} aria-label="Sổ điểm">
   {(resolved||loadState==='error')?<div className="aug-hero-art" aria-hidden="true">
     {useCustom&&config.backgroundType==='video'?<video src={source} style={artStyle} autoPlay muted loop playsInline preload="metadata"/>:
       <img src={source} srcSet={!useCustom?'/assets/hue-editorial/collection-2026/04-dien-thai-hoa@2x.webp 2x':undefined} style={artStyle} alt="" decoding="async" loading="eager"/>}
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
   // The mobile shell can intentionally give the chrome wrapper zero height,
   // while its fixed/overflowing navigation children still occupy the viewport.
   const chromeElements=()=>Array.from(document.querySelectorAll('.bes-top-chrome,.bes-top-chrome .brian-nav,.bes-top-chrome .brian-nav__primary,.bes-mobile-topbar')).filter(node=>{
     const rect=node.getBoundingClientRect(),style=getComputedStyle(node);
     return rect.width>0&&rect.height>0&&style.display!=='none'&&style.visibility!=='hidden';
   });
   let frame=0;
   const measure=()=>{
     const scrollY=window.scrollY;
     const compact=window.matchMedia('(max-width:1023px)').matches;
     const currentGap=parseFloat(element.style.getPropertyValue('--gb-chrome-gap'))||0;
     const chromeBottom=Math.ceil(Math.max(0,...chromeElements().map(node=>node.getBoundingClientRect().bottom)));
     element.style.setProperty('--gb-chrome-bottom',Math.ceil(chromeBottom)+'px');
     if(compact){
       // A real grid row reserves clearance even when a global stylesheet resets margins.
       // Measure the route's initial viewport position, not the document scroll offset.
       const spacer=element.querySelector('.aug-mobile-clearance');
       const top=spacer?.getBoundingClientRect().top??element.getBoundingClientRect().top;
       const gap=Math.max(0,Math.ceil(chromeBottom-top+8));
       element.style.setProperty('--gb-mobile-gap',gap+'px');
       element.style.setProperty('--gb-chrome-gap','0px');
       return;
     }
     const naturalTop=element.getBoundingClientRect().top+scrollY-currentGap;
     const gap=Math.max(0,chromeBottom-naturalTop);
     element.style.setProperty('--gb-chrome-gap',gap+'px');
     element.style.setProperty('--gb-top',Math.max(0,naturalTop+gap)+'px');
   };
   const schedule=()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(measure);};
   measure();schedule();window.addEventListener('resize',schedule);
   const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
   if(element.parentElement)observer?.observe(element.parentElement);
   chromeElements().forEach(node=>observer?.observe(node));
   window.visualViewport?.addEventListener('resize',schedule);
   return()=>{cancelAnimationFrame(frame);window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);observer?.disconnect();};
 },[]);
 return <div ref={ref} className="august-gradebook" data-gradebook-shell="v1" data-bes-keep-search="true">
   <div className="aug-mobile-clearance" aria-hidden="true"/>
   <GradebookSidebar screen={screen} vi={vi} hasWorkspace={hasWorkspace} onNavigate={onNavigate}/>
   <div className="aug-main" data-ags-screen={screen}>{hero}{children}</div>
 </div>;
}
