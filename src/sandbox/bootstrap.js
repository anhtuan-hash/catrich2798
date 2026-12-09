import {PARENT_ORIGINS,SANDBOX_ORIGIN,READY_EVENT,allowedRequest,trustedSeedEvent,validateSeed,simulatedUser} from './isolation.mjs';
import {saveLocalHomeroomWorkspace} from '../utils/homeroomClassWorkspaceStore.js';
import {saveLocalGradebookClass} from '../utils/gradebookWorkspaceStore.js';
import {setCurrentHomeroomWorkspaceId} from '../utils/homeroomStore.js';
import {rememberAssignedHomeroom} from '../utils/homeroomFastEntry.js';
import {OFFLINE_DEMO_SESSION_KEY} from '../utils/auth.js';

const root=document.getElementById('root');
const fail=(message)=>{root.textContent=message;};
const origin=location.origin;
const framed=window.parent!==window;
if(origin!==SANDBOX_ORIGIN||!framed){
  fail('Admin Sandbox — mở từ tài khoản được cấp quyền trên Augustverse. / Launch from your authorized Augustverse account.');
}else{
  // The iframe is on a distinct origin, with static-only deployment and restrictive CSP.
  const nativeFetch=window.fetch.bind(window);
  const restrictedFetch=(input,init={})=>{
    const url=typeof input==='string'||input instanceof URL?String(input):input.url;
    const method=init.method||input?.method||'GET';
    if(!allowedRequest(url,method,origin))return Promise.reject(new Error('SANDBOX: external requests and mutations blocked'));
    return nativeFetch(input,{...init,credentials:'omit'});
  };
  window.fetch=restrictedFetch;
  window.__BES_NATIVE_FETCH__=restrictedFetch;
  window.open=()=>null;
  navigator.sendBeacon=()=>false;
  document.addEventListener('click',event=>{
    const a=event.target?.closest?.('a[href]');
    if(a&&!allowedRequest(a.href,'GET',origin)&&!a.href.startsWith('blob:')&&!a.href.startsWith('data:')){event.preventDefault();event.stopImmediatePropagation();}
  },true);
  document.addEventListener('submit',event=>event.preventDefault(),true);
  let started=false;
  const start=async(event)=>{
    if(started||!trustedSeedEvent(event,window.parent,origin))return;
    try{
      const seed=validateSeed(event.data.seed);
      started=true;
      // Clear exclusively this dedicated origin, never production storage.
      localStorage.clear();sessionStorage.clear();
      const user=simulatedUser();
      localStorage.setItem(OFFLINE_DEMO_SESSION_KEY,JSON.stringify(user));
      const h=seed.homeroom.map(w=>({...w,classProfile:{...w.classProfile,classType:'homeroom'},settings:{...w.settings,privacyMode:'device-only'},syncMeta:{}}));
      const g=seed.gradebook.map(w=>({...w,classProfile:{...w.classProfile,classType:'subject'},settings:{...w.settings,privacyMode:'device-only'},syncMeta:{}}));
      h.forEach(w=>saveLocalHomeroomWorkspace(w,user));
      g.forEach(w=>saveLocalGradebookClass(w,user));
      if(h[0]){setCurrentHomeroomWorkspaceId(user,h[0].id);rememberAssignedHomeroom(user,{id:h[0].id,className:h[0].classProfile.className});}
      window.removeEventListener('message',start);
      document.title='Augustverse · Admin Sandbox';
      const badge=document.createElement('div');
      badge.textContent='SANDBOX · MÔ PHỎNG — DỮ LIỆU CỤC BỘ / LOCAL SIMULATION';
      badge.setAttribute('role','status');
      Object.assign(badge.style,{position:'fixed',bottom:'0',left:'0',right:'0',zIndex:'2147483647',background:'#9d2831',color:'#fff',textAlign:'center',padding:'5px',font:'11px system-ui',pointerEvents:'none'});
      document.body.append(badge);
      location.hash='#/dashboard';
      await import('../main.jsx');
    }catch(e){fail('Không thể mở bản mô phỏng. / Sandbox initialization failed.');}
  };
  window.addEventListener('message',start);
  for(const target of PARENT_ORIGINS)window.parent.postMessage({type:READY_EVENT},target);
  fail('Đang chờ bản sao được cấp quyền… / Waiting for authorized snapshot…');
}
