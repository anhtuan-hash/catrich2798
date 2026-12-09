import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Compass, Search, X, BarChart3, Settings2 } from 'lucide-react';

const GRADES=[10,11,12];
function lockPortalNumber(node) {
  if (!node) return;
  node.style.setProperty('font-family', '"Times New Roman", Georgia, serif', 'important');
  node.style.setProperty('font-weight', '600', 'important');
  node.style.setProperty('font-style', 'normal', 'important');
}

export default function HomeCinematic({ hero, language, practicesByGrade, practiceLoading, practiceError, onRetry, onOpenPractice, isOpen, canManagePractice, onManage, onStatistics, explorer, slideshow }) {
  const vi=language!=='en';
  const [panel,setPanel]=useState(null);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState('alpha');
  const stage=useRef(null), dialog=useRef(null), previousFocus=useRef(null);
  const close=()=>{dialog.current?.close();setPanel(null);requestAnimationFrame(()=>previousFocus.current?.focus({preventScroll:true}));};
  const show=(value,event)=>{previousFocus.current=event.currentTarget;setQuery('');setPanel(value);};
  useEffect(()=>{if(panel!==null&&!dialog.current?.open)dialog.current?.showModal();},[panel]);
  useLayoutEffect(()=>{
    const node=stage.current;
    if(!node)return;
    const footer=node.closest('.app-shell')?.querySelector('[data-app-shell-footer]');
    let frame=0;
    // One coordinate plane for the 2:1 master image, gates and waterline.
    // Constrain the panorama to a modest aspect-ratio range; never crop its river.
    const measure=()=>{
      frame=0;
      const rect=node.getBoundingClientRect();
      const footerHeight=footer?.getBoundingClientRect().height||0;
      const available=Math.max(300,Math.floor((window.visualViewport?.height||window.innerHeight)-rect.top-footerHeight-4));
      const width=Math.max(1,rect.width);
      const sceneHeight=width<=800?Math.max(600,rect.height):available;
      const artWidth=Math.min(width,sceneHeight*2.2);
      const artHeight=Math.min(sceneHeight,artWidth/1.8);
      node.style.setProperty('--av-scene-height',available+'px');
      node.style.setProperty('--av-art-width',artWidth+'px');
      node.style.setProperty('--av-art-height',artHeight+'px');
      node.dataset.avWide=String(width>800 && width/sceneHeight>2.2);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    if(footer)observer?.observe(footer);
    observer?.observe(node);
    const chrome=node.closest('.app-shell')?.querySelector('.bes-top-chrome');if(chrome)observer?.observe(chrome);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready?.then(schedule);measure();
    return()=>{observer?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};
  },[]);
  const selected=GRADES.includes(panel)?panel:null;
  const items=selected?[...(practicesByGrade[selected]||[])].filter(i=>String(i.title||'').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='alpha'?String(a.title||'').localeCompare(String(b.title||''),vi?'vi':'en',{numeric:true}):new Date(b.opens_at||b.published_at||b.created_at||0)-new Date(a.opens_at||a.published_at||a.created_at||0)):[];
  return <div className="av-cinematic-home" ref={stage} aria-label={vi?'Trang chủ AUGUSTVERSE':'AUGUSTVERSE home'}>
    <div className="av-scene-hero">{hero}</div>
    <div className="av-scene-waterlight" aria-hidden="true">
      <img src="/assets/home/cinematic-v2/05_light_platform.webp" alt="" decoding="async"/>
      <svg className="av-waterlight-ring" viewBox="0 0 1000 145" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id="av-ring-gold" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff3c4"/><stop offset=".47" stopColor="#fffdf3"/><stop offset="1" stopColor="#efb66b" stopOpacity=".6"/></linearGradient><filter id="av-ring-glow" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="#ffda91" strokeWidth="10" opacity=".75" filter="url(#av-ring-glow)"/>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="url(#av-ring-gold)" strokeWidth="1.5" opacity=".87"/>
        <path d="M15 65 C145 123 790 135 985 91" stroke="url(#av-ring-gold)" strokeWidth="1.2" opacity=".64"/>
      </svg>
    </div>
    <section className="av-scene-portals" data-guest-allow="public-weekly-practice" aria-label={vi?'Bài tập tiếng Anh theo khối':'English practice by grade'}>
      {GRADES.map(grade=><button key={grade} type="button" className={'av-grade-portal grade-'+grade} onClick={e=>show(grade,e)} aria-label={(vi?'Mở bài tập Tiếng Anh ':'Open English practice grade ')+grade}>
        <img className="av-portal-art" src={'/assets/home/cinematic-v2/0'+(grade-8)+'_portal_grade'+grade+'.webp'} alt="" decoding="async"/>
        <strong className="av-portal-number" data-av-editorial-type="grade" ref={lockPortalNumber}>{grade}</strong>
        <span className="av-portal-arrow"><ArrowRight size={20}/></span>
        <span className="av-portal-reflection" aria-hidden="true"/>
      </button>)}
    </section>
    <div className="av-scene-tools" data-guest-allow="public-home-navigation"><button type="button" onClick={e=>show('explore',e)}><Compass size={16}/>{vi?'Khám phá':'Explore'}</button></div>
    {canManagePractice&&<div className="av-scene-admin"><button type="button" onClick={onStatistics}><BarChart3 size={15}/>{vi?'Thống kê TTCM':'Statistics'}</button><button type="button" onClick={onManage}><Settings2 size={15}/>{vi?'Quản lý bài tuần':'Manage lessons'}</button></div>}
    <dialog ref={dialog} className="av-scene-dialog" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}} aria-labelledby="av-scene-dialog-title" data-guest-allow={selected?"public-weekly-practice":"public-home-navigation"}>
      {panel!==null&&<div className="av-scene-dialog-inner"><header><div><small>AUGUSTVERSE / {selected?'WEEKLY ENGLISH PRACTICE':'DISCOVERY'}</small><h2 id="av-scene-dialog-title">{selected?(vi?'Tiếng Anh ':'English ')+selected:(vi?'Không gian khám phá':'Discovery')}</h2></div>{selected && !practiceLoading && !practiceError && <span className="av-dialog-lesson-total">{(practicesByGrade[selected]||[]).length}{vi?' bài luyện tập':' lessons'}</span>}<button type="button" className="av-scene-close" onClick={close} aria-label={vi?'Đóng':'Close'}><X size={21}/></button></header>
      {selected?<><div className="av-practice-search"><label><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={vi?'Tìm bài tập…':'Search lessons…'}/></label><select value={sort} onChange={e=>setSort(e.target.value)} aria-label={vi?'Sắp xếp':'Sort'}><option value="alpha">ABC</option><option value="date">{vi?'Ngày công bố':'Publication date'}</option></select></div>
      <div className="av-practice-list">{practiceLoading?<p role="status">{vi?'Đang tải bài tập…':'Loading lessons…'}</p>:practiceError?<button type="button" onClick={onRetry}>{vi?'Không tải được. Thử lại':'Could not load. Retry'}</button>:items.length===0?<p>{vi?'Không tìm thấy bài tập.':'No lessons found.'}</p>:items.map(item=><button type="button" key={item.id} onClick={()=>{close();onOpenPractice(item);}}><span><b>{item.title}</b><small>{isOpen(item)?(vi?'Mở bài luyện tập':'Open practice'):(vi?'Xem lịch công bố':'Publication schedule')}</small></span>{isOpen(item)?<ArrowRight size={18}/>:<CalendarDays size={18}/>}</button>)}</div></>:<div className="av-scene-explorer">{slideshow}{explorer}</div>}</div>}
    </dialog>
  </div>;
}
