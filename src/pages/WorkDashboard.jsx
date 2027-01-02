import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  DASHBOARD_SOURCE_EVENTS,
  createEmptyDashboardSnapshot,
  dashboardDueLabel,
  getDashboardDueState,
  loadDashboardSnapshot,
  openDashboardTarget,
} from '../utils/dashboardAggregator.js';
import '../styles/teacher-dashboard-google-authentic.css';
import '../styles/teacher-dashboard-calendar-split.css';
import '../styles/teacher-dashboard-compact-layout.css';
import '../styles/teacher-dashboard-google-colorful.css';
import '../styles/teacher-dashboard-editorial-hero.css';
import '../styles/teacher-dashboard-timeline-v2.css';
import DashboardNewsHub from '../components/DashboardNewsHub.jsx';
import AccountAvatar from '../components/AccountAvatar.jsx';
import DashboardWorkPlanner, { category as plannerCategory } from '../components/DashboardWorkPlanner.jsx';
import DashboardKoiGarden from '../features/koi-garden/DashboardKoiGarden.jsx';
const DashboardTimetable = React.lazy(() => import('../features/timetable/TimetablePage.jsx'));
// Newsroom owns its compact presentation after the six original October 10 design layers.
import '../styles/dashboard-newsroom-editorial-20261023.css';
import '../styles/dashboard-hero-cms.css';
import '../styles/dashboard-hero-minimal-20261023.css';
import '../styles/dashboard-hero-typography.css';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import {
  DASHBOARD_HERO_UPDATED_EVENT, DEFAULT_DASHBOARD_HERO, normalizeDashboardHero, readDashboardHero,
} from '../utils/dashboardHeroCms.js';
import { Pencil, Target, CalendarDays, ChevronRight, ChevronDown, Gamepad2, Maximize, Settings, RefreshCw, ExternalLink } from 'lucide-react';
const DashboardHeroEditor = React.lazy(() => import('../components/DashboardHeroEditor.jsx'));
import { dashboardLocalDayKey, isDashboardTeachingPeriod } from '../utils/dashboardClassification.js';
const EventPopupHost = React.lazy(() => import('../features/events/dashboard/EventPopupHost.jsx'));
// Last route-local style: align all Dashboard sections to the app-shell/HomeRoom gutters.
import '../styles/dashboard-align-homeroom-edges.css';
import '../styles/dashboard-hue-editorial.css';
import '../styles/dashboard-hero-hue-panorama.css';
import '../styles/dashboard-thpt-workspace.css';
const DashboardTHPTPracticeHub = React.lazy(() => import('./THPTPracticeHub.jsx'));


const BABADUM_URL = 'https://babadum.com/';
const BABADUM_TIMEOUT_MS = 15000;
const BABADUM_INITIAL_LOAD = { phase: 'idle', revision: 0, attempt: 0 };

// Iframe load is only a navigation signal, not proof that the remote game initialized.
// Keep the recovery controls available even after load (cross-origin DOM is inaccessible).
function nextBabadumLoad(state, action, revision = state.revision) {
  if (revision !== state.revision) return state;
  if (action === 'start') return state.phase === 'idle' ? { ...state, phase: 'loading' } : state;
  if (action === 'reload') return { phase: 'loading', revision: state.revision + 1, attempt: 0 };
  if (state.phase !== 'loading') return state;
  if (action === 'load') return { ...state, phase: 'navigated' };
  if (action === 'failure') return state.attempt === 0
    ? { phase: 'loading', revision: state.revision + 1, attempt: 1 }
    : { ...state, phase: 'timeout' };
  return state;
}

