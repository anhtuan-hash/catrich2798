import {PARENT_ORIGINS,SANDBOX_ORIGIN,READY_EVENT,LOADED_EVENT,CLOSED_EVENT,PROTOCOL_VERSION,allowedRequest,trustedSeedEvent,validateSeed,simulatedUser,installEphemeralStorage} from './isolation.mjs';

const root=document.getElementById('root');
const fail=(message)=>{root.textContent=message;};
const origin=location.origin;
const nonce=new URLSearchParams(location.search).get('session')||'';
const framed=window.parent!==window;
const validNonce=/^[a-f0-9-]{32,40}$/i.test(nonce);
if(origin!==SANDBOX_ORIGIN||!framed||!validNonce){
  fail('Admin Sandbox — mở từ tài khoản được cấp quyền trên Augustverse. / Launch from your authorized Augustverse account.');
}else{
  let storage;
  try{
    storage=installEphemeralStorage(window);
    const nativeFetch=window.fetch.bind(window);
    const restrictedFetch=(input,init={})=>{
      const url=typeof input==='string'||input instanceof URL?String(input):input.url;
      const method=init.method||input?.method||'GET';
      if(!allowedRequest(url,method,origin))return Promise.reject(new Error('SANDBOX: external requests and mutations blocked'));
      return nativeFetch(input,{...init,credentials:'omit',redirect:'error'});
    };
    window.fetch=restrictedFetch;
    window.__BES_NATIVE_FETCH__=restrictedFetch;
    window.open=()=>null;
    navigator.sendBeacon=()=>false;
    // Prevent persistent databases and service workers in the simulation.
    Object.defineProperty(window,'indexedDB',{value:undefined,configurable:false,writable:false});
    Object.defineProperty(window,'caches',{value:undefined,configurable:false,writable:false});
    if(navigator.serviceWorker)navigator.serviceWorker.register=()=>Promise.reject(new Error('Sandbox service workers disabled'));
    document.addEventListener('click',event=>{
      const a=event.target?.closest?.('a[href]');
      if(a&&!allowedRequest(a.href,'GET',origin)&&!a.href.startsWith('blob:')&&!a.href.startsWith('data:')){event.preventDefault();event.stopImmediatePropagation();}
    },true);
    document.addEventListener('submit',event=>event.preventDefault(),true);
  }catch(e){console.error('[sandbox] isolation setup failed:',e?.name||'Error');storage=null;fail('Không thể thiết lập cách ly an toàn. / Safe isolation unavailable.');}
  if(storage){
    let started=false,parentOrigin='',readyTimer=null;
    const send=(type,target)=>window.parent.postMessage({type,nonce,protocol:PROTOCOL_VERSION,snapshotV2:true},target);
    const start=async(event)=>{
      if(started||!trustedSeedEvent(event,window.parent,origin,nonce))return;
      let stage='validate';
      try{
        const seed=validateSeed(event.data.seed);
        started=true;parentOrigin=event.origin;clearInterval(readyTimer);
        const {seedPresentation}=await import('./presentation.mjs');
        seedPresentation(seed.presentation||{});
        const font=seed.presentation?.brian_global_font_settings?.[0];
        // Load the real application's adapters only after isolation is active.
        stage='import-adapters';
        const [{saveLocalHomeroomWorkspace},{saveLocalGradebookClass},{setCurrentHomeroomWorkspaceId},{rememberAssignedHomeroom},{OFFLINE_DEMO_SESSION_KEY}]=await Promise.all([
          import('../utils/homeroomClassWorkspaceStore.js'),import('../utils/gradebookWorkspaceStore.js'),import('../utils/homeroomStore.js'),import('../utils/homeroomFastEntry.js'),import('../utils/auth.js')
        ]);
        stage='seed-storage';
        storage.local.clear();storage.session.clear();
        const user=simulatedUser();
        storage.local.setItem(OFFLINE_DEMO_SESSION_KEY,JSON.stringify(user));
        if(font){storage.local.setItem('bes-global-font-restore-migration-v1','1');storage.local.setItem('bes-global-font-preset-v1',font.font_preset||'system');storage.local.setItem('bes-global-font-preset-source-v2','sandbox-snapshot');storage.local.setItem('bes-regional-font-settings-v1',JSON.stringify(font.region_fonts||{}));if(font.custom_font_url)storage.local.setItem('bes-global-custom-font-v1',JSON.stringify(font));}
        const {seedSandboxResources}=await import('../utils/resourceLibrary.js');
        seedSandboxResources(seed.presentation?.resource_items||[]);
        const vis=seed.presentation?.app_visibility_settings||[];storage.local.setItem('bes-app-visibility-v1132',JSON.stringify({records:Object.fromEntries(vis.map(r=>[r.app_id,r])),source:'sandbox-snapshot'}));
        const chrome=seed.presentation?.brian_global_display_settings?.[0];if(chrome)storage.local.setItem('bes-global-chrome-settings-v1',JSON.stringify({showActionDock:chrome.show_action_dock!==false,showNewswire:chrome.show_newswire!==false,updatedAt:chrome.updated_at}));
        const motion=seed.presentation?.brian_global_motion_settings?.[0];if(motion?.config)storage.local.setItem('bes-global-motion-config-v2',JSON.stringify(motion.config));
        const h=seed.homeroom.map(w=>({...w,classProfile:{...w.classProfile,classType:'homeroom'},settings:{...w.settings,privacyMode:'device-only'},syncMeta:{}}));
        const g=seed.gradebook.map(w=>({...w,classProfile:{...w.classProfile,classType:'subject'},settings:{...w.settings,privacyMode:'device-only'},syncMeta:{}}));
        h.forEach(w=>saveLocalHomeroomWorkspace(w,user));
        g.forEach(w=>saveLocalGradebookClass(w,user));
        if(h[0]){setCurrentHomeroomWorkspaceId(user,h[0].id);rememberAssignedHomeroom(user,{id:h[0].id,className:h[0].classProfile.className});}
        window.removeEventListener('message',start);
        document.title='Augustverse · Admin Sandbox';
        const badge=document.createElement('div');
        badge.textContent='SANDBOX · MÔ PHỎNG — DỮ LIỆU TẠM / SESSION SIMULATION';
        badge.setAttribute('role','status');
        Object.assign(badge.style,{position:'fixed',bottom:'0',left:'0',right:'0',zIndex:'2147483647',background:'#9d2831',color:'#fff',textAlign:'center',padding:'5px',font:'11px system-ui',pointerEvents:'none'});
        document.body.append(badge);
        location.hash='#/dashboard';
        stage='import-application';
        await import('../main.jsx');
        const expires=performance.now()+10000;
        const check=()=>{
          if(root.querySelector('.app-shell'))send(LOADED_EVENT,parentOrigin);
          else if(performance.now()<expires)requestAnimationFrame(check);
          else{storage.local.clear();storage.session.clear();send(CLOSED_EVENT,parentOrigin);fail('Ứng dụng chưa khởi động. / Application did not mount.');}
        };
        check();
      }catch(e){console.error('[sandbox] startup failed at',stage,e?.name||'Error',String(e?.message||'').replace(/https?:\/\/[^\s]+/g,'[url]').slice(0,160));storage.local.clear();storage.session.clear();fail('Không thể mở bản mô phỏng. / Sandbox initialization failed.');if(parentOrigin)send(CLOSED_EVENT,parentOrigin);}
    };
    window.addEventListener('pagehide',()=>{clearInterval(readyTimer);storage.local.clear();storage.session.clear();if(parentOrigin)send(CLOSED_EVENT,parentOrigin);},{once:true});
    window.addEventListener('message',start);
    const signalReady=()=>{for(const target of PARENT_ORIGINS)send(READY_EVENT,target)};
    signalReady();readyTimer=setInterval(signalReady,500);
    setTimeout(()=>clearInterval(readyTimer),25000);
    fail('Đang chờ bản sao được cấp quyền… / Waiting for authorized snapshot…');
  }
}
