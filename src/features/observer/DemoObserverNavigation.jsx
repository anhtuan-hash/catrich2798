import React,{useState} from 'react';
import {LogOut,UserRound} from 'lucide-react';
import GlobalEditorialBriefBar from '../../components/GlobalEditorialBriefBar.jsx';
import '../../components/GlobalCompactNavigation.css';
// Proper name is the same in both supported UI languages.
const subjectName='Nguyễn Anh Tuấn';
const destinations=[
 ['apps','#/apps','Ứng dụng','Apps',''],
 ['dashboard','#/dashboard','Dashboard','Dashboard','dashboard'],
 ['homeroom','#/homeroom','Chủ nhiệm','Homeroom','homeroom'],
 ['gradebook','#/tool/gradebook-studio','Sổ điểm','Gradebook','gradebook'],
 ['lesson-check','#/tool/lesson-check-studio','Kiểm tra','Assessment','lesson-check'],
 ['reports','#/tool/brian-team','Báo cáo','Reports','reports'],
 ['ttcm','#/work-hub','Tổ trưởng','Department','ttcm'],
 ['admin','#/admin','Cài đặt','Settings','']
];
// Same production nav CSS and logo; deliberately no mutation-capable account,
// notification, music or TTCM bridges until they have delegated data adapters.
export default function DemoObserverNavigation({actor,route,selectedTool,language='vi',onExit,onLogout}){
 const vi=language==='vi';
 const [open,setOpen]=useState(false);
 const current=route==='tool'?'#/tool/'+selectedTool?.slug:'#/'+route;
 const go=target=>{setOpen(false);window.location.hash=target;};
 return <>
 <nav className="brian-nav" aria-label={vi?'Điều hướng chính':'Main navigation'}>
  <button type="button" className="brian-nav__brand" onClick={()=>go('#/home')}><img src="/augustverse-mark.svg" alt=""/><span>@augustverse</span></button>
  <div className="brian-nav__primary">{destinations.map(([id,target,v,e,style])=><button key={id} type="button" data-nav-key={id} className={(style?'brian-nav__'+style+'-tab ':'')+(current===target?'is-active':'')} aria-current={current===target?'page':undefined} onClick={()=>go(target)}>{vi?v:e}</button>)}</div>
  <div className="brian-nav__actions"><div className="brian-nav__popover-wrap">
   <button type="button" className={'brian-nav__account '+(open?'is-open':'')} aria-expanded={open} onClick={()=>setOpen(v=>!v)}><span className="av-account-avatar" aria-hidden="true">AT</span><strong>{vi?'Quan sát':'Observer'}</strong><i>⌄</i></button>
   {open&&<section className="brian-nav__popover brian-nav__account-menu av-cinematic-account-menu">
    <header><span className="av-account-avatar">AT</span><div><strong>{subjectName}</strong><small>anhtuan@pek.edu.vn</small></div></header>
    <button type="button" onClick={onExit}><UserRound size={18}/>{vi?'Về chế độ cá nhân':'Return to personal mode'}</button>
    <button type="button" className="is-logout" onClick={onLogout}><LogOut size={18}/>{vi?'Đăng xuất':'Log out'}</button>
   </section>}
  </div></div>
 </nav>
 <GlobalEditorialBriefBar route={route} language={language} currentUser={actor}/>
 <div role="status" style={{padding:'6px 20px',fontSize:12,borderBottom:'1px solid #d8cec2'}}>{vi?'Quan sát quản trị · Chỉ đọc':'Admin observer · Read only'} · anhtuan@pek.edu.vn</div>
 </>;
}
