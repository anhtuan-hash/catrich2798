import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Bell, CalendarDays, Check, CheckCheck, ChevronRight,
  Grid2X2, ListTodo, Music2, Pause, Play, Pin, Search,
  Sparkles, SkipForward, X,
} from 'lucide-react';
import { useGlobalDriveMusic } from './GlobalDriveMusic.jsx';
import './AugustverseControlCenter.css';

// Shares the pre-existing per-account notification cache and bridge event.
// This is a view of authorized, already-delivered items; never fetch as admin.
function cacheKey(user) {
  return 'bes-global-notifications:' + String(user?.id || user?.email || 'guest');
}
function normalize(item) {
  if (!item || typeof item !== 'object' || !item.id || !item.title) return null;
  return {
    ...item, // Keep canonical metadata used by Work Hub delivery/read-state reconciliation.
    id: String(item.id),
    title: String(item.title).slice(0, 240),
    message: String(item.message || '').slice(0, 500),
    createdAt: item.createdAt || item.created_at || null,
    read: Boolean(item.read),
    category: String(item.category || ''),
    priority: String(item.priority || ''),
    chip: String(item.chip || ''),
    target: String(item.target || item.href || ''),
  };
}
function readNotifications(user) {
  if (!user) return [];
  try {
    const raw = JSON.parse(localStorage.getItem(cacheKey(user)) || '[]');
    return Array.isArray(raw) ? raw.map(normalize).filter(Boolean).slice(0, 80) : [];
  } catch { return []; }
}
function order(items) {
  return [...items].sort((a,b) => (Date.parse(b.createdAt) || 0) - (Date.parse(a.createdAt) || 0)).slice(0,80);
}
function when(value,vi) {
  if (!value || !Number.isFinite(Date.parse(value))) return '';
  return new Intl.DateTimeFormat(vi?'vi-VN':'en-GB',{hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(value));
}
function iconFor(item) {
  return item.category === 'work' ? ListTodo : item.category === 'schedule' ? CalendarDays : Bell;
}
function permittedTarget(item,entries) {
  const target=String(item.target || '');
  if (!target.startsWith('#/')) return null;
  const entry=entries.find(e=>target === e.href || target.startsWith(e.href+'?'));
  return entry ? {...entry,href:target} : null;
}
export default function AugustverseControlCenter({
  open,currentUser,language='vi',clock,date,city,weather,cities,weatherGlyph,Glyph,
  entries=[],recents=[],schedule,onClose,onNavigate,onSchedule,onAi,onCityChange,
}) {
  const vi=language!=='en';
  const music=useGlobalDriveMusic();
  const [tab,setTab]=useState('overview');
  const [query,setQuery]=useState('');
  const id=String(currentUser?.id || currentUser?.email || '');
  // Bind the cache to its owning account: a login switch must never copy one
  // user's notifications into another user's local cache.
  const [noticeState,setNoticeState]=useState(()=>({owner:id,items:readNotifications(currentUser)}));
  const notifications=noticeState.owner===id ? noticeState.items : [];
  const setNotifications=update=>setNoticeState(previous=>{
    const current=previous.owner===id?previous.items:readNotifications(currentUser);
    return {owner:id,items:typeof update==='function'?update(current):update};
  });
  useEffect(()=>{ setNoticeState({owner:id,items:readNotifications(currentUser)});setTab('overview');setQuery(''); },[id]);
  useEffect(()=>{
    if (!currentUser) return;
    const key=cacheKey(currentUser);
    const incoming=event=>{
      const item=normalize(event?.detail);
      if (!item) return;
      setNotifications(old=>{
        const prev=old.find(n=>n.id===item.id);
        return order([ {...item,read:Boolean(prev?.read || item.read)}, ...old.filter(n=>n.id!==item.id) ]);
      });
    };
    const storage=event=>{
      if (event.key===key) setNotifications(readNotifications(currentUser));
    };
    window.addEventListener('bes-global-notification',incoming);
    window.addEventListener('storage',storage);
    return ()=>{window.removeEventListener('bes-global-notification',incoming);window.removeEventListener('storage',storage);};
  },[id]);
  useEffect(()=>{
    // Local user-facing read state only; no backend writes or new privileges.
    if (!currentUser || currentUser.sandbox === true || noticeState.owner !== id) return;
    try { localStorage.setItem(cacheKey(currentUser),JSON.stringify(notifications)); } catch { /* storage optional */ }
  },[notifications,id,noticeState.owner]);
  const unread=notifications.filter(n=>!n.read).length;
  const visible=useMemo(()=>order(notifications).filter(n=>{
    const term=query.trim().toLocaleLowerCase();
    return !term || (n.title+' '+n.message).toLocaleLowerCase().includes(term);
  }),[notifications,query]);
  const mark=(key)=>{
    setNotifications(old=>old.map(n=>key==='*'||n.id===key?{...n,read:true}:n));
  };
  const goNotification=(item,event)=>{
    mark(item.id);
    const target=permittedTarget(item,entries);
    if (target) onNavigate(target,event);
  };
  const allowedShortcuts=useMemo(()=>[
    entries.find(x=>x.id==='dashboard'),
    entries.find(x=>x.id==='work-hub'),
    entries.find(x=>x.id==='gradebook-studio'),
    entries.find(x=>x.id==='brian-team'),
  ].filter(Boolean),[entries]);
  const notificationsView=<div className="av-cc-feed" aria-live="polite">
    {visible.length ? visible.map(item=>{
      const Icon=iconFor(item);
      const target=permittedTarget(item,entries);
      const priority=['high','urgent','critical'].includes(item.priority.toLowerCase()) || item.chip;
      return <article className={'av-cc-notice'+(!item.read?' is-unread':'')+(priority?' is-priority':'')} key={item.id}>
        <span className="av-cc-notice-icon"><Icon size={18}/></span>
        <div className="av-cc-notice-copy">
          <div className="av-cc-notice-meta">{priority && <em>{item.chip || (vi?'ƯU TIÊN':'PRIORITY')}</em>}<time>{when(item.createdAt,vi)}</time></div>
          <strong>{item.title}</strong>
          {item.message && <small>{item.message}</small>}
        </div>
        <div className="av-cc-notice-actions">
          {!item.read && <button type="button" onClick={()=>mark(item.id)} aria-label={vi?'Đánh dấu đã đọc':'Mark read'} title={vi?'Đánh dấu đã đọc':'Mark read'}><Check size={17}/></button>}
          {target && <button type="button" onClick={event=>goNotification(item,event)} aria-label={vi?'Xem thông báo':'Open notification'}><ChevronRight size={18}/></button>}
        </div>
      </article>;
    }) : <div className="av-cc-empty"><CheckCheck size={23}/><strong>{vi?'Không có thông báo':'No notifications'}</strong><small>{query ? (vi?'Không tìm thấy kết quả phù hợp.':'No matching results.') : (vi?'Các cập nhật được gửi đến tài khoản sẽ xuất hiện ở đây.':'Updates delivered to your account will appear here.')}</small></div>}
  </div>;
  const weatherView=<div className="av-cc-glass-card av-cc-weather">
    <div className="av-cc-weather-icon"><Glyph name={weather?weatherGlyph(weather.code,weather.day):'cloud'}/></div>
    <div className="av-cc-weather-value"><strong>{weather ? weather.temp+'°C' : '—°C'}</strong><small>{cities[city]?.name||city}</small></div>
    <div className="av-cc-weather-right"><span>{vi?'Thời tiết hiện tại':'Current weather'}</span><small>Open-Meteo</small></div>
    <select value={city} onChange={e=>onCityChange(e.target.value)} aria-label={vi?'Thành phố thời tiết':'Weather city'}>{Object.entries(cities).map(([key,value])=><option key={key} value={key}>{value.name}</option>)}</select>
  </div>;
  const mediaView=<div className="av-cc-glass-card av-cc-player">
    <div className="av-cc-player-art"><Music2 size={22}/></div>
    <div className="av-cc-player-copy"><strong>{vi?'Âm nhạc':'Music'}</strong><small className={music?.trackTitle?'av-cc-track-title':''} title={music?.trackTitle||undefined}>{music?.trackTitle || (music?.available?(music.playing?(vi?'Đang phát':'Now playing'):(vi?'Đã tạm dừng':'Paused')):(vi?'Chưa cấu hình phát nhạc':'Playback unavailable'))}</small>{music?.trackTitle&&<small className="av-cc-player-status">{music.playing?(vi?'Đang phát':'Now playing'):(vi?'Đã tạm dừng':'Paused')}</small>}<div className={'av-cc-wave'+(music?.playing?' is-playing':'')} aria-hidden="true">{[8,14,10,18,12,22,13,17,11,20,9,15,7,12,16,10].map((h,i)=><i key={i} style={{'--wave-height':h+'px','--wave-delay':(i%5)*-0.13+'s'}}/>)}</div></div>
    <div className="av-cc-player-actions" data-av-music-control="true"><button type="button" disabled={!music?.available} onClick={()=>music?.toggle?.()} aria-label={music?.playing?(vi?'Tạm dừng':'Pause'):(vi?'Phát':'Play')}>{music?.playing?<Pause size={20} fill="currentColor"/>:<Play size={20} fill="currentColor"/>}</button><button type="button" disabled={!music?.available || (music?.count || 0) < 2} onClick={()=>music?.next?.()} aria-label={vi?'Bài tiếp theo':'Next track'}><SkipForward size={18}/></button></div>
  </div>;
  const quickView=<div className="av-cc-quick">
    <div className="av-cc-section-title"><strong>{vi?'Tiện ích nhanh':'Quick utilities'}</strong></div>
    <div className="av-cc-quick-grid">
      {currentUser && <button type="button" onClick={onAi}><Sparkles size={22}/><span>{vi?'Mở AI':'Open AI'}</span></button>}
      {schedule && <button type="button" onClick={onSchedule}><CalendarDays size={22}/><span>{vi?'Xem lịch':'Schedule'}</span></button>}
      {allowedShortcuts.filter(x=>!['dashboard','work-hub'].includes(x.id)).slice(0,2).map(item=><button type="button" key={item.id} onClick={event=>onNavigate(item,event)}><Grid2X2 size={22}/><span>{item.label}</span></button>)}
      {!currentUser && <div className="av-cc-guest-hint">{vi?'Đăng nhập để mở tiện ích cá nhân.':'Sign in for personal utilities.'}</div>}
    </div>
  </div>;
  return <section key={open ? "expanded" : "collapsed"} className="av-cc-panel" hidden={!open} aria-label={vi?'Trung tâm thông báo và tiện ích':'Notifications and utilities center'}>
    <div className="av-cc-panel-shine" aria-hidden="true"/>
    <div className="av-cc-content">
      <header className="av-cc-head">
        <div className="av-cc-time"><strong>{clock}</strong><span>{date}</span></div>
        <button className="av-cc-close" type="button" onClick={onClose} aria-label={vi?'Đóng bảng điều khiển':'Close control center'}><X size={17}/></button>
      </header>
      <div className="av-cc-tabs" role="tablist" aria-label={vi?'Chế độ xem':'View'}>
        {[['overview',vi?'Tổng quan':'Overview',Grid2X2],['notifications',vi?'Thông báo':'Notifications',Bell],['utilities',vi?'Tiện ích':'Utilities',Grid2X2]].map(([key,label,Icon])=><button key={key} role="tab" aria-selected={tab===key} className={tab===key?'is-active':''} onClick={()=>setTab(key)} type="button"><Icon size={15}/><span>{label}</span>{key==='notifications'&&unread>0&&<i>{unread}</i>}</button>)}
      </div>
      {tab==='overview' && <div className="av-cc-section av-cc-overview" role="tabpanel">
        <div className="av-cc-metrics"><button onClick={()=>setTab('notifications')} type="button"><Bell size={18}/><strong>{unread}</strong><small>{vi?'Chưa đọc':'Unread'}</small></button><button onClick={()=>setTab('utilities')} type="button"><CalendarDays size={18}/><strong>{schedule?(vi?'Lịch':'Plan'):'—'}</strong><small>{vi?'Công việc':'Schedule'}</small></button><button onClick={()=>setTab('utilities')} type="button"><Pin size={18}/><strong>{recents.length}</strong><small>{vi?'Gần đây':'Recent'}</small></button></div>
        {notifications.length>0 && <div className="av-cc-preview"><div className="av-cc-section-title"><strong>{vi?'Thông báo mới':'Latest notifications'}</strong><button type="button" onClick={()=>setTab('notifications')}>{vi?'Xem tất cả':'View all'} <ChevronRight size={14}/></button></div>{order(notifications).slice(0,2).map(item=>{const Icon=iconFor(item);const target=permittedTarget(item,entries);return <div className={'av-cc-preview-item'+(!item.read?' is-unread':'')} key={item.id}><Icon size={18}/><span><strong>{item.title}</strong><small>{item.message||when(item.createdAt,vi)}</small></span>{target&&<button type="button" onClick={event=>goNotification(item,event)} aria-label={vi?'Xem chi tiết':'View details'}><ChevronRight size={17}/></button>}</div>})}</div>}
        {schedule && <button type="button" className="av-cc-schedule av-cc-glass-card" onClick={onSchedule}><CalendarDays size={21}/><span><strong>{vi?'Lịch hôm nay':'Today’s schedule'}</strong><small>{vi?'Mở lịch làm việc của tổ':'Open department schedule'}</small></span><ChevronRight size={17}/></button>}
        {weatherView}{mediaView}{quickView}
      </div>}
      {tab==='notifications' && <div className="av-cc-section" role="tabpanel"><div className="av-cc-toolbar"><label className="av-cc-search"><Search size={16}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={vi?'Tìm thông báo':'Search notifications'}/></label><button type="button" onClick={()=>mark('*')} disabled={!unread}><CheckCheck size={17}/><span>{vi?'Đã đọc tất cả':'Mark all read'}</span></button></div>{notificationsView}</div>}
      {tab==='utilities' && <div className="av-cc-section av-cc-utilities" role="tabpanel">{weatherView}{mediaView}{quickView}{recents.length>0&&<div className="av-cc-recent"><div className="av-cc-section-title"><strong>{vi?'Ứng dụng gần đây':'Recent apps'}</strong></div><div>{recents.map(item=><button type="button" key={item.id} onClick={event=>onNavigate(item,event)}>{item.label}<ChevronRight size={14}/></button>)}</div></div>}</div>}
    </div>
  </section>;
}
