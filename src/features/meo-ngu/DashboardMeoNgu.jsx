import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from '../koi-garden/access.mjs';
import './meo-ngu.css';
const Cat=lazy(()=>import('./MeoNgu.jsx'));
const MotionLab=lazy(()=>import('../meo-ngu-motion-lab/MotionLab.jsx'));
export default function DashboardMeoNgu({currentUser,language='vi'}){
 if(!canUseKoiGarden(currentUser)||currentUser?.approved!==true)return null;
 return <Deferred key={currentUser.id} currentUser={currentUser} language={language}/>;
}
function Deferred({currentUser,language}){
 const ref=useRef(null),[activated,setActivated]=useState(false),[lab,setLab]=useState(false);
 useEffect(()=>{if(activated||!ref.current)return;if(!('IntersectionObserver' in window)){setActivated(true);return}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setActivated(true);observer.disconnect()}},{rootMargin:'160px'});observer.observe(ref.current);return()=>observer.disconnect()},[activated]);
 const preview=typeof window!=='undefined'&&(window.location.hostname==='localhost'||window.location.hostname==='127.0.0.1'||window.location.hostname.endsWith('-totienganhpek-1590.vercel.app')&&window.location.hostname!=='catrich2798-totienganhpek-1590.vercel.app');
 return <section ref={ref} className="mn-section" aria-label={language==='en'?'Imperial Cat':'Mèo Ngự'}>
 {activated?<AppErrorBoundary compact scope="dashboard-meo-ngu" label="Mèo Ngự"><Suspense fallback={<div className="mn-placeholder" role="status">{language==='en'?'Opening Imperial Cat…':'Đang mở Mèo Ngự…'}</div>}>{lab&&preview?<MotionLab language={language} onClose={()=>setLab(false)}/>:<Cat currentUser={currentUser} language={language}/>}</Suspense></AppErrorBoundary>:<div className="mn-placeholder"><button type="button" onClick={()=>setActivated(true)}>{language==='en'?'Visit the imperial cat':'Ghé thăm Mèo Ngự'}</button></div>}
 {activated&&preview&&!lab&&<button type="button" className="fml-entry" style={{border:'1px solid #b6a580',borderRadius:999,padding:'9px 16px',marginTop:8,background:'transparent',color:'inherit',cursor:'pointer'}} onClick={()=>setLab(true)}>{language==='en'?'Open True Feline Motion Lab':'Mở True Feline Motion Lab'}</button>}
 </section>;
}
