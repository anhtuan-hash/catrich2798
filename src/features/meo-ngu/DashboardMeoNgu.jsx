import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from '../koi-garden/access.mjs';
import './meo-ngu.css';
const Cat=lazy(()=>import('./MeoNgu.jsx'));
export default function DashboardMeoNgu({currentUser,language='vi'}){
 if(!canUseKoiGarden(currentUser)||currentUser?.approved!==true)return null;
 return <Deferred key={currentUser.id} currentUser={currentUser} language={language}/>;
}
function Deferred({currentUser,language}){
 const ref=useRef(null),[activated,setActivated]=useState(false);
 useEffect(()=>{if(activated||!ref.current)return;if(!('IntersectionObserver' in window)){setActivated(true);return}const observer=new IntersectionObserver(entries=>{if(entries.some(e=>e.isIntersecting)){setActivated(true);observer.disconnect()}},{rootMargin:'160px'});observer.observe(ref.current);return()=>observer.disconnect()},[activated]);
 return <section ref={ref} className="mn-section" aria-label={language==='en'?'Imperial Cat':'Mèo Ngự'}>
 {activated?<AppErrorBoundary compact scope="dashboard-meo-ngu" label="Mèo Ngự"><Suspense fallback={<div className="mn-placeholder" role="status">{language==='en'?'Opening Imperial Cat…':'Đang mở Mèo Ngự…'}</div>}><Cat currentUser={currentUser} language={language}/></Suspense></AppErrorBoundary>:<div className="mn-placeholder"><button type="button" onClick={()=>setActivated(true)}>{language==='en'?'Visit the imperial cat':'Ghé thăm Mèo Ngự'}</button></div>}
 </section>;
}
