import React,{useEffect,useState} from 'react';
import WebAppsRedesign from '../../pages/WebAppsRedesign.jsx';
import {supabase} from '../../utils/supabase.js';
import {eligibleObserver} from './useDemoObserver.js';
import {targetFor} from '../../pages/appsDirectoryData.js';

export default function DemoNativeApps({actor,apps,language='vi',hueEditorial,appVisibility}){
 const eligible=eligibleObserver(actor),vi=language==='vi';
 const [config,setConfig]=useState(null),[loaded,setLoaded]=useState(false),[failed,setFailed]=useState(false),[notice,setNotice]=useState('');
 useEffect(()=>{
   let alive=true;setConfig(null);setLoaded(false);setFailed(false);
   if(!eligible)return;
   (async()=>{
     try{
       const access=await supabase.rpc('av_admin_observer_read',{p_module:'access'});
       if(access.error||access.data?.allowed!==true)throw Error('denied');
       const {data,error}=await supabase.from('bes_launcher_settings').select('config').eq('id','default').maybeSingle();
       if(error)throw error;
       if(live){const raw=data?.config;setConfig(typeof raw==='string'?JSON.parse(raw):raw||null);setLoaded(true);}
     }catch{if(live)setFailed(true);}
   })();
   return()=>{alive=false};
 },[eligible,actor?.id]);
 const open=item=>{
   const target=targetFor(item);
   if(typeof target==='string'&&target.startsWith('#/')){setNotice('');window.location.hash=target;}
   else setNotice(vi?'Ứng dụng bên ngoài chưa có chế độ quan sát được cấp quyền.':'External app observer access is not configured.');
 };
 if(!eligible)return null;
 if(failed)return <p role="alert">{vi?'Không thể tải cấu hình ứng dụng.':'App configuration unavailable.'}</p>;
 if(!loaded)return <p role="status">{vi?'Đang tải ứng dụng…':'Loading apps…'}</p>;
 return <>{notice&&<p role="status">{notice}</p>}<WebAppsRedesign apps={apps} currentUser={actor} language={language} hueEditorial={hueEditorial} appVisibility={appVisibility} observerConfig={config} observerOpen={open}/></>;
}
