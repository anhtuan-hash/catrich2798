import React from 'react';
import WorkDashboard from '../../pages/WorkDashboard.jsx';
import {supabase} from '../../utils/supabase.js';
import {buildObserverDashboardSnapshot} from '../../utils/dashboardAggregator.js';
import {eligibleObserver} from './useDemoObserver.js';

async function loadObserverSnapshot(){
 const {data,error}=await supabase.rpc('av_demo_native_dashboard');
 if(error||!Array.isArray(data))throw Error('Observer dashboard unavailable');
 return buildObserverDashboardSnapshot(data);
}
function navigate(item){
 // Navigation only: never write selected admin work into local storage.
 const target=item?.route==='homeroom'?'#/homeroom':'#/work-hub';
 window.location.hash=target;
}
export default function DemoNativeDashboard({actor,language='vi',hueEditorial}){
 if(!eligibleObserver(actor))return null;
 return <WorkDashboard currentUser={actor} language={language} hueEditorial={hueEditorial} observerSnapshotLoader={loadObserverSnapshot} observerDisplayName="Nguyễn Anh Tuấn" observerNavigate={navigate}/>;
}