function DashboardBaBaDum({ language = 'vi' }) {
  const vi = language !== 'en';
  const [collapsed, setCollapsed] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [load, setLoad] = useState(BABADUM_INITIAL_LOAD);
  const { phase, revision, attempt } = load;
  const start = () => setLoad(previous => nextBabadumLoad(previous, 'start'));
  const reload = () => {
    setLoad(previous => nextBabadumLoad(previous, 'reload'));
    setCollapsed(false);
    setOptionsOpen(false);
  };
  const settle = (action, eventRevision) =>
    setLoad(previous => nextBabadumLoad(previous, action, eventRevision));
  const [optionsOpen, setOptionsOpen] = useState(false);
  const panelRef = useRef(null);
  const expandButton = useRef(null);
  const [nativeFullscreen, setNativeFullscreen] = useState(false);
  useEffect(() => {
    const update = () => setNativeFullscreen(document.fullscreenElement === panelRef.current);
    document.addEventListener('fullscreenchange', update);
    return () => document.removeEventListener('fullscreenchange', update);
  }, []);
  useEffect(() => {
    if (collapsed || phase !== 'idle') return undefined;
    const panel = panelRef.current;
    if (!panel || typeof IntersectionObserver === 'undefined') return undefined;
    const observer = new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) {
        setLoad(previous => nextBabadumLoad(previous, 'start'));
        observer.disconnect();
      }
    }, { rootMargin: '160px 0px', threshold: 0 });
    observer.observe(panel);
    return () => observer.disconnect();
  }, [collapsed, phase]);
  useEffect(() => {
    if (collapsed || phase !== 'loading') return undefined;
    const timer = window.setTimeout(() => {
      setLoad(previous => nextBabadumLoad(previous, 'failure', revision));
    }, BABADUM_TIMEOUT_MS);
    return () => window.clearTimeout(timer);
  }, [collapsed, phase, revision]);
  useEffect(() => {
    if (!expanded) return undefined;
    const escape = event => {
      if (event.key === 'Escape') {
        setExpanded(false);
        expandButton.current?.focus();
      }
    };
    window.addEventListener('keydown', escape);
    return () => window.removeEventListener('keydown', escape);
  }, [expanded]);
  const toggleFullscreen = async () => {
    if (document.fullscreenElement === panelRef.current) {
      await document.exitFullscreen?.();
      return;
    }
    if (expanded) { setExpanded(false); return; }
    setCollapsed(false);
    start();
    try {
      if (panelRef.current?.requestFullscreen && document.fullscreenEnabled) {
        await panelRef.current.requestFullscreen();
        return;
      }
    } catch { /* iPad and unsupported native fullscreen use the local expanded view. */ }
    setExpanded(true);
  };
  return <section ref={panelRef} className={'av-dashboard-babadum' + (expanded ? ' is-expanded' : '')} data-collapsed={collapsed ? 'true' : 'false'} data-babadum-state={phase} aria-label="BaBaDum">
    <style>{`
      .av-dashboard-babadum{width:100%;min-width:0;box-sizing:border-box;background:#fffcf7;border:1px solid #e3d8c7;border-radius:16px;padding:9px;box-shadow:0 3px 10px #3020110a;color:#102f43}
      /* Full viewport section in normal Dashboard flow; never auto-open a modal. */
      .av-dashboard-babadum[data-collapsed="false"]{height:100vh;height:100dvh;display:flex;flex-direction:column;min-height:0}
      .av-dashboard-babadum .av-bd-header{flex:0 0 auto;display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:3px 5px 10px;min-width:0}
      .av-dashboard-babadum .av-bd-title{display:flex;align-items:center;gap:10px;font-weight:750;font-size:clamp(17px,1.65vw,22px);white-space:nowrap}
      .av-dashboard-babadum .av-bd-icon{display:grid;place-items:center;width:35px;height:35px;border-radius:9px;background:#a92d2e;color:#fff}
      .av-dashboard-babadum .av-bd-description{border-left:1px solid #e3d8c7;padding-left:12px;font-size:13px;font-style:italic;color:#58534b}
      .av-dashboard-babadum .av-bd-actions{margin-left:auto;display:flex;align-items:center;gap:8px;flex-wrap:wrap}
      .av-dashboard-babadum .av-bd-actions button,.av-dashboard-babadum .av-bd-actions a{display:inline-flex;align-items:center;justify-content:center;gap:7px;min-height:34px;padding:6px 12px;border:1px solid #e0d7c9;border-radius:20px;background:#fffdf8;color:#102f43;font:inherit;font-size:12px;font-weight:650;text-decoration:none;cursor:pointer;box-sizing:border-box}
      .av-dashboard-babadum .av-bd-actions button:focus-visible,.av-dashboard-babadum .av-bd-actions a:focus-visible{outline:2px solid #a92d2e;outline-offset:2px}
      .av-dashboard-babadum .av-bd-options{position:relative}
      .av-dashboard-babadum .av-bd-menu{position:absolute;top:calc(100% + 6px);right:0;z-index:4;min-width:165px;padding:6px;display:grid;gap:4px;background:#fffdf8;border:1px solid #e0d7c9;border-radius:12px;box-shadow:0 8px 24px #30201120}
      .av-dashboard-babadum .av-bd-menu>*{justify-content:flex-start;white-space:nowrap}
      .av-dashboard-babadum .av-bd-stage{position:relative;display:flex;flex:1 1 0%;min-height:0;overflow:hidden;border-radius:12px;background:#f1f4f5}
      .av-dashboard-babadum .av-bd-stage[hidden]{display:none!important}
      .av-dashboard-babadum .av-bd-frame{display:block;width:100%;flex:1 1 0%;height:100%;min-height:0;border:0;border-radius:12px;background:#80c7e5}
      .av-dashboard-babadum .av-bd-stage[data-state="loading"] .av-bd-frame{opacity:0;pointer-events:none}
      .av-dashboard-babadum .av-bd-placeholder{position:absolute;inset:0;display:grid;place-items:center;overflow:auto;padding:20px;background:#f1f4f5;text-align:center}
      .av-dashboard-babadum .av-bd-message{width:min(100%,420px);display:grid;justify-items:center;gap:10px;color:#102f43}
      .av-dashboard-babadum .av-bd-message strong{font-size:clamp(17px,2vw,22px)}
      .av-dashboard-babadum .av-bd-message p{margin:0;color:#475965;font-size:14px;line-height:1.5}
      .av-dashboard-babadum .av-bd-help{display:flex;align-items:center;justify-content:flex-end;gap:8px;flex-wrap:wrap;font-size:12px;color:#56616a;padding:0 5px 7px}
      .av-dashboard-babadum .av-bd-help button,.av-dashboard-babadum .av-bd-help a,.av-dashboard-babadum .av-bd-message button,.av-dashboard-babadum .av-bd-message a{display:inline-flex;align-items:center;justify-content:center;gap:6px;border:1px solid #d5d9da;border-radius:10px;padding:7px 11px;background:#fffdf8;color:#102f43;font:inherit;font-weight:650;cursor:pointer;text-decoration:none;min-height:34px;box-sizing:border-box}
      .av-dashboard-babadum .av-bd-message button{background:#a92d2e;color:white;border-color:#a92d2e}
      .av-dashboard-babadum .av-bd-help button:focus-visible,.av-dashboard-babadum .av-bd-help a:focus-visible,.av-dashboard-babadum .av-bd-message button:focus-visible,.av-dashboard-babadum .av-bd-message a:focus-visible{outline:2px solid #a92d2e;outline-offset:2px}
      .av-dashboard-babadum .av-bd-spinner{animation:av-bd-spin 1.1s linear infinite}
      @keyframes av-bd-spin{to{transform:rotate(360deg)}}
      @media(prefers-reduced-motion:reduce){.av-dashboard-babadum .av-bd-spinner{animation:none}}
      @media(max-width:760px){.av-dashboard-babadum .av-bd-help{justify-content:flex-start}.av-dashboard-babadum .av-bd-message{gap:8px}}
      .av-dashboard-babadum.is-expanded,.av-dashboard-babadum:fullscreen{position:fixed!important;inset:0!important;width:100%!important;max-width:none!important;height:100%!important;z-index:2147483000!important;display:flex;flex-direction:column;border-radius:0;box-sizing:border-box;background:#fffcf7}
      .av-dashboard-babadum.is-expanded .av-bd-stage,.av-dashboard-babadum:fullscreen .av-bd-stage{flex:1;min-height:0}
      @media(max-width:760px){.av-dashboard-babadum .av-bd-description{display:none}.av-dashboard-babadum .av-bd-actions{gap:4px}.av-dashboard-babadum .av-bd-actions button{padding:6px 9px}.av-dashboard-babadum .av-bd-full-label{display:none}}
    `}</style>
    <header className="av-bd-header">
      <div className="av-bd-title"><span className="av-bd-icon"><Gamepad2 size={20} aria-hidden="true"/></span>BaBaDum</div>
      <span className="av-bd-description">{vi ? 'Ứng dụng học từ vựng đa ngôn ngữ – Vừa chơi vừa học' : 'Multilingual vocabulary – Play and learn'}</span>
      <div className="av-bd-actions">
        {(expanded || nativeFullscreen) && <button type="button" onClick={toggleFullscreen}><Maximize size={15} aria-hidden="true"/>{vi ? 'Thoát toàn màn hình' : 'Exit fullscreen'}</button>}
        <div className="av-bd-options">
          <button type="button" ref={expandButton} aria-expanded={optionsOpen} onClick={() => setOptionsOpen(v => !v)}><Settings size={15} aria-hidden="true"/>{vi ? 'Tùy chọn' : 'Options'}</button>
          {optionsOpen && <div className="av-bd-menu">
            <button type="button" onClick={() => { setOptionsOpen(false); toggleFullscreen(); }}><Maximize size={15} aria-hidden="true"/>{vi ? 'Chuyển chế độ toàn màn hình' : 'Toggle browser fullscreen'}</button>
            <button type="button" onClick={reload}><RefreshCw size={15} aria-hidden="true"/>{vi ? 'Tải lại ứng dụng' : 'Reload app'}</button>
            <a href={BABADUM_URL} target="_blank" rel="noopener noreferrer" onClick={() => setOptionsOpen(false)}><ExternalLink size={15} aria-hidden="true"/>{vi ? 'Mở tab mới' : 'Open new tab'}</a>
          </div>}
        </div>
        <button type="button" aria-label={collapsed ? (vi ? 'Mở rộng BaBaDum' : 'Expand BaBaDum') : (vi ? 'Thu gọn BaBaDum' : 'Collapse BaBaDum')} aria-expanded={!collapsed} onClick={() => { if (expanded) setExpanded(false); if (nativeFullscreen) document.exitFullscreen?.().catch(() => {}); if (collapsed) start(); setCollapsed(v => !v); setOptionsOpen(false); }}><ChevronDown size={17} style={{transform:collapsed?'rotate(-90deg)':undefined}} aria-hidden="true"/></button>
      </div>
    </header>
    {!collapsed && <div className="av-bd-help">
      <span>{vi ? 'Nếu trò chơi không hiển thị:' : 'If the game does not appear:'}</span>
      <button type="button" onClick={reload}><RefreshCw size={14} aria-hidden="true"/>{vi ? 'Tải lại' : 'Reload'}</button>
      <a href={BABADUM_URL} target="_blank" rel="noopener noreferrer"><ExternalLink size={14} aria-hidden="true"/>{vi ? 'Mở BaBaDum trực tiếp' : 'Open BaBaDum directly'}</a>
    </div>}
    <div className="av-bd-stage" hidden={collapsed} data-state={phase} aria-busy={phase === 'loading'}>
      {(phase === 'loading' || phase === 'navigated') &&
        <iframe key={revision} className="av-bd-frame" title="BaBaDum – Play and learn" src={BABADUM_URL} loading="eager" referrerPolicy="no-referrer" sandbox="allow-scripts allow-forms allow-same-origin allow-downloads allow-presentation" allow="fullscreen" allowFullScreen onLoad={() => settle('load', revision)} onError={() => settle('failure', revision)} tabIndex={phase === 'loading' ? -1 : undefined} aria-hidden={phase === 'loading' ? true : undefined}/>}
      {phase !== 'navigated' && <div className="av-bd-placeholder">
        <div className="av-bd-message">
          {phase === 'loading' ? <RefreshCw className="av-bd-spinner" size={30} aria-hidden="true"/> : <Gamepad2 size={32} aria-hidden="true"/>}
          <strong role="status">{phase === 'idle' ? (vi ? 'BaBaDum sẽ tải khi bạn đến đây' : 'BaBaDum loads when you reach this section') : phase === 'loading' ? (attempt ? (vi ? 'Đang thử kết nối lại…' : 'Retrying connection…') : (vi ? 'Đang tải BaBaDum…' : 'Loading BaBaDum…')) : (vi ? 'BaBaDum chưa phản hồi' : 'BaBaDum has not responded')}</strong>
          <p>{phase === 'idle' ? (vi ? 'Mở trò chơi ngay nếu bạn muốn bắt đầu.' : 'Start the game now if you prefer.') : phase === 'loading' ? (vi ? 'Đang kết nối với website trò chơi. Bạn vẫn có thể mở trực tiếp.' : 'Connecting to the game website. You can also open it directly.') : (vi ? 'Đã thử kết nối lại một lần. Hãy tải lại hoặc mở website gốc.' : 'One retry was attempted. Reload or open the original website.')}</p>
          {phase !== 'loading' && <button type="button" onClick={phase === 'idle' ? start : reload}>{phase === 'idle' ? (vi ? 'Bắt đầu tải' : 'Start loading') : (vi ? 'Thử lại' : 'Try again')}</button>}
        </div>
      </div>}
    </div>
  </section>;
}

