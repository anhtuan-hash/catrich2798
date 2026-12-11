import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Award, BarChart3, BookOpenCheck, CalendarRange, FileText, UsersRound } from 'lucide-react';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import MonthlyReportsWorkspace from './MonthlyReportsWorkspace.jsx';
import MonthlyReportsHistory from './MonthlyReportsHistory.jsx';
import PersonnelHub from './PersonnelHub.jsx';
import LearningReportsWorkspace from '../features/learningReports/LearningReportsWorkspace.jsx';
import './BrianTeamPortal.css';
import './MonthlyReportsPagedStudio.css';

export default function BrianTeamPortal(props) {
  const { currentUser } = props;
  const isLeader = isDepartmentLeaderRole(currentUser?.role);
  const [view, setView] = useState('mine');
  const programmeArea = view === 'learning' || view === 'learning-mine';

  const teacherViewUser = useMemo(() => {
    if (!isLeader) return currentUser;
    // TTCM vẫn là giáo viên. Ở tab “Báo cáo của tôi”, chỉ hạ vai trò hiển thị
    // để MonthlyReportsWorkspace mở form cá nhân; id và toàn bộ hồ sơ tài khoản giữ nguyên.
    return { ...currentUser, role: 'teacher' };
  }, [currentUser, isLeader]);

  const navigation = isLeader ? (<>
      <nav className="btp-switcher btp-switcher--leader btp-primary-areas" aria-label="Khu vực báo cáo">
        <button type="button" className={!programmeArea?'is-active':''}
          onClick={()=>setView('mine')}><FileText/> Báo cáo chuyên môn tháng</button>
        <button type="button" className={programmeArea?'is-active':''}
          onClick={()=>setView('learning')}><BookOpenCheck/> Bồi dưỡng & Phụ đạo</button>
      </nav>
      <nav className="btp-switcher btp-switcher--leader btp-secondary-areas"
        aria-label={programmeArea?'Quản lý Bồi dưỡng và Phụ đạo':'Quản lý báo cáo tháng'}>
        {programmeArea ? <>
          <button type="button" className={view==='learning'?'is-active':''}
            onClick={()=>setView('learning')}><Award/> Quản lý HSG & Phụ đạo</button>
          <button type="button" className={view==='learning-mine'?'is-active':''}
            onClick={()=>setView('learning-mine')}><BookOpenCheck/> Báo cáo của tôi</button>
        </> : <>
          <button type="button" className={view==='mine'?'is-active':''}
            onClick={()=>setView('mine')}><FileText/> Báo cáo của tôi</button>
          <button type="button" className={view==='reports'?'is-active':''}
            onClick={()=>setView('reports')}><BarChart3/> Tổng hợp tổ</button>
          <button type="button" className={view==='history'?'is-active':''}
            onClick={()=>setView('history')}><CalendarRange/> Thống kê tháng</button>
          <button type="button" className={view==='team'?'is-active':''}
            onClick={()=>setView('team')}><UsersRound/> Nhân sự & quản lý tổ</button>
        </>}
      </nav>
</>) : (<>
        <nav className="btp-switcher" aria-label="Báo cáo giáo viên">
          <button type="button" className={view === 'mine' ? 'is-active' : ''} onClick={() => setView('mine')}>
            <FileText /> Báo cáo tháng
          </button>
          <button type="button" className={view === 'learning' ? 'is-active' : ''} onClick={() => setView('learning')}>
            <BookOpenCheck /> Bồi dưỡng & Phụ đạo
          </button>
        </nav>
</>);
  const user = isLeader ? teacherViewUser : currentUser;
  if(view==='mine') return <PersonalReportFrame navigation={navigation} currentUser={user}/>;
  return (
    <div className={programmeArea?'btp-shell btp-specialist-portal':'btp-shell'}>
      {navigation}
      {view === 'reports' && isLeader && <MonthlyReportsWorkspace currentUser={currentUser} />}
      {view === 'history' && isLeader && <MonthlyReportsHistory currentUser={currentUser} />}
      {view === 'team' && isLeader && <PersonnelHub {...props} />}
      {view === 'learning' && <LearningReportsWorkspace currentUser={currentUser} />}
      {view === 'learning-mine' && isLeader && <LearningReportsWorkspace currentUser={teacherViewUser} />}
    </div>
  );
}

function PersonalReportFrame({navigation,currentUser}){
  const ref=useRef(null);
  useEffect(()=>{
    const shell=ref.current;
    if(!shell)return;
    let raf=0;
    const measure=()=>{
      const r=shell.getBoundingClientRect();
      const footer=shell.closest('.app-shell')?.querySelector(':scope > .footer, :scope > footer');
      const footerHeight=footer?.getBoundingClientRect().height||0;
      const footerStyle=footer?getComputedStyle(footer):null;
      const margins=footerStyle?(parseFloat(footerStyle.marginTop)||0)+(parseFloat(footerStyle.marginBottom)||0):0;
      // Measure the full, permanent footer. On short screens the document may
      // scroll naturally rather than squeezing the report editor to zero.
      const reserve=footerHeight+margins;
      const height=Math.max(440,window.innerHeight-Math.max(0,r.top+window.scrollY)-reserve-10);
      const next=height+'px';
      if(shell.style.getPropertyValue('--mr-studio-available')!==next)shell.style.setProperty('--mr-studio-available',next);
    };
    const schedule=()=>{cancelAnimationFrame(raf);raf=requestAnimationFrame(measure);};
    const ro=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    const app=shell.closest('.app-shell');
    const chrome=app?.querySelector('.bes-top-chrome'),footer=app?.querySelector(':scope > .footer, :scope > footer');
    if(chrome)ro?.observe(chrome);if(footer)ro?.observe(footer);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);
    schedule();
    return()=>{cancelAnimationFrame(raf);ro?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);};
  },[]);
  return <div ref={ref} className="btp-shell mr-has-interactive-hero mr-studio-shell"><div className="btp-report-grid mr-paged-studio"><MonthlyReportsWorkspace currentUser={currentUser} studioNavigation={navigation}/></div></div>;
}
