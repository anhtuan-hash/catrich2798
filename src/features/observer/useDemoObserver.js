import {useEffect,useState,useRef} from 'react';
import {supabase} from '../../utils/supabase.js';
export const NATIVE_OBSERVER_ENABLED=import.meta.env.VITE_DEMO_NATIVE_OBSERVER==='true';
export function eligibleObserver(actor){
 return NATIVE_OBSERVER_ENABLED&&actor?.provider==='supabase'&&actor?.role==='teacher'&&actor?.approved===true&&String(actor.email||'').toLowerCase()==='demo@accounts.brianenglish.studio';
}
export function useDemoObserver(actor){
 const eligible=eligibleObserver(actor);
 const [identity,setIdentity]=useState(null),[status,setStatus]=useState('idle');
 const generation=useRef(0);
 const exit=()=>{generation.current++;setIdentity(null);setStatus('idle');};
 useEffect(()=>{
   exit();
   if(!eligible)return;
   const enter=async()=>{
     const run=++generation.current;
     setStatus('checking');
     try{
       const {data,error}=await supabase.rpc('av_admin_observer_read',{p_module:'access'});
       if(error||data?.allowed!==true)throw Error('denied');
       if(generation.current===run){setIdentity(actor.id);setStatus('active');window.location.hash='#/tool/gradebook-studio';}
     }catch{if(generation.current===run){setIdentity(null);setStatus('denied');}}
   };
   window.addEventListener('av-demo-observer-open',enter);
   return()=>{generation.current++;window.removeEventListener('av-demo-observer-open',enter);};
 },[eligible,actor?.id]);
 const active=eligible&&identity===actor?.id&&status==='active';
 useEffect(()=>{
   if(!active)return;
   let alive=true;
   const check=async()=>{
     try{
       const {data,error}=await supabase.rpc('av_admin_observer_read',{p_module:'access'});
       if(error||data?.allowed!==true)throw Error('revoked');
     }catch{if(alive){generation.current++;setIdentity(null);setStatus('denied');}}
   };
   const timer=window.setInterval(check,30000);
   return()=>{alive=false;window.clearInterval(timer);};
 },[active,identity]);
 return {active,status,exit,eligible};
}
