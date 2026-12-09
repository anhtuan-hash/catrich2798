import './AugustverseDirectoryControls.css';
import { Search, LayoutGrid, List, Command, ArrowLeft, RefreshCw, Pencil, Trash2 } from 'lucide-react';
import { QuickSearch, SegmentedControl } from '../components/ui/AugustverseUI.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import FlatAppIcon from '../components/FlatAppIcon.jsx';
import '../styles/launcher-app-hub-v1167.css';
import '../styles/apps-directory-redesign.css';
// This launcher is used by BOTH the authenticated Apps route and the guest
// read-only Apps route. Keep its complete visual layer on this component,
// rather than relying on WebAppsAndroidDrawer (which guests never mount).
import '../styles/apps-permission-request-material.css';
import '../styles/apps-list-view.css';
import '../styles/apps-performance-recovery.css';
import '../styles/apps-google-material-list-v2.css';
import '../styles/apps-editorial-five-column-v8.css';
import '../styles/apps-grid-5x4-scroll.css';
import './HueEditorialApps.css';
import { getAppDesignProfile } from '../data/designProfiles.js';
import {
  DEFAULT_LAUNCHER_GROUPS,
  createDefaultLauncherConfig,
  launcherItemId,
  launcherNavId,
  loadLauncherConfig,
  loadLauncherConfigFromCloud,
  normalizeLauncherConfig,
  resetLauncherConfigToCloud,
  saveLauncherConfigToCloud,
  subscribeLauncherConfig,
} from '../utils/launcherPreferences.js';
import { hasRouteAccess } from '../utils/permissions.js';
import { deleteCustomGame } from '../utils/customGames.js';
import { isRetiredApp } from '../data/retiredApps.js';
import { HIDDEN_APPS_FOLDER, appVisibilityId } from '../data/appVisibilityRegistry.js';
import { getHiddenAppIds } from '../utils/appVisibility.js';
import { APP_ORDER, ROUTE_APPS, copy, defaultGroupOf, descOf, launch, shortDesc, targetFor, titleOf } from './appsDirectoryData.js';
import { AppsDirectoryHero, GroupRail, TopMenu } from './appsDirectoryComponents.jsx';
import AppListRow from './appsDirectoryListComponents.jsx';

