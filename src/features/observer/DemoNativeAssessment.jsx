import React,{useEffect,useState} from 'react';
import {LessonCheckObserverLibrary} from '../../pages/LessonCheckStudio.jsx';
import {listLessonCheckActivities} from '../../utils/lessonCheckActivities.js';
import {supabase} from '../../utils/supabase.js';
import {eligibleObserver} from './useDemoObserver.js';

// Catalog metadata and manual thumbnails already use the site's approved-user
// read API. The observer gate is independently checked before invoking it.
export default function DemoNativeAssessment({actor,language='vi',hueEditorial}){
 const eligible=eligibleObserver(actor),vi=language==='vi';
 const [activities,setActivities]=useState(null),[failed,setFailed]=useState(false),[revision,setRevision]=useState(0);
 useEffect(()=>{
   let live=true;setActivities(null);setFailed(false);
   if(!eligible)return;
   (async()=>{
     try{
       const {data,error}=await supabase.rpc('av_admin_observer_read',{p_module:'access'});
       if(error||data?.allowed!==true)throw Error('denied');
       const result=await listLessonCheckActivities();
       if(!result.ok)throw Error('unavailable');
       if(live)setActivities(result.activities);
     }catch{if(live){setActivities(null);setFailed(true);}}
   })();
   return()=>{live=false};
 },[eligible,actor?.id,revision]);
 if(!eligible)return null;
 if(failed)return <div className="lcs-page" role="alert">{vi?'Không thể tải kho hoạt động.':'Activity library unavailable.'} <button type="button" onClick={()=>setRevision(n=>n+1)}>{vi?'Thử lại':'Retry'}</button></div>;
 if(!activities)return <div className="lcs-page" role="status">{vi?'Đang tải kho hoạt động…':'Loading activity library…'}</div>;
 return <LessonCheckObserverLibrary activities={activities} language={language} hueEditorial={hueEditorial} onReports={()=>{window.location.hash='#/tool/brian-team';}}/>;
}
