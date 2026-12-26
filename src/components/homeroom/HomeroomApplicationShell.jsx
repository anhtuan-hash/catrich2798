import React, { useEffect, useRef } from 'react';
import { HOMEROOM_TABS } from '../../data/homeroom.js';
import { isSubjectClass } from '../../utils/homeroomClassTypes.js';

export default function HomeroomApplicationShell({ active, language = 'vi', workspace, navigation, children }) {
  const vi = language === 'vi';
  const tab = HOMEROOM_TABS.find(item => item.key === active);
  const label = isSubjectClass(workspace) && active === 'classes' ? (vi ? 'Quản lý lớp' : 'Class management') : (vi ? tab?.titleVi : tab?.title);
  const shellRef = useRef(null);
  const scrollRef = useRef(null);
  useEffect(() => {
    const node = shellRef.current;
    if (!node) return undefined;
    let frame = 0;
    const measure = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => {
        const top = node.getBoundingClientRect().top + window.scrollY;
        const footer = document.querySelector('.app-shell > footer, .app-shell .site-footer, .hue-footer');
        const reserve = footer ? footer.getBoundingClientRect().height : 0;
        const available = window.innerHeight - Math.max(0,top) - reserve - 20;
        node.style.setProperty('--hrs-work-height', Math.max(350,Math.min(780,Math.round(available)))+'px');
      });
    };
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    const hero = node.previousElementSibling;
    if (hero) observer?.observe(hero);
    const footer = document.querySelector('.app-shell > footer, .app-shell .site-footer, .hue-footer');
    if (footer) observer?.observe(footer);
    window.addEventListener('resize',measure,{passive:true});
    measure();
    return () => { cancelAnimationFrame(frame); observer?.disconnect(); window.removeEventListener('resize',measure); };
  },[]);
  useEffect(() => { if(scrollRef.current) scrollRef.current.scrollTop=0; },[active,workspace?.id]);
  return <div ref={shellRef} className="hrs-shell hrs-grouped" data-section={active} style={active==='overview'?{height:'auto',maxHeight:'none'}:undefined}>
    {navigation}
    <div className="hrs-main" ref={scrollRef} style={active==='overview'?{maxHeight:'none',height:'auto',overflow:'visible'}:undefined}>
      <header className="hrs-page-heading">
        <div><h2>{label || (vi ? 'Không gian chủ nhiệm' : 'Homeroom studio')}{active === 'attendance' ? <span className="hra-class-title"> {vi ? 'lớp' : 'class'} {workspace?.classProfile?.className || ''}</span> : null}</h2></div>
        {active !== 'overview' ? <span className="hrs-year">{workspace?.classProfile?.schoolYear || '—'}</span> : null}
      </header>
      {children}
    </div>
  </div>;
}

