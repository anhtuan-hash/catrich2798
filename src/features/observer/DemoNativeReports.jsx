import React,{useState,useEffect} from 'react';
import {Award,BarChart3,BookOpenCheck,CalendarRange,FileText,UsersRound} from 'lucide-react';
import {PersonnelObserverView} from '../../pages/PersonnelHub.jsx';
import MonthlyReportsHistory from '../../pages/MonthlyReportsHistory.jsx';
import {supabase} from '../../utils/supabase.js';
import {eligibleObserver} from './useDemoObserver.js';
import '../../pages/BrianTeamPortal.css';

async function readHistory(year){
 const {data,error}=await supabase.rpc('av_demo_native_report_history',{p_year:year});
 if(error||!data?.department||!Array.isArray(data.members)||!Array.isArray(data.reports))throw Error('Observer report unavailable');
 return data;
}
export default function DemoNativeReports({actor,language='vi'}){
 const [view,setView]=useState('history');
 const [snapshot,setSnapshot]=useState(null),[failed,setFailed]=useState(false);
 const eligible=eligibleObserver(actor);
 useEffect(()=>{if(!eligible||view!=='team')return;let live=true;setSnapshot(null);setFailed(false);const now=new Date();const y=now.getMonth()>=7?now.getFullYear():now.getFullYear()-1;readHistory(y+'–'+(y+1)).then(d=>{if(live)setSnapshot(d);}).catch(()=>{if(live)setFailed(true)});return()=>{live=false};},[eligible,actor?.id,view]);
 if(!eligibleObserver(actor))return null;
 const vi=language==='vi';
 return <div className="btp-shell">
 <nav className="btp-switcher btp-switcher--leader btp-primary-areas" aria-label={vi?'Khu vực báo cáo':'Report areas'}>
  <button type="button" className="is-active"><FileText/>{vi?'Báo cáo chuyên môn tháng':'Monthly reports'}</button>
  <button type="button" disabled><BookOpenCheck/>{vi?'Bồi dưỡng & Phụ đạo':'Learning support'}</button>
 </nav>
 <nav className="btp-switcher btp-switcher--leader btp-secondary-areas" aria-label={vi?'Quản lý báo cáo tháng':'Monthly report management'}>
  <button type="button" disabled><FileText/>{vi?'Báo cáo của tôi':'My reports'}</button>
  <button type="button" disabled><BarChart3/>{vi?'Tổng hợp tổ':'Department overview'}</button>
  <button type="button" className={view==='history'?'is-active':''} onClick={()=>setView('history')}><CalendarRange/>{vi?'Thống kê tháng':'Monthly history'}</button>
  <button type="button" className={view==='team'?'is-active':''} onClick={()=>setView('team')}><UsersRound/>{vi?'Nhân sự & quản lý tổ':'Personnel'}</button>
 </nav>
 {view==='history'?<MonthlyReportsHistory currentUser={actor} observerLoader={readHistory}/>:snapshot?<PersonnelObserverView snapshot={snapshot} language={language}/>:<p role={failed?'alert':'status'}>{failed?(vi?'Không tải được danh bạ.':'Directory unavailable.'):(vi?'Đang tải danh bạ…':'Loading directory…')}</p>}
 </div>;
}
