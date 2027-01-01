import React,{lazy,Suspense,useEffect,useRef,useState} from 'react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from './access.mjs';
import './dashboard-koi.css';
const Garden=lazy(()=>import('./Garden.jsx'));

export default function DashboardKoiGarden({currentUser,language='vi'}){
 if(!canUseKoiGarden(currentUser)||currentUser?.approved!==true)return null;
 return <DirectPond key={currentUser.id} currentUser={currentUser} language={language}/>;
}
function DirectPond({currentUser,language}){
 const ref=useRef(null),[visible,setVisible]=useState(false);
 useEffect(()=>{
  if(visible)return;
  if(!('IntersectionObserver' in window)||!ref.current){setVisible(true);return}
  const observer=new IntersectionObserver(entries=>{
   if(entries.some(entry=>entry.isIntersecting)){setVisible(true);observer.disconnect()}
  },{rootMargin:'300px'});
  observer.observe(ref.current);
  return ()=>observer.disconnect();
 },[visible]);
 const fallback=<div className="dk-loading" role="status">{language==='en'?'Opening Koi Garden…':'Đang mở hồ cá Koi…'}</div>;
 return <section ref={ref} className="dashboard-koi-section dk-direct" aria-label="Koi Garden">
  {visible?<AppErrorBoundary compact scope="dashboard-koi-garden" label="Koi Garden"><Suspense fallback={fallback}><Garden currentUser={currentUser} language={language} embedded initialAction="observe"/></Suspense></AppErrorBoundary>:fallback}
 </section>;
}
