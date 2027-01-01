import {useCallback,useEffect,useRef,useState} from 'react';
import {BRIAN_OS_OPEN_EVENT,installBrianOSShortcut} from './shortcut.mjs';
const EMPTY={present:false,open:false,panel:null,revision:0};
const hash=()=>window.location.hash||'#/home';
// The workspace must not cover or circumvent mandatory account verification.
const securityGate=()=>Boolean(document.querySelector('.bes-mfa-shield,.bes-first-password-layer'));

// No hash navigation occurs for the usual shortcut, so the active page,
// its inputs, mounted components, and scroll position are never discarded.
export function useBrianOSOverlay({allowed,owner,route,navigate}){
  const [state,setState]=useState(EMPTY);
  const ref=useRef(EMPTY),latest=useRef({allowed,owner,route,navigate}),pending=useRef(null),origin=useRef(''),lastRoute=useRef('#/home');
  latest.current={allowed,owner,route,navigate};
  const update=useCallback(next=>{ref.current=next;setState(next)},[]);
  const close=useCallback((action)=>{
    if(!ref.current.present)return;
    pending.current=typeof action==='function'?action:null;
    update({...ref.current,open:false});
  },[update]);
  const finish=useCallback(()=>{
    if(ref.current.open||!ref.current.present)return;
    const action=pending.current,source=origin.current;pending.current=null;
    update({...EMPTY,revision:ref.current.revision});
    if(action)window.setTimeout(()=>{if(latest.current.allowed&&!securityGate()&&!ref.current.present&&hash()===source)action()},0);
  },[update]);
  const open=useCallback((panel)=>{
    if(!latest.current.allowed||securityGate()||latest.current.route==='brian-os')return;
    if(ref.current.open)return;
    if(!ref.current.present)origin.current=hash();
    pending.current=null;
    update({present:true,open:true,panel:panel==='widgets'?'widgets':null,revision:ref.current.revision+(ref.current.present&&panel!=='widgets'?0:1)});
  },[update]);
  const toggle=useCallback(()=>{
    if(!latest.current.allowed||securityGate())return;
    if(latest.current.route==='brian-os'&&!ref.current.present){
      // A direct/deep link has no mounted background; return to the most
      // recent in-app hash (or home), never blindly call browser history.back.
      latest.current.navigate(lastRoute.current);
      return;
    }
    if(ref.current.open)close();else open();
  },[close,open]);
  useEffect(()=>{
    pending.current=null;
    if(ref.current.present)update({...EMPTY,revision:ref.current.revision});
  },[owner,allowed,update]);
  useEffect(()=>{
    if(route!=='brian-os')lastRoute.current=hash();
    if(!allowed)return;
    const onHash=()=>{
      if(!/^#\/brian-os(?:[?&]|$)/.test(hash()))lastRoute.current=hash();
      if(ref.current.present&&hash()!==origin.current){pending.current=null;update({...ref.current,open:false})}
    };
    const request=e=>open(e.detail?.panel);
    const release=installBrianOSShortcut(window,toggle);
    window.addEventListener('hashchange',onHash);window.addEventListener(BRIAN_OS_OPEN_EVENT,request);
    return()=>{release();window.removeEventListener('hashchange',onHash);window.removeEventListener(BRIAN_OS_OPEN_EVENT,request)};
  },[allowed,route,open,toggle,update]);
  useEffect(()=>{
    if(!state.present)return;
    const protect=()=>{if(securityGate()){pending.current=null;update({...EMPTY,revision:ref.current.revision})}};
    protect();
    const observer=new MutationObserver(protect);
    observer.observe(document.body,{childList:true,subtree:true});
    return()=>observer.disconnect();
  },[state.present,update]);
  return {state:allowed?state:EMPTY,close,finish};
}