const COPY = {
  vi: {
    pageTitle: 'Dashboard', hello: 'Xin chào', teacher: 'Giáo viên', leader: 'Tổ trưởng',
    eyebrow: 'Tổng quan hôm nay', lead: 'Theo dõi lịch làm việc và cập nhật thông tin quan trọng trong Dashboard gọn gàng, dễ dàng.',
    calendar: 'Lịch hôm nay', calendarSummary: 'Công việc và sự kiện trong ngày hôm nay',
    openCalendar: 'Mở lịch đầy đủ', refresh: 'Làm mới', refreshing: 'Đang đồng bộ…',
    upcomingEvents: 'Sự kiện sắp tới', activeDays: 'Ngày có lịch',
    nextEvent: 'Sự kiện gần nhất', noUpcoming: 'Chưa có sự kiện sắp tới', selectedDay: 'Công việc hôm nay',
    events: 'sự kiện', noEvents: 'Trống lịch', today: 'Hôm nay', allDay: 'Cả ngày', source: 'Nguồn',
    quickActions: 'Thao tác nhanh',
    emptyCalendar: 'Hôm nay không có công việc hoặc sự kiện.',
    partial: 'Một số nguồn dữ liệu chưa phản hồi. Dashboard vẫn hiển thị phần dữ liệu đã tải được.', retry: 'Thử lại',
    createWork: 'Mở công việc', uploadResource: 'Tải học liệu', textLab: 'Tạo hoạt động',
    openHomeroom: 'Mở chủ nhiệm', chooseDate: 'Chọn ngày', nearest: 'Xem sự kiện gần nhất',
    currentTime: 'Giờ hiện tại', weather: 'Thời tiết', dateToday: 'Hôm nay', weatherLoading: 'Đang cập nhật',
  },
  en: {
    pageTitle: 'Dashboard', hello: 'Hello', teacher: 'Teacher', leader: 'Team leader',
    eyebrow: 'Today overview', lead: 'Keep your work calendar and important updates together in a clean, easy Dashboard.',
    calendar: 'Today’s schedule', calendarSummary: 'Work and events scheduled for today',
    openCalendar: 'Open full calendar', refresh: 'Refresh', refreshing: 'Syncing…',
    upcomingEvents: 'Upcoming events', activeDays: 'Scheduled days',
    nextEvent: 'Next event', noUpcoming: 'No upcoming events', selectedDay: 'Today’s work',
    events: 'events', noEvents: 'No schedule', today: 'Today', allDay: 'All day', source: 'Source',
    quickActions: 'Quick actions',
    emptyCalendar: 'No work or events scheduled for today.',
    partial: 'Some data sources did not respond. Available data is still shown.', retry: 'Retry',
    createWork: 'Open work', uploadResource: 'Upload resource', textLab: 'Create activity',
    openHomeroom: 'Open homeroom', chooseDate: 'Choose a date', nearest: 'View nearest event',
    currentTime: 'Current time', weather: 'Weather', dateToday: 'Today', weatherLoading: 'Updating',
  },
};

const ICON_PATHS = {
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-1.99.9-1.99 2L3 20c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 16H5V9h14v11Z',
  refresh: 'M17.65 6.35A7.95 7.95 0 0 0 12 4c-4.09 0-7.19 3.72-6.39 7.69l-2.08.67C2.35 7.08 6.38 2 12 2c2.76 0 5.26 1.12 7.07 2.93L22 2v8h-8l3.65-3.65ZM6.35 17.65A7.95 7.95 0 0 0 12 20c4.09 0 7.19-3.72 6.39-7.69l2.08-.67C21.65 16.92 17.62 22 12 22a9.95 9.95 0 0 1-7.07-2.93L2 22v-8h8l-3.65 3.65Z',
  event: 'M16 13h-3v3h-2v-3H8v-2h3V8h2v3h3v2ZM19 4h-1V2h-2v2H8V2H6v2H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2V6c0-1.1-.9-2-2-2Zm0 16H5V9h14v11Z',
  folder: 'M10 4H2c-1.1 0-1.99.9-1.99 2L0 18c0 1.1.9 2 2 2h20c1.1 0 2-.9 2-2V8c0-1.1-.9-2-2-2h-10l-2-2Z',
  task: 'M22 5.18 10.59 16.6l-4.24-4.24 1.41-1.41 2.83 2.83L20.59 3.77 22 5.18ZM19 19H5V5h9V3H5c-1.11 0-2 .9-2 2v14c0 1.1.89 2 2 2h14c1.1 0 2-.9 2-2v-8h-2v8Z',
  school: 'M12 3 1 9l4 2.18v6L12 21l7-3.82v-6L21 10v7h2V9L12 3Zm0 2.18L18.74 9 12 12.82 5.26 9 12 5.18ZM7 12.27l5 2.73 5-2.73v3.73l-5 2.73-5-2.73v-3.73Z',
  apps: 'M4 8h4V4H4v4Zm6 12h4v-4h-4v4Zm-6 0h4v-4H4v4Zm0-6h4v-4H4v4Zm6 0h4v-4h-4v4Zm6-10v4h4V4h-4Zm-6 4h4V4h-4v4Zm6 6h4v-4h-4v4Zm0 6h4v-4h-4v4Z',
  arrow: 'm9.29 6.71 4.59 4.59-4.59 4.59L10.7 17.3l6-6-6-6-1.41 1.41Z',
  warning: 'M1 21h22L12 2 1 21Zm12-3h-2v2h2v-2Zm0-2h-2v-4h2v4Z',
  people: 'M16 11c1.66 0 2.99-1.34 2.99-3S17.66 5 16 5s-3 1.34-3 3 1.34 3 3 3Zm-8 0c1.66 0 2.99-1.34 2.99-3S9.66 5 8 5 5 6.34 5 8s1.34 3 3 3Zm0 2c-2.33 0-7 1.17-7 3.5V19h14v-2.5C15 14.17 10.33 13 8 13Zm8 0c-.29 0-.62.02-.97.05 1.16.84 1.97 1.97 1.97 3.45V19h6v-2.5c0-2.33-4.67-3.5-7-3.5Z',
  game: 'M15 7.5V6a3 3 0 0 0-6 0v1.5A5.5 5.5 0 0 0 3.5 13v5.5A2.5 2.5 0 0 0 6 21c.69 0 1.35-.29 1.82-.8L10 17.8h4l2.18 2.4A2.5 2.5 0 0 0 20.5 18.5V13A5.5 5.5 0 0 0 15 7.5ZM11 6a1 1 0 0 1 2 0v1h-2V6Zm-3 9H6v-2H4v-2h2V9h2v2h2v2H8v2Zm7.5 0a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Zm3-3a1.5 1.5 0 1 1 0-3 1.5 1.5 0 0 1 0 3Z',
  magic: 'M12 2l1.4 3.1L16.5 6.5l-3.1 1.4L12 11l-1.4-3.1L7.5 6.5l3.1-1.4L12 2Zm-7 9 1.05 2.45L8.5 14.5l-2.45 1.05L5 18l-1.05-2.45L1.5 14.5l2.45-1.05L5 11Zm10.3 1.3 6.4 6.4-2 2-6.4-6.4 2-2Z',
  clock: 'M12 2a10 10 0 1 0 .001 20.001A10 10 0 0 0 12 2Zm1 11h-5V6h2v5h3v2Z',
  bolt: 'M13 2 4 14h7l-1 8 9-12h-7l1-8Z',
};

