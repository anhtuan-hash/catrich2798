import React,{lazy,useEffect,useState} from 'react';
import SpatialDialog from './SpatialDialog.jsx';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {TimetableDialog} from '../../components/GlobalTimetableNavigationTab.jsx';
import {readBrianOSTheme} from './theme.mjs';
const loadBrianOS=()=>import('./BrianOS.jsx');
const BrianOS=lazy(loadBrianOS);
const liquidImages=[
  new URL('./liquid-assets/background.webp',import.meta.url).href,
  new URL('./liquid-assets/dashboard.webp',import.meta.url).href,
  new URL('./liquid-assets/timetable.webp',import.meta.url).href,
  new URL('./liquid-assets/command.webp',import.meta.url).href,
  new URL('./liquid-assets/knowledge.webp',import.meta.url).href,
  new URL('./liquid-assets/focus.webp',import.meta.url).href,
];
let decodedImages=null;
// Idle-only static warmup: no mounted workspace, data read or backend call.
// Retain the small decoded textures for rapid subsequent activations.
export function prewarmBrianOS(userId){
  const loaded=loadBrianOS();
  let liquid=false;try{liquid=readBrianOSTheme(userId,window.localStorage).theme.startsWith('liquid')}catch{}
  if(liquid&&!decodedImages){
    decodedImages=liquidImages.map(src=>{
      const img=new Image();img.decoding='async';img.src=src;
      img.decode?.().catch(()=>{});
      return img;
    });
  }
  return loaded;
}

export default function BrianOSOverlay({state,onClose,onClosed,currentUser,language,appVisibility,onLogout}){
  const [timetable,setTimetable]=useState('closed');
  useEffect(()=>{if(!state.open)setTimetable('closed')},[state.open]);
  const activate=(id,action)=>{
    if(id==='home'){onClose();return}
    if(id==='timetable'){setTimetable('open');return}
    // Applications and global floating tools run only after the spatial
    // surface has vacated the top layer, preserving their existing behavior.
    onClose(action);
  };
  return <SpatialDialog open={state.open} onClose={()=>onClose()} onClosed={onClosed} language={language}>
    <AppErrorBoundary scope="brian-os-overlay" label="BRIAN OS">
      {/* The outer Suspense resolves the workspace before the spatial surface mounts. */}
      <BrianOS key={state.revision} currentUser={currentUser} language={language} appVisibility={appVisibility}
          overlayPanel={state.panel} onOverlayAction={activate} onLogout={()=>onClose(onLogout)}/>
      {state.open&&timetable!=='closed'&&<TimetableDialog currentUser={currentUser} language={language}
        closing={timetable==='closing'} onClose={()=>setTimetable('closing')} onClosed={()=>setTimetable('closed')}
        mobile={false} origin="brian-os" />}
    </AppErrorBoundary>
  </SpatialDialog>;
}
