import React,{Suspense,lazy,useEffect,useState} from 'react';
import SpatialDialog from './SpatialDialog.jsx';
import AppErrorBoundary from '../../components/AppErrorBoundary.jsx';
import {TimetableDialog} from '../../components/GlobalTimetableNavigationTab.jsx';
const BrianOS=lazy(()=>import('./BrianOS.jsx'));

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
      <Suspense fallback={<div className="bos-spatial-loading" role="status">BRIAN OS</div>}>
        <BrianOS key={state.revision} currentUser={currentUser} language={language} appVisibility={appVisibility}
          overlayPanel={state.panel} onOverlayAction={activate} onLogout={()=>onClose(onLogout)}/>
      </Suspense>
      {state.open&&timetable!=='closed'&&<TimetableDialog currentUser={currentUser} language={language}
        closing={timetable==='closing'} onClose={()=>setTimetable('closing')} onClosed={()=>setTimetable('closed')}
        mobile={false} origin="brian-os" />}
    </AppErrorBoundary>
  </SpatialDialog>;
}
