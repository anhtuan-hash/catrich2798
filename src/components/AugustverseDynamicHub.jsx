import React, { useEffect, useMemo, useRef, useState } from 'react';
import { hasRouteAccess, hasToolAccess } from '../utils/permissions.js';
import './AugustverseDynamicHub.css';
import { GlobalDriveMusicControls, useGlobalDriveMusic } from './GlobalDriveMusic.jsx';
import AugustverseControlCenter from './AugustverseControlCenter.jsx';

const ZONE = 'Asia/Ho_Chi_Minh';
const CITIES = {
  hue: { name: 'Huế', lat: 16.4637, lon: 107.5909 },
  hcm: { name: 'TP.HCM', lat: 10.8231, lon: 106.6297 },
  tdm: { name: 'Thủ Dầu Một', lat: 10.9804, lon: 106.6519 },
  hanoi: { name: 'Hà Nội', lat: 21.0278, lon: 105.8342 },
  danang: { name: 'Đà Nẵng', lat: 16.0544, lon: 108.2022 },
};
const CACHE_MS = 30 * 60 * 1000;
function read(key, fallback) { try { return JSON.parse(localStorage.getItem(key) || 'null') ?? fallback; } catch { return fallback; } }
function save(key, value) { try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* optional */ } }
function weatherGlyph(code, day) {
  if (code === 0) return day ? 'sun' : 'moon';
  if (code <= 2) return day ? 'partly' : 'cloud';
  if (code <= 48) return 'cloud';
  if (code >= 95) return 'storm';
  return 'rain';
}
function Glyph({ name }) {
  const paths = {
    sun: <><circle cx="12" cy="12" r="4"/><path d="M12 2v3m0 14v3M2 12h3m14 0h3M5 5l2 2m10 10 2 2M19 5l-2 2M7 17l-2 2"/></>,
    moon: <path d="M20 15a8 8 0 0 1-11-11 8.5 8.5 0 1 0 11 11Z"/>,
    partly: <><path d="M11 2v2M3 10H1m4-5 1 1m12-1-1 1M5 11a5 5 0 0 1 10-1"/><path d="M6 19h13a3 3 0 0 0 0-6 5 5 0 0 0-9-2 4 4 0 0 0-4 8Z"/></>,
    cloud: <path d="M5 19h14a4 4 0 0 0 0-8 6 6 0 0 0-11-1 5 5 0 0 0-3 9Z"/>,
    rain: <><path d="M5 15h14a4 4 0 0 0 0-8 6 6 0 0 0-11-1 5 5 0 0 0-3 9Z"/><path d="m8 18-1 3m5-3-1 3m5-3-1 3"/></>,
    storm: <><path d="M5 14h14a4 4 0 0 0 0-8 6 6 0 0 0-11-1 5 5 0 0 0-3 9Z"/><path d="m13 14-3 4h4l-3 4"/></>,
    calendar: <><rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18m-13 4h2m4 0h2m-8 3h2"/></>,
    bulb: <><path d="M9 18h6m-5 3h4M8 15a7 7 0 1 1 8 0c-1 .6-1 1-1 2H9c0-1 0-1.4-1-2Z"/></>,
    apps: <><rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/></>,
    chevron: <path d="m9 6 6 6-6 6"/>,
    clock: <><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
  };
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name] || paths.cloud}</svg>;
}
function useWeather(city) {
  const cacheKey = 'av-hub-weather-v1:' + city;
  const [state, setState] = useState(null);
  useEffect(() => {
    let alive = true;
    let pending = false;
    const controller = new AbortController();
    const cached = read(cacheKey, null);
    setState(cached && Date.now() - cached.at < 2 * 60 * 60 * 1000 ? cached : null);
    async function refresh() {
      if (pending || document.hidden || !navigator.onLine) return;
      const last = read(cacheKey, null);
      if (last && Date.now() - last.at < CACHE_MS) { if (alive) setState(last); return; }
      pending = true;
      try {
        const { lat, lon } = CITIES[city];
        const query = new URLSearchParams({ latitude: String(lat), longitude: String(lon), current: 'temperature_2m,weather_code,is_day', timezone: ZONE, forecast_days: '1' });
        const res = await fetch('https://api.open-meteo.com/v1/forecast?' + query, { signal: controller.signal, credentials: 'omit' });
        if (!res.ok) throw new Error('Weather unavailable');
        const data = (await res.json()).current;
        if (!Number.isFinite(data?.temperature_2m) || !Number.isFinite(data?.weather_code)) throw new Error('Invalid weather');
        const next = { at: Date.now(), temp: Math.round(data.temperature_2m), code: data.weather_code, day: Boolean(data.is_day), city };
        if (alive) { save(cacheKey, next); setState(next); }
      } catch {
        if (alive) setState(last && Date.now() - last.at < 2 * 60 * 60 * 1000 ? last : null);
      } finally { pending = false; }
    }
    refresh();
    const timer = window.setInterval(refresh, CACHE_MS);
    window.addEventListener('online', refresh);
    document.addEventListener('visibilitychange', refresh);
    return () => { alive = false; controller.abort(); clearInterval(timer); window.removeEventListener('online', refresh); document.removeEventListener('visibilitychange', refresh); };
  }, [city, cacheKey]);
  return state?.city === city ? state : null;
}