function Icon({ name, size = 20 }) {
  return <svg className="gd-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d={ICON_PATHS[name] || ICON_PATHS.apps} /></svg>;
}
const dateKey = dashboardLocalDayKey;
function eventTimeLabel(value, t, locale) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime()) || (date.getHours() === 0 && date.getMinutes() === 0)) return t.allDay;
  return new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit' }).format(date);
}
function weatherText(code, language) {
  const vi = language === 'vi';
  if (code === 0) return vi ? 'Trời quang' : 'Clear sky';
  if ([1, 2].includes(code)) return vi ? 'Ít mây' : 'Partly cloudy';
  if (code === 3) return vi ? 'Nhiều mây' : 'Cloudy';
  if ([45, 48].includes(code)) return vi ? 'Có sương' : 'Foggy';
  if ([51, 53, 55, 56, 57].includes(code)) return vi ? 'Mưa phùn' : 'Drizzle';
  if ([61, 63, 65, 66, 67, 80, 81, 82].includes(code)) return vi ? 'Có mưa' : 'Rain';
  if ([71, 73, 75, 77, 85, 86].includes(code)) return vi ? 'Có tuyết' : 'Snow';
  if ([95, 96, 99].includes(code)) return vi ? 'Có giông' : 'Thunderstorm';
  return vi ? 'Thời tiết hiện tại' : 'Current weather';
}
function openTtcm(view = 'feed') { window.dispatchEvent(new CustomEvent('bes-ttcm-open', { detail: { view } })); }
function Empty({ children }) { return <div className="gd-empty"><span><Icon name="calendar" size={24} /></span><p>{children}</p></div>; }
function getEventVisual(item, language, index = 0) {
  const vi = language === 'vi';
  const haystack = `${item?.title || ''} ${item?.description || ''} ${item?.owner || ''} ${item?.sourceLabel || ''}`.toLowerCase();
  if (/kiểm tra|thi |exam|test|assessment/.test(haystack)) return { tone: 'green', icon: 'task', label: vi ? 'KIỂM TRA' : 'ASSESSMENT' };
  if (/nghị quyết|học tập|tập huấn|bồi dưỡng|training|study|learning/.test(haystack)) return { tone: 'blue', icon: 'school', label: vi ? 'HỌC TẬP' : 'LEARNING' };
  if (/an toàn|triển khai|kế hoạch|công văn|phối hợp|safety|implement|plan/.test(haystack)) return { tone: 'orange', icon: 'warning', label: vi ? 'TRIỂN KHAI' : 'ACTION' };
  if (/shcm|chuyên môn|tổ |professional|department/.test(haystack)) return { tone: 'purple', icon: 'people', label: vi ? 'CHUYÊN MÔN' : 'PROFESSIONAL' };
  const fallback = [
    { tone: 'green', icon: 'task', label: vi ? 'CÔNG VIỆC' : 'TASK' },
    { tone: 'blue', icon: 'school', label: vi ? 'HỌC TẬP' : 'LEARNING' },
    { tone: 'orange', icon: 'warning', label: vi ? 'TRIỂN KHAI' : 'ACTION' },
    { tone: 'purple', icon: 'people', label: vi ? 'CHUYÊN MÔN' : 'PROFESSIONAL' },
    { tone: 'pink', icon: 'calendar', label: vi ? 'SỰ KIỆN' : 'EVENT' },
  ];
  return fallback[index % fallback.length];
}

function CalendarEvent({ item, language, locale, t, index = 0 }) {
  const state = getDashboardDueState(item.date, item.done);
  const visual = getEventVisual(item, language, index);
  return <button
    type="button"
    className={`gd-event gd-timeline-event tone-${visual.tone} is-${state}`}
    onClick={() => openDashboardTarget(item)}
  >
    <span className="gd-event-time">
      <strong>{eventTimeLabel(item.date, t, locale)}</strong>
      <small>{dashboardDueLabel(item.date, item.done, language)}</small>
    </span>
    <span className="gd-timeline-rail" aria-hidden="true"><i /></span>
    <span className="gd-event-orb" aria-hidden="true"><Icon name={visual.icon} size={22} /></span>
    <span className="gd-event-copy">
      <strong>{item.title}</strong>
      {item.description ? <p><Icon name="task" size={13} />{item.description}</p> : null}
      <small><Icon name="people" size={13} />{t.source}: {item.owner || item.sourceLabel}</small>
    </span>
    <span className="gd-event-kind"><Icon name={visual.icon} size={16} />{visual.label}</span>
    <span className="gd-event-chevron"><Icon name="arrow" size={18} /></span>
  </button>;
}

