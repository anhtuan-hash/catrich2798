import React,{useEffect,useState} from 'react';
import {supabase} from '../../utils/supabase.js';
import {eligibleObserver} from './useDemoObserver.js';
import HomeroomGlassHero from '../../components/homeroom/HomeroomGlassHero.jsx';
import HomeroomApplicationShell from '../../components/homeroom/HomeroomApplicationShell.jsx';
import HomeroomNavigationPalette from '../../components/homeroom/HomeroomNavigationPalette.jsx';
import {AttendanceTab} from '../../components/homeroom/HomeroomCoreTabs.jsx';
import {ClassLifecycleTab} from '../../components/HomeroomPhase3Tabs.jsx';
import HomeroomEngagement from '../../components/homeroom/HomeroomEngagement.jsx';
import HomeroomOverviewCompactTab from '../../components/homeroom/HomeroomOverviewCompactTab.jsx';
import {readHomeroomHero,DEFAULT_HOMEROOM_HERO} from '../../utils/homeroomHeroCms.js';
import '../../styles/homeroom-complete.css';
import '../../components/GlobalHomeroomGoogleRedesign.css';
import '../../components/GlobalHomeroomGoogleColorPolish.css';
import '../../components/GlobalHomeroomGoogleReadabilityPolish.css';
import '../../styles/homeroom-4-tokens.css';
import '../../styles/homeroom-4-expressive.css';
import '../../styles/homeroom-hero-cms.css';
import '../../styles/HomeroomStudio.css';
import '../../components/homeroom/HomeroomNavigationPalette.css';
import '../../components/homeroom/HomeroomGlassHero.css';

export default function DemoNativeHomeroom({actor,language='vi',onExit}){
 const vi=language!=='en',tr=(v,e)=>vi?v:e;
 const eligible=eligibleObserver(actor);
 const [workspaces,setWorkspaces]=useState(null),[selected,setSelected]=useState(''),[tab,setTab]=useState('overview'),[failed,setFailed]=useState(false);
 const [hero,setHero]=useState(DEFAULT_HOMEROOM_HERO);
 useEffect(()=>{
   if(!eligible)return;
   let alive=true;
   supabase.rpc('av_demo_native_homeroom').then(({data,error})=>{
     if(!alive)return;
     if(error||!Array.isArray(data?.workspaces)){setFailed(true);setWorkspaces(null);return;}
     setWorkspaces(data.workspaces);
   }).catch(()=>{if(alive){setFailed(true);setWorkspaces(null);}});
   readHomeroomHero().then(result=>{if(alive)setHero(result.published);}).catch(()=>{});
   return()=>{alive=false;};
 },[eligible,actor?.id]);
 if(!eligible||failed)return <section className="hr-panel" role="alert">{tr('Không có quyền quan sát hoặc không thể tải dữ liệu.','Observer access denied or data unavailable.')} <button type="button" onClick={onExit}>{tr('Về chế độ cá nhân','Return to personal mode')}</button></section>;
 if(!workspaces)return <section className="hr-panel" role="status">{tr('Đang tải lớp chủ nhiệm…','Loading homeroom…')}</section>;
 const workspace=workspaces.find(w=>w.id===selected)||workspaces[0];
 if(!workspace)return <section className="hr-panel">{tr('Không có lớp chủ nhiệm được phân công.','No assigned homeroom.')}</section>;
 const students=(workspace.students||[]).filter(s=>s.active!==false);
 const catalog=workspaces.map(w=>({...w.classProfile,id:w.id,status:w.status,semester:w.semester,studentCount:(w.students||[]).filter(s=>s.active!==false).length,updatedAt:w.updatedAt}));
 const names=new Map(students.map(s=>[s.id,s.fullName]));
 return <div className="page hr-page hr-v4 is-homeroom-class" data-homeroom-hydrated="true">
   <HomeroomGlassHero workspace={workspace} syncState="cloud" language={language} classTypeLabel={tr('Chủ nhiệm','Homeroom')} activeStudents={students.length}
     heroConfig={hero} canEditHero={false} readOnly onNavigate={setTab}/>
   <HomeroomApplicationShell active={tab} language={language} workspace={workspace} navigation={<HomeroomNavigationPalette active={tab} setActive={setTab} language={language} currentUser={actor} workspace={workspace} studio observerView/>}>
    <div id="hr-workspace-body" className="hr-workspace-body">
    <label>{tr('Lớp chủ nhiệm','Homeroom')} <select value={workspace.id} onChange={e=>{setSelected(e.target.value);setTab('overview');}}>{workspaces.map(w=><option key={w.id} value={w.id}>{w.classProfile?.className} · {w.classProfile?.schoolYear}</option>)}</select></label>
    {tab==='overview'?<HomeroomOverviewCompactTab workspace={workspace} goTab={setTab} syncState="cloud" readOnly/>:
     tab==='students'?<section className="hr-panel"><table><thead><tr><th>{tr('Họ tên','Name')}</th><th>{tr('Giới tính','Gender')}</th></tr></thead><tbody>{students.map(s=><tr key={s.id}><td>{s.fullName}</td><td>{s.gender||'—'}</td></tr>)}</tbody></table></section>:
     tab==='classes'?<ClassLifecycleTab workspace={workspace} catalog={catalog} currentId={workspace.id} onSwitch={setSelected} currentUser={actor} goTab={setTab} observerReadOnly/>:
     tab==='attendance'?<AttendanceTab workspace={workspace} currentUser={actor} observerReadOnly insights={<HomeroomEngagement workspace={workspace} mode="attendance"/>}/>:
     tab==='conduct'?<><HomeroomEngagement workspace={workspace} mode="conduct"/><section className="hr-panel"><table><thead><tr><th>{tr('Ngày','Date')}</th><th>{tr('Học sinh','Student')}</th><th>{tr('Nội dung','Description')}</th><th>{tr('Trạng thái','Status')}</th></tr></thead><tbody>{(workspace.conductRecords||[]).map((r,i)=><tr key={r.id||i}><td>{r.date}</td><td>{names.get(r.studentId)||'—'}</td><td>{r.title}</td><td>{r.status}</td></tr>)}</tbody></table></section></>:
     <section className="hr-panel">{tr('Phân hệ này chưa có bộ đọc an toàn.','This section does not yet have a safe read adapter.')}</section>}
    </div>
   </HomeroomApplicationShell>
 </div>;
}