export default function WebAppsRedesign({ apps, language = 'vi', hasApiKey, currentUser, setLanguage, appVisibility: externalAppVisibility, publicReadonly = false, hueEditorial = false, observerConfig = null, observerOpen = null }) {
  const observing = typeof observerOpen === 'function';
  const t = copy[language] || copy.vi;
  const hueMode = hueEditorial && !publicReadonly;
  const isAdmin = currentUser?.role === 'admin';
  const appVisibility = externalAppVisibility || { snapshot: {}, hiddenIds: [] };
  const globallyHiddenIds = useMemo(() => new Set(appVisibility?.hiddenIds || getHiddenAppIds(appVisibility?.snapshot)), [appVisibility?.hiddenIds?.join('|'), appVisibility?.snapshot]);
  const [editMode, setEditMode] = useState(false);
  const [inlineApp,setInlineApp] = useState(null);
  const [frameRevision,setFrameRevision] = useState(0);
  const [renameItem,setRenameItem] = useState(null);
  const [renameValue,setRenameValue] = useState('');
  const renameDialog = useRef(null);
  const [deleteConfirm,setDeleteConfirm] = useState(false);
  const [deleteError,setDeleteError] = useState('');
  const [deletedAppIds,setDeletedAppIds] = useState([]);
  const deletingRef = useRef(false);
  const directoryScroll = useRef(0);
  const canRename = isAdmin && !publicReadonly && !observing;
  useEffect(()=>{
    if(observing)return;
    const open = (event)=>{
      const href=event.detail?.href;
      try { const url=new URL(href); if(!['http:','https:'].includes(url.protocol)) return; directoryScroll.current=window.scrollY; setInlineApp({href:url.href,label:event.detail?.label||url.hostname,host:url.hostname,sameOrigin:url.origin===window.location.origin}); setFrameRevision(0); window.scrollTo(0,0); } catch { /* invalid URL */ }
    };
    window.addEventListener('bes-launcher-inline-app',open);
    return ()=>window.removeEventListener('bes-launcher-inline-app',open);
  },[observing]);
  useEffect(()=>{ if(renameItem && renameDialog.current && !renameDialog.current.open) renameDialog.current.showModal(); },[renameItem]);
  const [activeGroup, setActiveGroup] = useState('all');
  const [newGroupName, setNewGroupName] = useState('');
  const [newGroupColor, setNewGroupColor] = useState('#00A6A6');
  const [notice, setNotice] = useState('');
  const [saving, setSaving] = useState(false);
  const [showDirectoryFilters, setShowDirectoryFilters] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [density, setDensity] = useState(() => {
    if(observing)return 'comfortable';
    try { return localStorage.getItem('bes-launcher-density') === 'compact' ? 'compact' : 'comfortable'; } catch { return 'comfortable'; }
  });
  const dragItemRef = useRef('');
  const editModeRef = useRef(false);

  const safeApps = Array.isArray(apps) ? apps : [];
  const allBaseItems = useMemo(() => {
    const routeApps = ROUTE_APPS.filter((item) => (!item.adminOnly || isAdmin || observing) && (item.route !== 'work-hub' || observing || hasRouteAccess(currentUser, 'work-hub')));
    const hiddenCount = globallyHiddenIds.size;
    const folder = (isAdmin || observing) ? [{
      ...HIDDEN_APPS_FOLDER,
      desc: `${hiddenCount} app${hiddenCount === 1 ? '' : 's'} are currently hidden from teachers.`,
      descVi: `${hiddenCount} ứng dụng hiện đang được ẩn khỏi tài khoản giáo viên.`,
      status: `${hiddenCount} hidden apps`,
      statusVi: `${hiddenCount} ứng dụng đã ẩn`,
      isHiddenFolder: true,
    }] : [];
    const merged = [...folder, ...safeApps, ...routeApps];
    const seen = new Set();
    return merged.filter((item) => {
      if (isRetiredApp(item) || deletedAppIds.includes(launcherItemId(item))) return false;
      const key = launcherItemId(item);
      if (!key || seen.has(key)) return false;
      seen.add(key);
      return true;
    }).sort((a, b) => {
      const ai = APP_ORDER.indexOf(a.slug); const bi = APP_ORDER.indexOf(b.slug);
      return (ai === -1 ? 999 : ai) - (bi === -1 ? 999 : bi);
    });
  }, [safeApps, isAdmin, globallyHiddenIds, currentUser, deletedAppIds,observing]);

  const baseItems = useMemo(() => allBaseItems.filter((item) => item.isHiddenFolder || !globallyHiddenIds.has(appVisibilityId(item))), [allBaseItems, globallyHiddenIds]);
  const itemIds = useMemo(() => allBaseItems.map(launcherItemId), [allBaseItems]);
  const [config, setConfig] = useState(() => observing ? createDefaultLauncherConfig(itemIds) : loadLauncherConfig(itemIds));
  const [draftConfig, setDraftConfig] = useState(() => loadLauncherConfig(itemIds));

  useEffect(() => { editModeRef.current = editMode; }, [editMode]);
  useEffect(() => { if (publicReadonly || observing) return; try { localStorage.setItem('bes-launcher-density', density); } catch { /* optional */ } }, [density, publicReadonly,observing]);
  useEffect(() => {
    if (publicReadonly || observing) return undefined;
    let active = true;
    const normalized = normalizeLauncherConfig(loadLauncherConfig(itemIds), itemIds);
    setConfig(normalized); if (!editModeRef.current) setDraftConfig(normalized); else setDraftConfig(previous=>normalizeLauncherConfig(previous,itemIds));
    loadLauncherConfigFromCloud(itemIds)
      .then(({ config: cloudConfig }) => {
        if (!active) return;
        const clean = normalizeLauncherConfig(cloudConfig, itemIds);
        setConfig(clean);
        if (!editModeRef.current) setDraftConfig(clean);
      })
      .catch((error) => console.warn('[Launcher] app directory cloud fallback', error));
    const unsubscribe = subscribeLauncherConfig((next) => {
      const clean = normalizeLauncherConfig(next, itemIds);
      setConfig(clean);
      if (!editModeRef.current) setDraftConfig(clean);
    }, itemIds);
    return () => { active = false; unsubscribe(); };
  }, [itemIds.join('|'), publicReadonly,observing]);

  const workingConfig = normalizeLauncherConfig(observing ? observerConfig || createDefaultLauncherConfig(itemIds) : publicReadonly ? createDefaultLauncherConfig(itemIds) : editMode ? draftConfig : config, itemIds);
  const orderMap = useMemo(() => new Map(workingConfig.order.map((id, index) => [id, index])), [workingConfig.order]);
  const orderedItems = useMemo(() => baseItems.map(item=>{ const title=workingConfig.titles?.[launcherItemId(item)]; return title ? {...item,title,titleVi:title} : item; }).sort((a,b)=>(orderMap.get(launcherItemId(a))??999)-(orderMap.get(launcherItemId(b))??999)), [baseItems, orderMap, workingConfig.titles]);
  const visibleItems = orderedItems.filter((item) => publicReadonly || editMode || !workingConfig.hidden.includes(launcherItemId(item)));
  const groupOptions = Array.isArray(workingConfig.groups) && workingConfig.groups.length ? workingConfig.groups : DEFAULT_LAUNCHER_GROUPS;
  const groupForItem = (item) => workingConfig.assignments[launcherItemId(item)] || defaultGroupOf(item);
  const groupCounts = groupOptions.reduce((acc, group) => {
    acc[group.id] = visibleItems.filter((item) => groupForItem(item) === group.id).length;
    return acc;
  }, {});

  const normalizedSearch = searchQuery.trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  const groupFilteredItems = activeGroup === 'all' ? visibleItems : visibleItems.filter((item) => groupForItem(item) === activeGroup);
  const filteredItems = groupFilteredItems.filter((item) => {
    if (!normalizedSearch) return true;
    const group = groupOptions.find((entry) => entry.id === groupForItem(item));
    const haystack = [titleOf(item, language), descOf(item, language), shortDesc(item, language), item.slug, group?.label, group?.labelVi]
      .join(' ').toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return normalizedSearch.split(/\s+/).filter(Boolean).every((token) => haystack.includes(token));
  });
  const pinnedItems = orderedItems.filter((item) => workingConfig.pinned.includes(launcherItemId(item)) && !workingConfig.hidden.includes(launcherItemId(item)));
  const heroPreviewItems = (pinnedItems.length ? pinnedItems : visibleItems).filter((item) => !item.isHiddenFolder).slice(0, 6);
  const showGroupedDirectory = false;
  const directoryGroups = groupOptions
    .map((group) => ({ ...group, items: visibleItems.filter((item) => groupForItem(item) === group.id) }))
    .filter((group) => group.items.length > 0);

  const patchDraft = (updater) => setDraftConfig((current) => normalizeLauncherConfig(typeof updater === 'function' ? updater(current) : { ...current, ...updater }, itemIds));
  const togglePin = (id) => patchDraft((current) => ({ ...current, pinned: current.pinned.includes(id) ? current.pinned.filter((value) => value !== id) : [...current.pinned, id].slice(-12) }));
  const toggleHidden = (id, navId) => patchDraft((current) => {
    const hiding = !current.hidden.includes(id);
    return {
      ...current,
      hidden: hiding ? [...current.hidden, id] : current.hidden.filter((value) => value !== id),
      pinned: hiding ? current.pinned.filter((value) => value !== id) : current.pinned,
      nav: hiding ? current.nav.filter((value) => value !== navId) : current.nav,
    };
  });
  const toggleNav = (navId) => patchDraft((current) => {
    if (current.nav.includes(navId)) return { ...current, nav: current.nav.filter((value) => value !== navId) };
    if (current.nav.length >= 12) { setNotice(t.navLimit); return current; }
    return { ...current, nav: [...current.nav, navId] };
  });
  const assignGroup = (id, groupId) => patchDraft((current) => ({ ...current, assignments: { ...current.assignments, [id]: groupId } }));

  const onDragStart = (event, id) => {
    dragItemRef.current = id;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', id);
  };
  const onDrop = (event, targetId) => {
    event.preventDefault();
    const sourceId = dragItemRef.current || event.dataTransfer.getData('text/plain');
    if (!sourceId || sourceId === targetId) return;
    patchDraft((current) => {
      const order = current.order.filter((id) => id !== sourceId);
      const targetIndex = Math.max(0, order.indexOf(targetId));
      order.splice(targetIndex, 0, sourceId);
      return { ...current, order };
    });
    dragItemRef.current = '';
  };

  const createGroup = () => {
    const name = newGroupName.trim();
    if (!name) return;
    const baseId = name.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || `group-${Date.now()}`;
    let id = baseId; let counter = 2;
    while (draftConfig.groups.some((group) => group.id === id)) { id = `${baseId}-${counter}`; counter += 1; }
    patchDraft((current) => ({ ...current, groups: [...current.groups, { id, label: name, labelVi: name, accent: newGroupColor }] }));
    setNewGroupName(''); setActiveGroup(id);
  };
  const deleteGroup = (groupId) => {
    if (DEFAULT_LAUNCHER_GROUPS.some((group) => group.id === groupId)) return;
    patchDraft((current) => {
      const assignments = { ...current.assignments };
      Object.keys(assignments).forEach((itemId) => { if (assignments[itemId] === groupId) delete assignments[itemId]; });
      return { ...current, groups: current.groups.filter((group) => group.id !== groupId), assignments };
    });
    if (activeGroup === groupId) setActiveGroup('all');
  };

  const saveChanges = async () => {
    if (observing || saving) return;
    setSaving(true);
    const result = await saveLauncherConfigToCloud(draftConfig, itemIds);
    const saved = result.config;
    setConfig(saved); setDraftConfig(saved); setEditMode(false); setNotice(result.cloud ? t.saved : t.savedLocal);
    setSaving(false);
    window.setTimeout(() => setNotice(''), 3200);
  };
  const restoreDefaults = async () => {
    if (saving) return;
    setSaving(true);
    const result = await resetLauncherConfigToCloud(itemIds);
    const next = result.config;
    setConfig(next); setDraftConfig(next); setActiveGroup('all'); setNotice(result.cloud ? t.saved : t.savedLocal);
    setSaving(false);
  };
  const beginEdit = () => { if(observing)return;setDraftConfig(normalizeLauncherConfig(config, itemIds)); setEditMode(true); setActiveGroup('all'); setNotice(''); };
  const cancelEdit = () => { setDraftConfig(config); setEditMode(false); setActiveGroup('all'); setNotice(''); };

  useEffect(() => {
    const openEditor = () => { if (isAdmin && !observing) beginEdit(); };
    window.addEventListener('bes-launcher-edit', openEditor);
    return () => window.removeEventListener('bes-launcher-edit', openEditor);
  }, [isAdmin, config, itemIds.join('|'),observing]);

  const canDelete = item => Boolean(currentUser && !publicReadonly && !observing && item?.sharedGameId && item?.canDeleteAddedApp && !item?.isHiddenFolder);
  const openRename = item => { if(!canRename && !canDelete(item)) return; setDeleteError(''); setDeleteConfirm(!canRename); setRenameItem(item); setRenameValue(titleOf(item,language)||''); };
  const closeRename = ()=>{ if(deletingRef.current) return; renameDialog.current?.close(); setRenameItem(null); setDeleteConfirm(false); setDeleteError(''); };
  const commitDelete = async ()=>{
    if (!deleteConfirm || !canDelete(renameItem) || saving || deletingRef.current) return;
    deletingRef.current=true; setSaving(true); setDeleteError('');
    const item=renameItem, id=launcherItemId(item), navId=launcherNavId(item);
    const clean=current=>{
      const titles={...current.titles},assignments={...current.assignments};
      delete titles[id]; delete assignments[id];
      return {...current,titles,assignments,order:current.order.filter(x=>x!==id),pinned:current.pinned.filter(x=>x!==id),hidden:current.hidden.filter(x=>x!==id),nav:current.nav.filter(x=>x!==navId)};
    };
    try {
      const result=await deleteCustomGame(currentUser,item.sharedGameId);
      if(!result.ok){setDeleteError(result.message || (language==='vi'?'Không thể xóa ứng dụng.':'Could not delete application.'));return;}
      setDeletedAppIds(previous=>[...previous,id]);
      setConfig(clean); setDraftConfig(clean);
      setNotice(language==='vi'?'Đã xóa ứng dụng khỏi kho.':'Application removed from directory.');
      deletingRef.current=false; closeRename();
    } catch(error) { setDeleteError(language==='vi'?'Không thể xóa ứng dụng. Vui lòng thử lại.':'Could not delete application. Please retry.'); }
    finally {deletingRef.current=false;setSaving(false);}
  };
  const commitRename = async (reset=false)=>{
    if(!canRename || !renameItem || saving || (!reset && !renameValue.trim())) return;
    const id=launcherItemId(renameItem);
    const change=current=>{ const titles={...current.titles}; if(reset) delete titles[id]; else titles[id]=renameValue.trim().slice(0,100); return {...current,titles}; };
    if(editMode){ patchDraft(change); closeRename(); return; }
    setSaving(true);
    try { const result=await saveLauncherConfigToCloud(change(config),itemIds); setConfig(result.config);setDraftConfig(result.config);setNotice(result.cloud?t.saved:t.savedLocal);closeRename(); } finally {setSaving(false);}
  };
  const renderAppRow = (item, keyPrefix = '') => (
    <AppListRow
      key={`${keyPrefix}${item.route || 'tool'}-${item.slug}`}
      item={item}
      language={language}
      currentUser={currentUser}
      editMode={editMode}
      config={workingConfig}
      groupOptions={groupOptions}
      onTogglePin={togglePin}
      onToggleHidden={toggleHidden}
      onToggleNav={toggleNav}
      onAssignGroup={assignGroup}
      onDragStart={onDragStart}
      onDrop={onDrop}
      observerOpen={observerOpen}
      onRename={canRename ? openRename : undefined}
      onDelete={!canRename && canDelete(item) ? openRename : undefined}
    />
  );

  if(inlineApp) return <section className="av-inline-app" aria-label={inlineApp.label}><header><button type="button" onClick={()=>{setInlineApp(null);requestAnimationFrame(()=>window.scrollTo(0,directoryScroll.current));}}><ArrowLeft size={18}/>{language==='vi'?'Ứng dụng':'Apps'}</button><div><strong>{inlineApp.label}</strong><small>{inlineApp.host}</small></div><button type="button" onClick={()=>setFrameRevision(v=>v+1)} aria-label={language==='vi'?'Tải lại':'Reload'}><RefreshCw size={18}/></button></header><iframe key={`${inlineApp.href}-${frameRevision}`} title={inlineApp.label} src={inlineApp.href} referrerPolicy="strict-origin-when-cross-origin" sandbox={inlineApp.sameOrigin?'allow-scripts allow-forms allow-downloads':'allow-scripts allow-forms allow-same-origin allow-downloads allow-presentation'} allow="fullscreen" allowFullScreen/><p>{language==='vi'?'Nếu nội dung không hiển thị, website có thể không cho phép nhúng.':'If content does not appear, the website may prohibit embedding.'}</p></section>;

  return (
    <div data-directory-filters={showDirectoryFilters || editMode ? 'open' : undefined} data-public-readonly-apps={publicReadonly ? 'true' : undefined} className={`flat-design-home flat-apps-directory apps-directory-native ${hueMode ? 'apps-directory--hue' : ''} launcher-v10831 launcher-v1136 launcher-command-center launcher-style-radial density-${density} ${editMode ? 'is-launcher-edit-mode' : ''}`} aria-label="Creative apps directory">
      {renameItem && <dialog ref={renameDialog} className="av-rename-dialog av-app-management-dialog" onCancel={e=>{e.preventDefault();closeRename();}}>
        <form onSubmit={e=>{e.preventDefault();if(deleteConfirm)commitDelete();else commitRename();}}>
          <h2>{deleteConfirm?<Trash2 size={19}/>:<Pencil size={19}/>} {deleteConfirm?(language==='vi'?'Xóa ứng dụng':'Delete application'):(language==='vi'?'Chỉnh sửa ứng dụng':'Edit application')}</h2>
          {deleteConfirm ? <div className="av-app-delete-copy"><strong>{titleOf(renameItem,language)}</strong><p>{language==='vi'?'Xóa liên kết này khỏi kho ứng dụng? Thao tác không thể hoàn tác. Website gốc và dữ liệu trên website đó không bị xóa.':'Remove this link from the directory? This cannot be undone. The external website and its data are unaffected.'}</p></div> : <input autoFocus required maxLength={100} value={renameValue} onChange={e=>setRenameValue(e.target.value)} aria-label={language==='vi'?'Tên hiển thị':'Display name'}/>}
          {deleteError && <p className="av-app-delete-error" role="alert">{deleteError}</p>}
          {!deleteConfirm && canDelete(renameItem) && <button type="button" className="av-app-delete-action" disabled={saving} onClick={()=>{setDeleteConfirm(true);setDeleteError('');}}><Trash2 size={16}/>{language==='vi'?'Xóa ứng dụng':'Delete application'}</button>}
          <footer>{!deleteConfirm && <button type="button" disabled={saving} onClick={()=>commitRename(true)}>{language==='vi'?'Tên mặc định':'Default name'}</button>}<button type="button" disabled={saving} onClick={()=>{if(deleteConfirm&&canRename){setDeleteConfirm(false);setDeleteError('');}else closeRename();}}>{language==='vi'?'Hủy':'Cancel'}</button><button type="submit" className={deleteConfirm?'av-app-delete-confirm':''} disabled={saving|| (deleteConfirm?!canDelete(renameItem):!renameValue.trim())}>{deleteConfirm?(saving?(language==='vi'?'Đang xóa…':'Deleting…'):(language==='vi'?'Xác nhận xóa':'Confirm deletion')):(language==='vi'?'Lưu':'Save')}</button></footer>
        </form>
      </dialog>}
      {notice && !editMode && <div className="av-rename-notice" role="status">{notice}<button type="button" onClick={()=>setNotice('')} aria-label={language==='vi'?'Đóng':'Close'}>×</button></div>}
      {!observing && <TopMenu language={language} setLanguage={setLanguage} hasApiKey={hasApiKey} currentUser={currentUser} />}
      <AppsDirectoryHero
        language={language} isAdmin={isAdmin} editMode={editMode} saving={saving} visibleItems={visibleItems}
        pinnedCount={workingConfig.pinned.length} navCount={workingConfig.nav.length} previewItems={heroPreviewItems}
        onBrowse={() => {
          if (hueMode) { setActiveGroup('all'); setSearchQuery(''); }
          document.getElementById('apps-directory-grid')?.scrollIntoView({ behavior: 'auto', block: 'start' });
        }}
        showFilters={showDirectoryFilters || editMode} onToggleFilters={hueMode && !editMode ? () => setShowDirectoryFilters(value => !value) : undefined} hueEditorial={hueMode}
        onEdit={editMode ? cancelEdit : beginEdit} onSave={saveChanges} onReset={restoreDefaults}
      />

      {(!hueMode || showDirectoryFilters || editMode) && <section id="apps-directory-filter-panel" className="av-directory-controls" aria-label={t.search}>
        <QuickSearch className="av-directory-search" value={searchQuery} onValueChange={setSearchQuery} placeholder={t.searchPlaceholder} label={t.search} clearLabel={language === 'vi' ? 'Xóa tìm kiếm' : 'Clear search'}/>
        <button type="button" className="av-directory-command" disabled={observing} onClick={() => window.dispatchEvent(new CustomEvent('bes-command-palette-open'))}><Command size={16} aria-hidden="true"/><span>{language === 'vi' ? 'Tìm nhanh' : 'Quick search'}</span><kbd>⌘K</kbd></button>
        <SegmentedControl className="av-directory-density" label={t.density} value={density} onChange={setDensity} items={[{value:'comfortable',label:t.comfortable,icon:<LayoutGrid size={15} aria-hidden="true"/>},{value:'compact',label:t.compact,icon:<List size={15} aria-hidden="true"/>}]}/>
      </section>}

      {editMode && <section className="launcher-admin-panel">
        <div className="launcher-editor-intro"><strong>{t.customize}</strong><p>{t.dragHint}</p></div>
        <div className="launcher-create-group"><label><span>{t.addGroup}</span><input value={newGroupName} onChange={(event) => setNewGroupName(event.target.value.slice(0, 40))} placeholder={t.groupName} onKeyDown={(event) => { if (event.key === 'Enter') createGroup(); }} /></label><input type="color" value={newGroupColor} onChange={(event) => setNewGroupColor(event.target.value)} aria-label="Group color" /><button type="button" onClick={createGroup} disabled={!newGroupName.trim()}>＋ {t.create}</button></div>
        <div className="launcher-group-manager">{groupOptions.map((group) => <span key={group.id} style={{ '--group-accent': group.accent }}><i /> <b>{language === 'vi' ? group.labelVi : group.label}</b>{!DEFAULT_LAUNCHER_GROUPS.some((item) => item.id === group.id) && <button type="button" onClick={() => deleteGroup(group.id)} aria-label="Delete group">×</button>}</span>)}</div>
        {notice && <div className="launcher-notice">{notice}</div>}
      </section>}

      <section className="flat-apps-group-rail launcher-group-rail" aria-label="Workflow groups">
        <GroupRail group={{ id: 'all', label: 'All apps', labelVi: 'Tất cả', accent: '#191515' }} count={visibleItems.length} language={language} active={activeGroup === 'all'} onClick={() => setActiveGroup('all')} />
        {groupOptions.map((group) => <GroupRail key={group.id} group={group} count={groupCounts[group.id] || 0} language={language} active={activeGroup === group.id} onClick={() => setActiveGroup(group.id)} />)}
      </section>

      <main id="apps-directory-grid" className={`apps-directory-list-native ${showGroupedDirectory ? 'is-grouped-editorial' : ''}`} aria-label="Application list">
        {showGroupedDirectory ? (
          <div className="apps-directory-group-grid">
            {directoryGroups.map((group) => (
              <section key={group.id} className="apps-directory-group-panel" style={{ '--group-accent': group.accent }}>
                <header className="apps-directory-group-heading">
                  <span className="apps-directory-group-mark" aria-hidden="true">▦</span>
                  <strong>{language === 'vi' ? group.labelVi : group.label}</strong>
                  <small>{group.items.length}</small>
                </header>
                <div className="apps-directory-group-items">
                  {(publicReadonly ? group.items : group.items.slice(0, 4)).map((item) => renderAppRow(item, `${group.id}-`))}
                </div>
                {!publicReadonly && group.items.length > 4 && (
                  <button type="button" className="apps-directory-group-more" onClick={() => setActiveGroup(group.id)}>
                    <span>›</span>{language === 'vi' ? `Xem tất cả ${group.items.length} ứng dụng` : `View all ${group.items.length} apps`}
                  </button>
                )}
              </section>
            ))}
          </div>
        ) : (
          <>
            {filteredItems.map((item) => renderAppRow(item))}
            {!filteredItems.length && <div className="launcher-empty-group">{searchQuery ? t.noSearch : t.empty}</div>}
          </>
        )}
      </main>

      {pinnedItems.length > 0 && !showGroupedDirectory && <aside className="flat-pinned-apps flat-apps-pins launcher-pinned-apps apps-directory-pinned-native" aria-label="Pinned apps">
        <div><strong>{t.pinned}</strong><small>{t.flow}</small></div>
        <div className="flat-chip-row">{pinnedItems.map((item) => {
          const profile = getAppDesignProfile(item.slug);
          return <button key={`pin-${item.slug}`} type="button" className="flat-app-chip" style={{ '--chip-bg': profile.accent }} onClick={(event) => observing ? observerOpen(item) : launch(targetFor(item), titleOf(item, language), profile.accent, event.currentTarget)}><FlatAppIcon type={profile.icon} slug={item.slug} /><span>{titleOf(item, language)}</span></button>;
        })}</div>
      </aside>}
    </div>
  );
}