import React, {forwardRef,useEffect,useRef} from 'react';
import {readMotionDuration} from '../../../utils/globalMotionSystem.js';
const join=(a,b)=>[a,b].filter(Boolean).join(' ');
export const DataTable=forwardRef(function DataTable({className,children,...props},ref){
 return <div ref={ref} className={join('aug-data-scroll',className)} {...props}>{children}</div>;
});
export const ScoreField=forwardRef(function ScoreField({className,...props},ref){
 return <input ref={ref} className={join('aug-score-field',className)} {...props}/>;
});
export function WorkspaceToolbar({className,children,...props}){
 return <div className={join('aug-toolbar',className)} {...props}>{children}</div>;
}
export function SectionPanel({className,children,...props}){
 return <section className={join('aug-panel',className)} {...props}>{children}</section>;
}
export function MetricCard({icon:Icon,value,label}){
 return <article className="aug-metric">{Icon?<Icon size={21} aria-hidden="true"/>:null}<div><strong>{value}</strong><span>{label}</span></div></article>;
}
export const PrimaryButton=forwardRef(function PrimaryButton({className,children,...props},ref){
 return <button ref={ref} className={join('aug-button aug-button-primary',className)} {...props}>{children}</button>;
});
export const SecondaryButton=forwardRef(function SecondaryButton({className,children,...props},ref){
 return <button ref={ref} className={join('aug-button',className)} {...props}>{children}</button>;
});

export function Drawer({open,onClose,title,children}){
 const ref=useRef(null);
 useEffect(()=>{
  const el=ref.current;if(!el)return;
  if(open){el.inert=false;el.dataset.motionPhase='enter';if(!el.open)el.showModal();return;}
  if(!el.open)return;
  const duration=readMotionDuration('drawer','exit');
  if(!duration){el.close();return;}
  el.inert=true;el.dataset.motionPhase='exit';
  const timer=window.setTimeout(()=>{if(el.open)el.close();},duration+30);
  return ()=>window.clearTimeout(timer);
 },[open]);
 return <dialog ref={ref} className="aug-drawer" data-motion-managed="" data-motion-kind="drawer" aria-label={title} onCancel={ev=>{ev.preventDefault();onClose();}} onClick={ev=>{if(ev.target===ev.currentTarget)onClose();}}>
   <div className="aug-drawer-inner"><header className="aug-drawer-head"><h2>{title}</h2><SecondaryButton type="button" onClick={onClose}>Đóng</SecondaryButton></header>{children}</div>
 </dialog>;
}