function DashboardHeroIllustration() {
  return <svg className="editorial-hero-art" viewBox="0 0 700 430" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id="edCalendarBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#2563eb" /><stop offset="1" stopColor="#0f4fae" /></linearGradient>
      <linearGradient id="edBookBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#3277df" /><stop offset="1" stopColor="#0b4ca7" /></linearGradient>
      <linearGradient id="edPaper" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#f7f9fc" /></linearGradient>
      <filter id="edShadow" x="-30%" y="-30%" width="160%" height="180%"><feDropShadow dx="0" dy="14" stdDeviation="14" floodColor="#102b4d" floodOpacity=".13" /></filter>
    </defs>
    <ellipse cx="405" cy="391" rx="244" ry="24" fill="#c9d4e3" opacity=".34" />
    <circle cx="405" cy="216" r="188" fill="#edf4ff" />
    <g fill="#85afe9" opacity=".72">{[0,1,2,3,4,5].map((row) => [0,1,2,3,4,5].map((col) => <circle key={`ed-dot-${row}-${col}`} cx={588 + col * 15} cy={80 + row * 15} r="2.25" />))}</g>
    <g filter="url(#edShadow)" transform="translate(278 46)">
      <path d="M30 51 287 65l-7 261-258-12Z" fill="#d8e0ea" opacity=".42" />
      <path d="M18 40 275 54l-7 261-258-12Z" fill="url(#edPaper)" stroke="#cad5e3" strokeWidth="2.4" />
      <path d="M18 40 275 54l-2 60-258-12Z" fill="url(#edCalendarBlue)" />
      {[48,99,150,201,252].map((x) => <g key={x}><line x1={x} y1="13" x2={x - 2} y2={69} stroke="#163d6d" strokeWidth="7" strokeLinecap="round" /><ellipse cx={x - 1} cy="43" rx="7.5" ry="4.5" fill="#eaf2fb" opacity=".9" /></g>)}
      <g stroke="#e2e7ee" strokeWidth="1.4">{[137,174,211,248,285].map((y) => <line key={`ed-h-${y}`} x1="34" y1={y} x2="250" y2={y + 11} />)}{[67,104,141,178,215].map((x) => <line key={`ed-v-${x}`} x1={x} y1="119" x2={x - 5} y2="293" />)}</g>
      <path d="M117 170l12 12 25-28" fill="none" stroke="#2563eb" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M175 224l12 12 25-28" fill="none" stroke="#2563eb" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" />
    </g>
    <g filter="url(#edShadow)" transform="translate(165 270) rotate(-8 90 54)">
      <rect width="180" height="108" rx="11" fill="url(#edBookBlue)" />
      <path d="M12 92h156" stroke="#77a9ed" strokeWidth="2" opacity=".75" />
      <text x="90" y="48" textAnchor="middle" fill="#fff" fontSize="26" fontWeight="800" fontFamily="Arial, sans-serif">GIÁO ÁN</text>
      <text x="90" y="73" textAnchor="middle" fill="#dceaff" fontSize="13" fontWeight="600" fontFamily="Arial, sans-serif">Tuần 1</text>
    </g>
    <g transform="translate(108 265)">
      <ellipse cx="48" cy="117" rx="45" ry="9" fill="#c9d4e3" opacity=".45" />
      <path d="M17 54h64l-7 64H24Z" fill="#f7f4ed" stroke="#d5d9df" strokeWidth="2" />
      <path d="M31 8v57" stroke="#172f4f" strokeLinecap="round" strokeWidth="7" /><path d="M45 2v63" stroke="#2563eb" strokeLinecap="round" strokeWidth="7" /><path d="M60 11v54" stroke="#eaaa34" strokeLinecap="round" strokeWidth="7" />
    </g>
    <g filter="url(#edShadow)" transform="translate(421 294)">
      <rect x="0" y="15" width="94" height="82" rx="18" fill="#fff" stroke="#d2dbe7" strokeWidth="2" />
      <path d="M93 37h20a18 18 0 0 1 0 36H93" fill="none" stroke="#d2dbe7" strokeWidth="3" />
      <text x="47" y="67" textAnchor="middle" fill="#2563eb" fontSize="24" fontWeight="900" fontFamily="Arial, sans-serif">EH</text>
    </g>
    <g transform="translate(553 273)">
      <rect x="0" y="88" width="102" height="17" rx="8.5" fill="#a8c8ef" />
      <rect x="7" y="71" width="95" height="18" rx="9" fill="#5d97df" />
      <rect x="16" y="54" width="88" height="18" rx="9" fill="#326fc4" />
      <rect x="48" y="7" width="43" height="52" rx="10" fill="#274d79" />
      <path d="M58 18c-14-31-28 1-15 24 9-19 18-16 15-24Zm17 2c10-32 31-10 20 19-11-17-20-10-20-19Zm-5 10c-1-31-25-22-24 6 10-13 18-9 24-6Z" fill="#4ba86b" />
    </g>
    <path d="M160 80l7 16 16 7-16 7-7 16-7-16-16-7 16-7 7-16Z" fill="#fff" opacity=".98" />

    <g filter="url(#edShadow)" transform="translate(300 347)">
      <rect x="0" y="30" width="226" height="24" rx="10" fill="#1e7495" />
      <rect x="18" y="14" width="216" height="24" rx="10" fill="#55a48f" />
      <rect x="38" y="0" width="204" height="24" rx="10" fill="#f1c96d" />
      <path d="M28 35h164" stroke="#dff8f4" strokeWidth="2" opacity=".75" />
      <path d="M57 19h132" stroke="#edf8eb" strokeWidth="2" opacity=".75" />
    </g>

    <g filter="url(#edShadow)" transform="translate(500 281)">
      <rect x="0" y="15" width="112" height="98" rx="20" fill="#ffffff" stroke="#cad9e9" strokeWidth="2" />
      <path d="M111 40h24a21 21 0 0 1 0 42h-24" fill="none" stroke="#cad9e9" strokeWidth="4" />
      <text x="56" y="48" textAnchor="middle" fill="#244f86" fontSize="11" fontWeight="800">TEACH</text>
      <text x="56" y="65" textAnchor="middle" fill="#244f86" fontSize="11" fontWeight="800">INSPIRE</text>
      <text x="56" y="82" textAnchor="middle" fill="#244f86" fontSize="11" fontWeight="800">GROW</text>
      <path d="M50 93c5 7 11 7 16 0" fill="none" stroke="#f08b9d" strokeWidth="2.5" strokeLinecap="round" />
    </g>

    <g transform="translate(598 118) rotate(4)">
      <rect width="105" height="95" rx="7" fill="#fff4b7" stroke="#efd67b" strokeWidth="1.5" />
      <circle cx="17" cy="16" r="4" fill="#ef7f60" />
      <text x="53" y="35" textAnchor="middle" fill="#816b34" fontSize="12" fontWeight="800">Mỗi ngày</text>
      <text x="53" y="53" textAnchor="middle" fill="#816b34" fontSize="12" fontWeight="800">tốt hơn</text>
      <text x="53" y="71" textAnchor="middle" fill="#816b34" fontSize="12" fontWeight="800">một chút ♡</text>
    </g>

    <g transform="translate(84 182)">
      <ellipse cx="30" cy="114" rx="35" ry="8" fill="#bad2c2" opacity=".45" />
      <rect x="12" y="61" width="38" height="56" rx="10" fill="#f4efe4" stroke="#d8dddf" />
      <path d="M31 62c-9-23-31-20-31-6 16-2 23 3 31 6Zm8-2c7-31 31-33 37-17-17 5-24 10-37 17Zm-3 1c-3-34 14-43 23-32-6 11-14 20-23 32Z" fill="#5ab77b" />
      <path d="M26 61c-17-21-29-4-21 10 7-9 12-10 21-10Z" fill="#78c58f" />
    </g>
  </svg>;
}

function DashboardHeroDoodles({ language }) {
  const note = language === 'vi'
    ? <>Giáo dục<br />kiến tạo<br />tương lai ♡</>
    : <>Teach today.<br />Shape tomorrow.<br />Grow together ♡</>;
  return <div className="editorial-hero-doodles" aria-hidden="true">
    <svg className="editorial-plane-doodle" viewBox="0 0 150 110" focusable="false">
      <path d="M12 44 134 10 92 96 62 58 12 44Z" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinejoin="round" />
      <path d="M62 58 111 29M62 58l5 31 25-17" fill="none" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M10 81c20 8 36 6 49-5" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeDasharray="5 8" />
    </svg>
    <svg className="editorial-sun-doodle" viewBox="0 0 120 120" focusable="false">
      <circle cx="60" cy="60" r="21" fill="none" stroke="currentColor" strokeWidth="5" />
      {[0,45,90,135,180,225,270,315].map((angle) => <line key={angle} x1="60" y1="10" x2="60" y2="28" stroke="currentColor" strokeWidth="5" strokeLinecap="round" transform={`rotate(${angle} 60 60)`} />)}
    </svg>
    <svg className="editorial-swoosh-doodle" viewBox="0 0 150 70" focusable="false">
      <path d="M8 41c25-33 41 18 70-11 14-14 25-17 61-8-14 7-25 16-31 36" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
    <span className="editorial-hero-note">{note}</span>
  </div>;
}

