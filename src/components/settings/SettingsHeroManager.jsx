import React, { lazy, Suspense, useCallback, useRef, useState } from 'react';
const HomePreviewDock = lazy(() => import('../HomeHeroCmsPreviewDock.jsx'));
import { isAdminRole } from '../../utils/roles.js';
import './SettingsHeroManager.css';
import StaticHeroManager from './StaticHeroManager.jsx';

const MODULES = [
  {id:'home',vi:'Trang chủ',en:'Home',art:'/assets/hue-editorial/fine-ink/ngo-mon-blossoms.webp',load:()=>import('../../utils/homepageHeroCms.js').then(m=>m.loadHomeHeroSettings({canEdit:true})),Editor:lazy(()=>import('../HomeHeroCmsEditor.jsx'))},
  {id:'dashboard',vi:'Dashboard',en:'Dashboard',art:'/assets/hue-editorial/collection-2026/02-chua-thien-mu.webp',load:()=>import('../../utils/dashboardHeroCms.js').then(m=>m.readDashboardHero({includeDraft:true})),Editor:lazy(()=>import('../DashboardHeroEditor.jsx'))},
  {id:'homeroom',vi:'Chủ nhiệm',en:'Homeroom',art:'/assets/hue-editorial/collection-2026/03-cau-truong-tien.webp',load:()=>import('../../utils/homeroomHeroCms.js').then(m=>m.readHomeroomHero({includeDraft:true})),Editor:lazy(()=>import('../HomeroomHeroEditor.jsx'))},
  {id:'gradebook',vi:'Sổ điểm',en:'Gradebook',art:'/assets/hue-editorial/collection-2026/04-dien-thai-hoa.webp',load:()=>import('../../utils/gradebookHeroCms.js').then(m=>m.readGradebookHero({includeDraft:true})),Editor:lazy(()=>import('../GradebookHeroEditor.jsx'))},
  {id:'assessment',vi:'Kiểm tra',en:'Assessment',art:'/assets/hue-editorial/collection-2026/07-quoc-hoc-hue.webp',load:()=>import('../../utils/lessonCheckHeroCms.js').then(m=>m.readLessonCheckHero({includeDraft:true})),Editor:lazy(()=>import('../LessonCheckHeroEditor.jsx'))},
];

export default function SettingsHeroManager({currentUser,language='vi'}) {
  const vi=language!=='en';
  const [selection,setSelection]=useState(null);
  const [loading,setLoading]=useState('');
  const [notice,setNotice]=useState('');
  const [published,setPublished]=useState({});
  const [error,setError]=useState('');
  const [homePreview,setHomePreview]=useState(null);
  const returnFocus=useRef(null);
  const updateHomePreview=useCallback((config,device='desktop')=>setHomePreview(config?{config,device}:null),[]);
  const closeEditor=useCallback(()=>{setSelection(null);setHomePreview(null);requestAnimationFrame(()=>returnFocus.current?.focus?.());},[]);
  if(!isAdminRole(currentUser?.role))return null;
  async function open(module, trigger) {
    if(loading || selection)return;
    returnFocus.current=trigger;
    setLoading(module.id);setNotice('');setError('');
    try {
      const config=await module.load();
      if(!config?.published)throw Error(vi?'Không đọc được cấu hình Hero.':'Hero configuration unavailable.');
      setPublished(old=>({...old,[module.id]:config.published}));
      setSelection({module,config});
    } catch(e){setError(e?.message || (vi?'Không tải được Hero.':'Could not load hero.'));}
    finally{setLoading('');}
  }
  const Editor=selection?.module.Editor;
  return <section className="settings-hero-manager" aria-label={vi?'Quản lý Hero':'Hero management'}>
    <header><small>AUGUSTVERSE · DESIGN SYSTEM</small><h3>{vi?'Quản lý Hero tập trung':'Central hero management'}</h3><p>{vi?'Chọn khu vực để tải ảnh, xem trước, lưu nháp hoặc công bố bằng trình chỉnh sửa hiện có. Mỗi khu vực giữ cấu hình riêng.':'Choose an area to upload, preview, save or publish using its existing editor. Each area retains its own settings.'}</p></header>
    <div className="settings-hero-manager-grid">{MODULES.map(module=>{
      const data=published[module.id];
      const url=module.id==='home'?data?.background?.url:data?.backgroundUrl;
      const kind=module.id==='home'?data?.background?.type:data?.backgroundType;
      return <article key={module.id}><div className="settings-hero-manager-image">{url && kind==='video'?<span>{vi?'Nền video':'Video background'}</span>:<img src={url || module.art} alt="" loading="lazy"/>}</div><div><h4>{vi?module.vi:module.en}</h4><small>{data?(url?(vi?'Ảnh/nền tùy chỉnh':'Custom background'):(vi?'Nền mặc định':'Default background')):(vi?'CMS độc lập':'Independent CMS')}</small><button type="button" disabled={Boolean(loading)||Boolean(selection)} onClick={event=>open(module,event.currentTarget)}>{loading===module.id?(vi?'Đang tải…':'Loading…'):(vi?'Chỉnh sửa Hero':'Edit hero')}</button></div></article>;
    })}</div>
    <StaticHeroManager language={language} />
    {notice && <p role="status">{notice}</p>}{error && <p role="alert">{error}</p>}
    {Editor && <Suspense fallback={<p>{vi?'Đang mở trình chỉnh sửa…':'Loading editor…'}</p>}><Editor key={selection.module.id} open currentUser={currentUser} language={language} databaseReady={selection.config.databaseReady} initialConfig={selection.config.draft || selection.config.published} fromSettings onPreview={selection.module.id==='home'?updateHomePreview:undefined} onClose={closeEditor} onPublished={value=>{setPublished(old=>({...old,[selection.module.id]:value?.config || value?.published || value}));setNotice(vi?'Đã công bố Hero qua CMS hiện có.':'Hero published through the existing CMS.');}} /></Suspense>}
    {selection?.module.id==='home' && homePreview && <Suspense fallback={null}><HomePreviewDock open config={homePreview.config} device={homePreview.device} language={language} /></Suspense>}
  </section>;
}
