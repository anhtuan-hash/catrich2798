import React,{useEffect,useRef,useState,Suspense,lazy} from 'react';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {canUseKoiGarden} from './access.mjs';
import './dashboard-koi.css';

const Garden=lazy(()=>import('./Garden.jsx'));

export default function DashboardKoiSection({currentUser,language='vi'}){
 if(!canUseKoiGarden(currentUser)||currentUser?.approved!==true)return null;
 return <DeferredGarden key={currentUser.id} currentUser={currentUser} language={language}/>;
}

function DeferredGarden({currentUser,language}){
 const ref=useRef(null);
 const [activated,setActivated]=useState(false);
 const vi=language!=='en';
 useEffect(()=>{
  if(activated||!ref.current)return;
  if(typeof IntersectionObserver==='undefined'){setActivated(true);return;}
  const io=new IntersectionObserver(entries=>{
   if(entries.some(e=>e.isIntersecting)){setActivated(true);io.disconnect();}
  },{rootMargin:'100px 0px',threshold:0});
  io.observe(ref.current);
  return ()=>io.disconnect();
 },[activated]);
 return <section ref={ref} className="dashboard-koi-section" aria-label={vi?'Vườn cá Koi':'Koi Garden'}>
  {activated?<AppErrorBoundary compact scope="dashboard-koi-garden" label="Koi Garden">
   <Suspense fallback={<div className="dashboard-koi-placeholder" role="status" aria-busy="true">{vi?'Đang mở khu vườn…':'Opening the garden…'}</div>}>
    <Garden currentUser={currentUser} language={language} embedded/>
   </Suspense>
  </AppErrorBoundary>:<div className="dashboard-koi-placeholder">
   <button type="button" onClick={()=>setActivated(true)}>{vi?'Mở vườn cá Koi':'Open Koi Garden'}</button>
  </div>}
 </section>;
}