function DashboardHeroCloudscape() {
  return <svg className="editorial-hero-cloudscape" viewBox="0 0 1200 190" preserveAspectRatio="none" aria-hidden="true" focusable="false">
    <path d="M0 162C42 128 79 135 109 151c30-37 84-48 126-17 28-39 82-48 119-15 31-31 87-31 120 5 31-25 83-21 108 15 33-39 94-43 130-5 25-26 75-25 102 8 38-35 101-33 132 10 41-31 94-21 115 10 28-13 78-6 139 28H0Z" fill="#dff4ff" opacity=".84"/>
    <path d="M0 177c63-45 116-29 142-3 40-38 101-31 125 5 52-48 123-38 149 1 49-45 120-37 147 2 48-42 116-33 143 4 54-47 126-36 151 4 44-34 103-29 136 4 37-24 98-21 147-1v21H0Z" fill="#e7fbf0" opacity=".80"/>
    <path d="M190 190c25-42 57-60 90-38 16-36 43-54 73-39 24-32 59-37 83-10 23-22 63-15 80 15 19 26 19 51 17 72H190Z" fill="#ffe7f1" opacity=".73"/>
    <path d="M60 166c-18-32-7-59 17-64 3 25 1 45-17 64Zm19 1c-1-39 22-63 45-55-7 24-20 43-45 55Zm-6-6c-28-16-36-46-18-59 15 19 23 38 18 59Z" fill="#8fd59f" opacity=".62"/>
  </svg>;
}

function DashboardCalendarDoodle({ language }) {
  return <span className="gd-calendar-doodle" aria-hidden="true">
    <span className="gd-calendar-doodle-note">
      {language === 'vi' ? <>Kế hoạch tốt<br />mở ra ngày tuyệt vời! ✨</> : <>A good plan<br />opens a great day! ✨</>}
      <small>{language === 'vi' ? 'Từng bước nhỏ · Một ngày tiến bộ' : 'Small steps · Big progress'}</small>
    </span>
    <svg className="gd-calendar-doodle-art" viewBox="0 0 260 120" focusable="false">
      <defs>
        <linearGradient id="gdCalPaper" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#ffffff" /><stop offset="1" stopColor="#eaf2ff" /></linearGradient>
        <linearGradient id="gdCalBlue" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#42a5ff" /><stop offset="1" stopColor="#5b5cf6" /></linearGradient>
        <linearGradient id="gdCalPurple" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#8a67ff" /><stop offset="1" stopColor="#5f4bea" /></linearGradient>
        <filter id="gdCalShadow" x="-30%" y="-40%" width="180%" height="200%"><feDropShadow dx="0" dy="7" stdDeviation="7" floodColor="#526aab" floodOpacity=".18" /></filter>
      </defs>
      <ellipse cx="142" cy="104" rx="100" ry="11" fill="#9cb9e8" opacity=".18" />
      <g transform="translate(14 69) rotate(-6)" filter="url(#gdCalShadow)">
        <rect x="0" y="14" width="90" height="15" rx="7.5" fill="#7257e8" />
        <rect x="8" y="1" width="80" height="15" rx="7.5" fill="#ffa7bb" />
        <rect x="15" y="-11" width="76" height="15" rx="7.5" fill="#ffcb6b" />
      </g>
      <g transform="translate(92 11) rotate(7)" filter="url(#gdCalShadow)">
        <rect x="0" y="7" width="82" height="82" rx="13" fill="url(#gdCalPaper)" stroke="#c8d9f2" strokeWidth="2" />
        <rect x="0" y="7" width="82" height="22" rx="13" fill="url(#gdCalBlue)" />
        <rect x="0" y="20" width="82" height="10" fill="url(#gdCalBlue)" />
        {[17,35,53,71].map((x) => <rect key={x} x={x} y="0" width="7" height="22" rx="3.5" fill="#376ee5" />)}
        <rect x="22" y="41" width="39" height="35" rx="10" fill="#e7f2ff" />
        <path d="m31 57 8 8 16-18" fill="none" stroke="#3f78ef" strokeWidth="6" strokeLinecap="round" strokeLinejoin="round" />
      </g>
      <g transform="translate(183 24)">
        <path d="M20 70V29" stroke="#4c996b" strokeWidth="4" strokeLinecap="round" />
        <path d="M20 45C5 36 2 24 8 16c12 2 19 11 17 23M20 55c14-14 28-15 35-8-4 12-14 18-31 15M20 34c8-16 21-21 30-16-1 12-9 21-25 24" fill="#65b881" />
        <rect x="4" y="67" width="35" height="20" rx="6" fill="url(#gdCalPurple)" />
      </g>
      <g fill="#fff" opacity=".9">
        <circle cx="79" cy="23" r="2.5" /><circle cx="196" cy="12" r="2.2" /><circle cx="217" cy="16" r="1.8" />
      </g>
    </svg>
  </span>;
}

