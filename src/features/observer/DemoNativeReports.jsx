import React,{useState} from 'react';
import {Award,BarChart3,BookOpenCheck,CalendarRange,FileText,UsersRound} from 'lucide-react';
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
  <button type="button" disabled><UsersRound/>{vi?'Nhân sự & quản lý tổ':'Personnel'}</button>
 </nav>
 <MonthlyReportsHistory currentUser={actor} observerLoader={readHistory}/>
 </div>;
}
