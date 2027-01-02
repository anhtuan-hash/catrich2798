import React,{useEffect,useRef} from 'react';
import {attachLiquidOptics} from './liquidOptics.mjs';
import {BookOpen,CalendarDays,Crosshair,Flower2,Network} from 'lucide-react';

export const LIQUID_MAIN_IDS = ['dashboard','timetable'];
export const LIQUID_SECONDARY_IDS = ['command','knowledge','focus','koi'];
const ICONS={timetable:CalendarDays,command:Network,knowledge:BookOpen,focus:Crosshair,koi:Flower2};

function tilt(event,motion){
 if(!motion||event.pointerType!=='mouse')return;
 const el=event.currentTarget,root=document.documentElement;
 if(root.dataset.motionEnabled==='false'||root.dataset.motionReduced==='true'||['low','minimal'].includes(root.dataset.performance)||window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches)return;
 const r=el.getBoundingClientRect();if(!r.width||!r.height)return;
 const x=Math.max(0,Math.min(1,(event.clientX-r.left)/r.width)),y=Math.max(0,Math.min(1,(event.clientY-r.top)/r.height));
 el.style.setProperty('--liquid-rx',((.5-y)*9).toFixed(2)+'deg');
 el.style.setProperty('--liquid-ry',((x-.5)*9).toFixed(2)+'deg');
 el.style.setProperty('--liquid-x',(x*100).toFixed(1)+'%');
 el.style.setProperty('--liquid-y',(y*100).toFixed(1)+'%');
}
function untilt(event){
 for(const key of ['--liquid-rx','--liquid-ry','--liquid-x','--liquid-y'])event.currentTarget.style.removeProperty(key);
}
function LiquidObject({id,en,run,motion,quickLabel}){
 const labels={dashboard:'Dashboard',timetable:en?'Schedule':'Thời khóa biểu',command:'Command Center',knowledge:'Knowledge Hub',focus:'Brian Focus',koi:'Koi Garden'};
 const Icon=ICONS[id];
 const label=labels[id];
 return <button type="button" className={'bos-liquid-object bos-liquid-'+id} data-liquid-id={id} data-motion-managed=""
  aria-label={id==='dashboard'?(en?'Open Dashboard':'Mở Dashboard'):id==='timetable'?(en?'Open schedule':'Mở TKB'):label}
  onPointerMove={e=>tilt(e,motion)} onPointerLeave={untilt} onBlur={untilt} onClick={e=>run(id,e)}>
  <span className="bos-liquid-material" aria-hidden="true"/>
  <span className="bos-liquid-reflection" aria-hidden="true"/>
  <span className="bos-liquid-content">
   {id==='dashboard'?<span className="bos-liquid-bars" aria-hidden="true"><i/><i/><i/><i/></span>:<Icon aria-hidden="true" className="bos-liquid-symbol" strokeWidth={1.5}/>}
   <strong>{['command','knowledge','focus','koi'].includes(id)?<>{label.split(' ')[0]}<br/>{label.split(' ').slice(1).join(' ')}</>:label}</strong>
  </span>
  {quickLabel&&['dashboard','timetable'].includes(id)&&<span className="bos-intel-glass-preview" aria-hidden="true">{quickLabel}</span>}
 </button>;
}
export default function LiquidWorkspace({en,allowed,run,motion,quickLabel,liveGlass=false}){
 const section=useRef(null);
 useEffect(()=>{if(liveGlass&&motion&&section.current)return attachLiquidOptics(section.current);},[liveGlass,motion]);
 const primary=LIQUID_MAIN_IDS.filter(allowed),secondary=LIQUID_SECONDARY_IDS.filter(allowed);
 return <section ref={section} className="bos-liquid-workspace" aria-label={en?'Workspace':'Không gian làm việc'} data-primary-count={primary.length} data-secondary-count={secondary.length} data-motion-managed="">
  {primary.includes('dashboard')&&<LiquidObject id="dashboard" en={en} run={run} motion={motion} quickLabel={quickLabel}/>}
  {primary.includes('timetable')&&<LiquidObject id="timetable" en={en} run={run} motion={motion} quickLabel={quickLabel}/>}
  {secondary.length>0&&<div className="bos-liquid-secondary" style={{'--liquid-count':secondary.length}}>{secondary.map(id=><LiquidObject key={id} id={id} en={en} run={run} motion={motion} quickLabel={quickLabel}/>)}</div>}
 </section>;
}