export default function WorkDashboard({ currentUser, language = 'vi', hueEditorial = false, thptPracticeAllowed = false, plannerOnly = false }) {
  const t = COPY[language] || COPY.vi;
  const [snapshot, setSnapshot] = useState(() => createEmptyDashboardSnapshot(currentUser));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [now, setNow] = useState(() => new Date());
  const canEditHero = isDepartmentLeaderRole(currentUser?.role);
  const [heroPublished, setHeroPublished] = useState(() => normalizeDashboardHero(DEFAULT_DASHBOARD_HERO));
  const [heroDraft, setHeroDraft] = useState(null);
  const [heroPreview, setHeroPreview] = useState(null);
  const [heroEditorOpen, setHeroEditorOpen] = useState(false);
  const heroExclusionRef = useRef(null);

  // Seasonal layers are viewport-fixed; merely raising the Hero z-index still
  // leaves floating icons crossing the border. Exclude the Hero rectangle plus
  // a small safety margin while Dashboard is mounted (and while scrolling).
  useEffect(() => {
    if (typeof document === 'undefined' || typeof window === 'undefined') return undefined;
    const root = document.documentElement;
    const target = heroExclusionRef.current;
    if (!target) return undefined;
    const properties = [
      '--db-hero-exclusion-left', '--db-hero-exclusion-right',
      '--db-hero-exclusion-top', '--db-hero-exclusion-bottom',
    ];
    let frame = 0;
    const update = () => {
      frame = 0;
      const rect = target.getBoundingClientRect();
      const width = root.clientWidth || window.innerWidth;
      const height = window.innerHeight;
      const margin = 38;
      // Outside the viewport, restore normal atmosphere everywhere.
      if (rect.bottom < -margin || rect.top > height + margin) {
        delete root.dataset.dashboardHeroExclusion;
        return;
      }
      const clampTo = (n, max) => Math.max(0, Math.min(max, Math.round(n)));
      root.style.setProperty(properties[0], `${clampTo(rect.left - margin, width)}px`);
      root.style.setProperty(properties[1], `${clampTo(rect.right + margin, width)}px`);
      root.style.setProperty(properties[2], `${clampTo(rect.top - margin, height)}px`);
      root.style.setProperty(properties[3], `${clampTo(rect.bottom + margin, height)}px`);
      root.dataset.dashboardHeroExclusion = 'on';
    };
    const schedule = () => {
      if (!frame) frame = window.requestAnimationFrame(update);
    };
    update();
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(schedule) : null;
    observer?.observe(target);
    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('scroll', schedule, { passive: true, capture: true });
    window.visualViewport?.addEventListener('resize', schedule, { passive: true });
    return () => {
      window.cancelAnimationFrame(frame);
      observer?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('scroll', schedule, true);
      window.visualViewport?.removeEventListener('resize', schedule);
      delete root.dataset.dashboardHeroExclusion;
      properties.forEach((key) => root.style.removeProperty(key));
    };
  }, []);


  useEffect(() => {
    let cancelled = false;
    const syncPublished = async () => {
      try {
        const result = await readDashboardHero();
        if (!cancelled) setHeroPublished(result.published);
      } catch (error) {
        // The default Dashboard Hero remains available if CMS storage is offline.
        if (import.meta.env.DEV) console.warn('Dashboard Hero CMS is unavailable', error);
      }
    };
    syncPublished();
    window.addEventListener('focus', syncPublished);
    const updated = (event) => {
      if (event?.detail?.published && !cancelled) setHeroPublished(normalizeDashboardHero(event.detail.published));
    };
    window.addEventListener(DASHBOARD_HERO_UPDATED_EVENT, updated);
    return () => {
      cancelled = true;
      window.removeEventListener('focus', syncPublished);
      window.removeEventListener(DASHBOARD_HERO_UPDATED_EVENT, updated);
    };
  }, [currentUser?.id]);

  const openHeroEditor = async () => {
    if (!canEditHero) return;
    // Keep the current published version until the drawer is actually opened.
    try {
      const result = await readDashboardHero({ includeDraft: true });
      setHeroPublished(result.published);
      setHeroDraft(result.draft);
    } catch (error) {
      setHeroDraft(heroPublished);
    }
    setHeroEditorOpen(true);
  };
  const dashboardRequestRef = useRef(0);
  const lastRefreshRef = useRef(0);

  const refresh = useCallback(async ({ quiet = false } = {}) => {
    const requestId = ++dashboardRequestRef.current;
    if (!quiet) setLoading(true);
    try {
      const next = await loadDashboardSnapshot(currentUser);
      if (requestId !== dashboardRequestRef.current) return;
      setSnapshot(next);
      lastRefreshRef.current = Date.now();
      setError(next.sourceErrors?.length ? next.sourceErrors.map((item) => `${item.source}: ${item.message}`).join(' · ') : '');
    } catch (reason) {
      if (requestId === dashboardRequestRef.current) setError(reason?.message || String(reason));
    } finally {
      if (requestId === dashboardRequestRef.current) setLoading(false);
    }
  }, [currentUser?.id, currentUser?.email, currentUser?.role]);

  useEffect(() => { refresh(); return () => { dashboardRequestRef.current += 1; }; }, [refresh]);
  useEffect(() => {
    const timer = window.setInterval(() => setNow(new Date()), 60 * 1000);
    return () => window.clearInterval(timer);
  }, []);
  useEffect(() => {
    let refreshTimer = 0;
    const queueUpdate = () => { window.clearTimeout(refreshTimer); refreshTimer = window.setTimeout(() => refresh({ quiet: true }), 450); };
    const refreshIfStale = () => {
      if (document.visibilityState !== 'visible') return;
      if (lastRefreshRef.current && Date.now() - lastRefreshRef.current < 10 * 60 * 1000) return;
      queueUpdate();
    };
    DASHBOARD_SOURCE_EVENTS.forEach((eventName) => window.addEventListener(eventName, queueUpdate));
    window.addEventListener('storage', queueUpdate);
    window.addEventListener('focus', refreshIfStale);
    document.addEventListener('visibilitychange', refreshIfStale);
    return () => {
      DASHBOARD_SOURCE_EVENTS.forEach((eventName) => window.removeEventListener(eventName, queueUpdate));
      window.removeEventListener('storage', queueUpdate);
      window.removeEventListener('focus', refreshIfStale);
      document.removeEventListener('visibilitychange', refreshIfStale);
      window.clearTimeout(refreshTimer);
    };
  }, [refresh]);

  const timeline = useMemo(() => (snapshot.timeline || []).filter((item) => !isDashboardTeachingPeriod(item)).sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime()), [snapshot.timeline]);
  const name = currentUser?.name || currentUser?.full_name || currentUser?.email?.split('@')[0] || t.teacher;
  const heroDisplayName = String(name).replace(/\s+/g, ' ').trim();
  const locale = language === 'vi' ? 'vi-VN' : 'en-US';
  const todayKey = dateKey(now);
  const todayDate = useMemo(() => {
    const value = new Date(now);
    value.setHours(0, 0, 0, 0);
    return value;
  }, [todayKey]);
  const todayEvents = useMemo(() => timeline.filter((item) => dateKey(item.date) === todayKey), [timeline, todayKey]);
  const todayWeekday = new Intl.DateTimeFormat(locale, { weekday: 'long' }).format(todayDate);
  const todayDateLabel = new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'long', year: 'numeric' }).format(todayDate);
  const initialLoading = loading && !snapshot.generatedAt;
  const nextEvent = timeline.find((item) => new Date(item.date).getTime() >= now.getTime()) || null;
  const focusItem = todayEvents.find(item => !item.done && ['urgent','high'].includes(String(item.priority))) || todayEvents.find(item => !item.done && new Date(item.date).getTime() >= now.getTime()) || todayEvents.find(item => !item.done) || null;
  const todayCount = kind => todayEvents.filter(item => plannerCategory(item) === kind).reduce((total, item) => total + Math.max(1, Number(item.countWeight) || 1), 0);
  const focusTitle = initialLoading ? (language === 'vi' ? 'Đang tải lịch…' : 'Loading schedule…') : focusItem?.title || (error ? (language === 'vi' ? 'Xem lịch để kiểm tra' : 'Check your schedule') : (language === 'vi' ? 'Không có công việc cần xử lý' : 'No pending tasks'));
  const scheduleTitle = initialLoading ? (language === 'vi' ? 'Đang tải…' : 'Loading…') : language === 'vi' ? todayCount('work') + ' công việc · ' + todayCount('meeting') + ' cuộc họp' : todayCount('work') + ' tasks · ' + todayCount('meeting') + ' meetings';
  const initials = String(name).trim().split(/\s+/).slice(-2).map(part => part[0]?.toUpperCase()).join('');
  const hero = normalizeDashboardHero(heroPreview || heroPublished);
  const hasDashboardHeroMedia = hero.backgroundType !== 'none' && Boolean(hero.backgroundUrl);
  const dashboardHeroStyle = {
    '--db-heading-color': hero.headingColor,
    '--av-name-length': Math.max(12, Array.from(heroDisplayName).length),
    '--db-media-opacity': hero.opacity / 100,
    '--db-shade-opacity': hero.shade / 100,
    '--db-media-position': `${hero.positionX}% ${hero.positionY}%`,
    '--db-media-fit': hero.backgroundFit,
  };

  const scrollToCalendar = useCallback(() => {
    document.querySelector('#dashboard-calendar')?.scrollIntoView({ behavior: 'auto', block: 'start' });
  }, []);

  useEffect(() => {
    const focusTodaySection = () => {
      window.requestAnimationFrame(() => scrollToCalendar());
    };
    const onDashboardFocus = (event) => {
      if (String(event?.detail?.section || '') !== 'today') return;
      focusTodaySection();
    };

    let pending = '';
    try {
      pending = window.sessionStorage.getItem('bes-dashboard-focus-on-load') || '';
      if (pending) window.sessionStorage.removeItem('bes-dashboard-focus-on-load');
    } catch { /* optional */ }
    if (pending === 'today') window.setTimeout(focusTodaySection, 80);

    window.addEventListener('bes-dashboard-focus', onDashboardFocus);
    return () => window.removeEventListener('bes-dashboard-focus', onDashboardFocus);
  }, [scrollToCalendar]);

  const focusNearestEvent = () => {
    if (nextEvent?.date && dateKey(nextEvent.date) !== todayKey) {
      openTtcm('schedule');
      return;
    }
    scrollToCalendar();
  };
  const focusToday = () => scrollToCalendar();

  if (plannerOnly) return <section className="gd-page" aria-label={t.pageTitle} aria-busy={loading}>
      {error ? <div className="gd-alert"><Icon name="warning" size={22}/><div><strong>{t.partial}</strong><small>{error}</small></div><button type="button" className="gd-text-button" onClick={() => refresh()}>{t.retry}</button></div> : null}
      <DashboardWorkPlanner timeline={timeline} now={now} language={language} loading={initialLoading} coverage={snapshot.calendarCoverage} onOpenFull={() => openTtcm('schedule')} onOpenItem={openDashboardTarget}/>
    </section>;

  return <section className={`gd-page${hueEditorial ? ' gd-hue-editorial' : ''}${initialLoading ? ' is-loading' : ''}`} aria-label={t.pageTitle} aria-busy={loading}>
    <React.Suspense fallback={null}><EventPopupHost currentUser={currentUser}/></React.Suspense>
    {canEditHero ? <React.Suspense fallback={null}><DashboardHeroEditor
      open={heroEditorOpen}
      currentUser={currentUser}
      initialConfig={heroDraft || heroPublished}
      language={language}
      onClose={() => { setHeroEditorOpen(false); setHeroPreview(null); }}
      onPreview={setHeroPreview}
      onPublished={(published) => { setHeroPublished(published); setHeroDraft(published); setHeroPreview(published); }}
    /></React.Suspense> : null}
    <div className="gd-shell">
      <section className="gd-top-grid db-hero-minimal-frame">
        <header className={`editorial-hero is-minimal av-hue-panorama ${hasDashboardHeroMedia ? 'has-dashboard-custom-hero' : hero.showArtwork ? 'has-panorama-default-art' : ''}`} style={dashboardHeroStyle} ref={heroExclusionRef}>
          {hasDashboardHeroMedia ? <div className="db-hero-media" aria-hidden="true">
            {hero.backgroundType === 'video'
              ? <video src={hero.backgroundUrl} autoPlay muted loop playsInline preload="metadata"/>
              : <img src={hero.backgroundUrl} alt="" loading="eager" decoding="async" />}
            <div className="db-hero-media-shade" />
          </div> : hero.showArtwork ? <div className="av-panorama-art" aria-hidden="true"><img src="/assets/hue-editorial/fine-ink/settings-ngo-mon.webp" srcSet="/assets/hue-editorial/fine-ink/settings-ngo-mon.webp 1x, /assets/hue-editorial/fine-ink/settings-ngo-mon@2x.webp 2x" alt="" loading="eager" decoding="async" /></div> : null}
          <div className="av-dashboard-hero-content">
          <div className="editorial-hero-copy">
            <div className="editorial-hero-heading">
              <span className="editorial-hero-hello">{t.hello},<svg className="av-greeting-flourish" viewBox="0 0 140 24" aria-hidden="true" focusable="false"><path d="M2 18C28 -3 54 1 83 14S122 28 138 8" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round"/></svg></span>
              <h1 aria-label={heroDisplayName}>{heroDisplayName}</h1>
            </div>
            <p className="db-hue-lede">{language === 'vi' ? (hero.descriptionVi === DEFAULT_DASHBOARD_HERO.descriptionVi ? 'Chúc bạn một ngày làm việc hiệu quả, cùng đồng hành và tạo nên những chuyển biến tích cực trong học tập của học sinh.' : hero.descriptionVi) : (hero.descriptionEn === DEFAULT_DASHBOARD_HERO.descriptionEn ? 'Wishing you a productive day as we work together to make a positive difference in students’ learning.' : hero.descriptionEn)}</p>
          </div>
          <div className="av-panorama-focus">
            <AccountAvatar user={currentUser} fallback={initials} className="av-panorama-avatar"/>
            <button type="button" className="av-panorama-pill" onClick={() => focusItem ? openDashboardTarget(focusItem) : focusToday()} title={focusTitle}>
              <Target size={23} aria-hidden="true"/><span><small>{language === 'vi' ? 'TRỌNG TÂM HÔM NAY' : 'TODAY’S FOCUS'}</small><strong>{focusTitle}</strong></span><ChevronRight className="av-pill-arrow" size={19} aria-hidden="true"/>
            </button>
            <button type="button" className="av-panorama-pill" onClick={focusToday}>
              <CalendarDays size={23} aria-hidden="true"/><span><small>{language === 'vi' ? 'LỊCH LÀM VIỆC' : 'WORK SCHEDULE'}</small><strong>{scheduleTitle}</strong></span><ChevronRight className="av-pill-arrow" size={19} aria-hidden="true"/>
            </button>
          </div>
          </div>
          <svg className="av-panorama-bridge" viewBox="0 0 1440 42" preserveAspectRatio="none" aria-hidden="true" focusable="false">
            <path className="av-bridge-paper" d="M0 10C200 40 385 2 570 24S790 48 970 30 1255 45 1440 8V42H0Z"/>
            <path className="av-bridge-rule" d="M0 10C200 40 385 2 570 24S790 48 970 30 1255 45 1440 8"/>
            <g className="av-bridge-motif" fill="none" stroke="currentColor" strokeWidth=".9">
              <path d="M600 42q25-30 50 0m-42 0q17-20 34 0m-26 0q9-10 18 0M654 42q25-30 50 0m-42 0q17-20 34 0m-26 0q9-10 18 0M708 42q25-30 50 0m-42 0q17-20 34 0m-26 0q9-10 18 0M762 42q25-30 50 0m-42 0q17-20 34 0m-26 0q9-10 18 0"/>
              <path d="M707 34q-8-12-19-14 1 12 19 14m0 0q8-12 19-14-1 12-19 14m0 0q-12-17 0-24 12 7 0 24"/>
            </g>
          </svg>
        {canEditHero ? <button
          type="button"
          className="db-hero-edit-button db-hero-edit-button--inside"
          onClick={openHeroEditor}
          aria-label={language === 'vi' ? 'Chỉnh sửa Hero Dashboard' : 'Edit Dashboard Hero'}
          title={language === 'vi' ? 'Chỉnh sửa Hero' : 'Edit Hero'}
        ><Pencil size={17} strokeWidth={1.9} aria-hidden="true" /></button> : null}
        </header>
      </section>

      {error ? <div className="gd-alert"><Icon name="warning" size={22} /><div><strong>{t.partial}</strong><small>{error}</small></div><button type="button" className="gd-text-button" onClick={() => refresh()}>{t.retry}</button></div> : null}
      <DashboardWorkPlanner
        timeline={timeline}
        now={now}
        language={language}
        loading={initialLoading}
        coverage={snapshot.calendarCoverage}
        onOpenFull={() => openTtcm('schedule')}
        onOpenItem={openDashboardTarget}
        practiceHub={thptPracticeAllowed ? <React.Suspense fallback={<aside className="av-thpt-compact av-thpt-loading" aria-busy="true">{language === 'vi' ? 'Đang tải Luyện thi THPT…' : 'Loading THPT practice…'}</aside>}><DashboardTHPTPracticeHub key={currentUser?.id || currentUser?.email} currentUser={currentUser} language={language} dashboardCompact /></React.Suspense> : null}
      />
      {currentUser?.approved === true && <>
        <React.Suspense fallback={<section aria-busy="true">{language === 'vi' ? 'Đang tải thời khóa biểu…' : 'Loading timetable…'}</section>}><DashboardTimetable key={currentUser.id} currentUser={currentUser} language={language} embedded /></React.Suspense>
      </>}
      <DashboardKoiGarden key={currentUser?.id || 'guest'} currentUser={currentUser} language={language} />
      <DashboardNewsHub language={language} />
    </div>
  </section>;
}