export default function AugustverseDynamicHub({ currentUser, language = 'vi', route, selectedTool, accountOpen, closeAccount, openRoute, children }) {
  const vi = language !== 'en';
  const userKey = String(currentUser?.id || currentUser?.email || 'guest');
  const recentKey = 'av-hub-recent-v1:' + userKey;
  const cityKey = 'av-hub-city-v1:' + userKey;
  const [open, setOpen] = useState(false);
  const [now, setNow] = useState(() => Date.now());
  const [city, setCity] = useState(() => { const c = read(cityKey, 'hue'); return CITIES[c] ? c : 'hue'; });
  const [recent, setRecent] = useState(() => read(recentKey, []));
  const root = useRef(null);
  const slot = useRef(null);
  const trigger = useRef(null);
  const weather = useWeather(city);
  const music=useGlobalDriveMusic();
  const [activity,setActivity]=useState(null),activityTimer=useRef(0),activityPriority=useRef(0);
  const showActivity=React.useCallback((kind,label,priority=1,duration=3600)=>{
    if(priority<activityPriority.current)return;
    clearTimeout(activityTimer.current);activityPriority.current=priority;setActivity({kind,label});
    activityTimer.current=window.setTimeout(()=>{activityPriority.current=0;setActivity(null);},duration);
  },[]);
  useEffect(()=>{if(music?.playing&&music.trackTitle)showActivity('music',music.trackTitle,1,4200);else if(!music?.playing&&activityPriority.current===1){clearTimeout(activityTimer.current);activityPriority.current=0;setActivity(null);}},[music?.trackTitle,music?.playing,showActivity]);
  useEffect(()=>{
    const notice=e=>{if(currentUser&&e.detail?.id)showActivity('notice',vi?'Thông báo mới':'New notification',3,3800);};
    // Only explicit save events; never infer server success from a click.
    const saveState=e=>{const state=e.detail?.status||e.detail?.state;if(state==='saving'||state==='syncing')showActivity('saving',vi?'Đang lưu…':'Saving…',2,6500);else if(state==='saved'||state==='success')showActivity('saved',vi?'Đã lưu':'Saved',2,2800);else if(state==='error')showActivity('error',vi?'Lưu chưa thành công':'Save failed',3,4500);};
    window.addEventListener('bes-global-notification',notice);window.addEventListener('bes-autosave-state',saveState);
    return()=>{window.removeEventListener('bes-global-notification',notice);window.removeEventListener('bes-autosave-state',saveState);clearTimeout(activityTimer.current);};
  },[currentUser,vi,showActivity]);
  useEffect(()=>{activityPriority.current=0;setActivity(null);},[userKey]);
  const locale = vi ? 'vi-VN' : 'en-GB';
  const clock = new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: ZONE }).format(now);
  const date = new Intl.DateTimeFormat(locale, { weekday: 'short', day: '2-digit', month: '2-digit', timeZone: ZONE }).format(now);
  const entries = useMemo(() => !currentUser ? [] : [
    { id: 'dashboard', label: 'Dashboard', href: '#/dashboard', allowed: hasRouteAccess(currentUser, 'dashboard') },
    { id: 'homeroom', label: vi ? 'Chủ nhiệm' : 'Homeroom', href: '#/homeroom', allowed: hasRouteAccess(currentUser, 'homeroom') },
    { id: 'gradebook-studio', label: vi ? 'Sổ điểm' : 'Gradebook', href: '#/tool/gradebook-studio', allowed: hasToolAccess(currentUser, 'gradebook-studio') },
    { id: 'lesson-check-studio', label: vi ? 'Kiểm tra' : 'Assessment', href: '#/tool/lesson-check-studio', allowed: hasToolAccess(currentUser, 'lesson-check-studio') },
    { id: 'brian-team', label: vi ? 'Báo cáo' : 'Reports', href: '#/tool/brian-team', allowed: hasToolAccess(currentUser, 'brian-team') },
    { id: 'work-hub', label: vi ? 'Tổ trưởng' : 'Department', href: '#/work-hub', allowed: hasRouteAccess(currentUser, 'work-hub') },
    { id: 'apps', label: vi ? 'Ứng dụng' : 'Apps', href: '#/apps', allowed: hasRouteAccess(currentUser, 'apps') },
  ].filter(item => item.allowed), [currentUser, vi]);
  useEffect(() => { const timer = setInterval(() => setNow(Date.now()), 1000); return () => clearInterval(timer); }, []);
  useEffect(() => {
    const id = route === 'tool' ? selectedTool?.slug : route;
    setOpen(false);
    if (!entries.some(item => item.id === id)) return;
    const prior = read(recentKey, []);
    const list = [id, ...(Array.isArray(prior) ? prior : []).filter(x => x !== id)].slice(0, 5);
    save(recentKey, list); setRecent(list);
  }, [route, selectedTool?.slug, recentKey, entries]);
  useEffect(() => { if (accountOpen) setOpen(false); }, [accountOpen]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!root.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === 'Escape') { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener('pointerdown', outside); document.addEventListener('keydown', escape);
    return () => { document.removeEventListener('pointerdown', outside); document.removeEventListener('keydown', escape); };
  }, [open]);
  const toggle = () => { closeAccount?.(); setOpen(v => !v); };
  const navigate = (item, event) => { setOpen(false); openRoute(item.href, item.label, event); };
  const schedule = entries.find(item => item.id === 'work-hub');
  const suggestion = entries.find(item => item.id === (route === 'tool' && selectedTool?.slug === 'lesson-check-studio' ? 'gradebook-studio' : 'lesson-check-studio')) || entries.find(item => item.id === 'dashboard');
  const recents = (Array.isArray(recent) ? recent : []).map(id => entries.find(item => item.id === id)).filter(Boolean).slice(0, 3);
  return <div className="av-dynamic-hub" ref={root} data-expanded={open ? 'true' : 'false'} data-weather-code={weather?.code ?? undefined} data-weather-at={weather?.at ?? undefined} data-weather-day={weather ? String(weather.day) : undefined}>
    <button className="av-hub-summary" type="button" ref={trigger} onClick={toggle} aria-expanded={open} aria-label={vi ? 'Mở Dynamic Hub: thời tiết, thời gian và tiện ích' : 'Open Dynamic Hub: weather, time and shortcuts'}>
      <span className="av-hub-weather" title={CITIES[city].name + ' · Open-Meteo'}><span className="av-hub-weather-icon"><Glyph name={weather ? weatherGlyph(weather.code, weather.day) : 'cloud'}/></span><span><b>{weather ? weather.temp + '°C' : '—°C'}</b><small>{CITIES[city].name}</small></span></span>
      <span className="av-hub-clock"><b>{clock}</b><small>{date}</small></span>
      <span className="av-hub-compact"><Glyph name="clock"/></span>
      {activity&&!open&&<span className="av-hub-activity" role="status" data-kind={activity.kind} title={activity.label}><span aria-hidden="true">{activity.kind==='music'?'♫':activity.kind==='notice'?'●':activity.kind==='saved'?'✓':activity.kind==='error'?'!':'↻'}</span><span>{activity.label}</span></span>}
    </button>
    <GlobalDriveMusicControls language={language}/>
    <div className="av-hub-ai-slot" ref={slot} onClickCapture={() => { setOpen(false); closeAccount?.(); }}>
      {!currentUser && <button type="button" className="av-hub-guest-ai brian-nav__ai-button" title={vi ? 'AI · Cần đăng nhập' : 'AI · Sign in required'} aria-label={vi ? 'Đăng nhập để sử dụng AI' : 'Sign in to use AI'} onClick={event => openRoute('#/login', vi ? 'Đăng nhập' : 'Sign in', event)}><img src="/ai-navbar-orbit-icon.svg" alt="" width="29" height="29"/></button>}
    </div>
    {children}
    <AugustverseControlCenter
      open={open} currentUser={currentUser} language={language}
      clock={clock} date={date} city={city} setCity={setCity}
      weather={weather} cities={CITIES} weatherGlyph={weatherGlyph} Glyph={Glyph}
      entries={entries} recents={recents} schedule={schedule}
      onClose={() => { setOpen(false); trigger.current?.focus(); }}
      onNavigate={navigate}
      onSchedule={event => { if (!schedule) return; if (route === 'work-hub') { setOpen(false); window.dispatchEvent(new CustomEvent('bes-ttcm-open', { detail: { view: 'schedule' } })); } else navigate({ ...schedule, href: '#/work-hub?view=schedule' }, event); }}
      onAi={() => { setOpen(false); slot.current?.querySelector('.brian-nav__ai-button, .bes-ai-navbar-hard-button')?.click(); }}
      onCityChange={next => { if (CITIES[next]) { save(cityKey, next); setCity(next); } }}
    />
  </div>;
}
