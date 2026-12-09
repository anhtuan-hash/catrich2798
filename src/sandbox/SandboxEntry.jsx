import React,{lazy,Suspense,useEffect,useState} from 'react';
import {initializeAuthSession,subscribeToAuthChanges,logoutUser} from '../utils/auth.js';
import TeacherFirstLoginPasswordGate from '../components/TeacherFirstLoginPasswordGate.jsx';
import {PARENT_ORIGINS} from './isolation.mjs';
const Host=lazy(()=>import('./SandboxHost.jsx'));
export default function SandboxEntry({children}){
  const [user,setUser]=useState(null);
  const [resolved,setResolved]=useState(false);
  useEffect(()=>{
    let active=true;
    const apply=u=>{if(active){setUser(u||null);setResolved(true)}};
    const unsubscribe=subscribeToAuthChanges(apply);
    initializeAuthSession().then(apply,()=>apply(null));
    return()=>{active=false;unsubscribe?.()};
  },[]);
  if(!resolved)return <div role="status" style={{padding:24}}>Augustverse · Loading…</div>;
  const sandbox=user?.provider==='supabase'&&user?.approved===true&&String(user.email||'').toLowerCase()==='vanthanhpek@accounts.brianenglish.studio'&&PARENT_ORIGINS.includes(location.origin);
  if(!sandbox)return children;
  const exit=async()=>{await logoutUser();window.location.hash='#/home';};
  return <Suspense fallback={<div role="status" style={{padding:24}}>Augustverse · Sandbox…</div>}>
    <Host currentUser={user} language="vi" onExit={exit}/>
    <TeacherFirstLoginPasswordGate currentUser={user} language="vi" />
  </Suspense>;
}
