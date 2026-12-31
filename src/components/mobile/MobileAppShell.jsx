import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { Bell, X } from 'lucide-react';
import { hasAnyAttendanceAccess, hasRouteAccess, hasToolAccess } from '../../utils/permissions.js';
import { isAdminRole, isDepartmentLeaderRole, normalizeSystemRole, SYSTEM_ROLES } from '../../utils/roles.js';
import { withAttendanceReadOnlyAccess } from '../../utils/attendanceReadonlyAccess.js';
import { isAppHiddenForUser } from '../../utils/appVisibility.js';
import { visibilityIdForRoute } from '../../data/appVisibilityRegistry.js';
import { canUseBrianOS } from '../../features/brian-os/access.mjs';
import { buildMobileNavigationModel, runMobileNavigationItem } from './mobileNavigation.js';
import MobileTopBar from './MobileTopBar.jsx';
import { useHalloweenNavbarTheme } from '../../utils/halloweenNavbarTheme.js';
import { useHalloweenHomeTheme } from '../../utils/halloweenHomeTheme.js';
import { useDashboardScrapbookTheme } from '../../utils/dashboardScrapbookTheme.js';
import { useAppsScrapbookTheme } from '../../utils/appsScrapbookTheme.js';
import { useAttendanceScrapbookTheme } from '../../utils/attendanceScrapbookTheme.js';
import MobileBottomNavigation from './MobileBottomNavigation.jsx';
import MobileMoreSheet from './MobileMoreSheet.jsx';
import MobileAccountMenu from './MobileAccountMenu.jsx';
import '../../styles/mobile/mobile-tokens.css';
import '../../styles/mobile/mobile-shell.css';
import '../../styles/mobile/mobile-compact-topbar.css';

const ROUTE_TITLES = {
  home: ['Trang chủ', 'Home'], apps: ['Ứng dụng', 'Apps'], news: ['Đọc báo', 'Newsroom'], games: ['Trò chơi', 'Games'], tools: ['Công cụ', 'Tools'],
  homeroom: ['Giáo viên chủ nhiệm', 'Homeroom'], resources: ['Tài nguyên', 'Resources'], library: ['Thư viện', 'Library'],
  'resource-library': ['Kho học liệu', 'Resource Library'], 'knowledge-hub': ['Kho học liệu thông minh', 'Smart Knowledge'],
  dashboard: ['Bảng điều hành', 'Dashboard'], 'work-hub': ['Trung tâm công việc', 'Work Hub'], 'assessment-core': ['Ngân hàng câu hỏi', 'Assessment Core'],
  'platform-readiness': ['Sẵn sàng nền tảng', 'Platform Readiness'], 'automation-center': ['Tự động hóa', 'Automation Center'],
  'cloud-operations': ['Vận hành nền', 'Cloud Operations'], 'collaboration-hub': ['Cộng tác', 'Collaboration Hub'],
  'data-governance': ['Quản trị dữ liệu', 'Data Governance'], 'production-hardening': ['Sẵn sàng Production', 'Production Hardening'],
  practice: ['Bài tập', 'Practice'], qa: ['Trạng thái hệ thống', 'System Health'], trash: ['Thùng rác', 'Trash'],
  contact: ['Liên hệ', 'Contact'], settings: ['Cài đặt', 'Settings'], admin: ['Quản trị', 'Admin'], login: ['Đăng nhập', 'Sign in'], register: ['Đăng ký', 'Register'],
};

const ORIGINAL_BRIDGE_CLASSES = [
  ['dashboard', 'brian-nav__dashboard-tab'],
  ['timetable', 'brian-nav__timetable-tab'],
  ['homeroom', 'brian-nav__homeroom-tab'],
  ['gradebook', 'brian-nav__gradebook-tab'],
  ['lesson-check', 'brian-nav__lesson-check-tab'],
  ['reports', 'brian-nav__reports-tab'],
  ['ttcm', 'brian-nav__ttcm-tab'],
  ['attendance', 'brian-nav__attendance-tab'],
];

function originalBridgeKey(button, index = 0) {
  const explicit = String(button?.dataset?.navKey || '').trim();
  if (explicit) return explicit;
  const match = ORIGINAL_BRIDGE_CLASSES.find(([, className]) => button?.classList?.contains(className));
  return match?.[0] || `bridge-${index}`;
}

// Report navigation is portalled into a nested desktop utility slot. Mobile
// must discover that button without including unrelated nested controls.
function originalBridgeButtons(host) {
  if (!host) return [];
  return Array.from(host.children).flatMap((node) => {
    if (node.tagName === 'BUTTON') return [node];
    if (node.classList?.contains('brian-nav__utility-reports')
      || node.classList?.contains('brian-nav__utility-ttcm')) {
      return Array.from(node.children).filter((child) => child.tagName === 'BUTTON');
    }
    return [];
  });
}

function originalBridgeLabel(button) {
  if (!button) return '';
  const clone = button.cloneNode(true);
  clone.querySelectorAll('svg, b, [aria-hidden="true"], .brian-nav__reports-countdown, .brian-nav__reports-more').forEach((node) => node.remove());
  return String(clone.textContent || '').replace(/\s+/g, ' ').trim();
}

function readOriginalBridgeItems(host) {
  if (!host) return [];
  return originalBridgeButtons(host)
    .map((button, index) => ({
      id: `original:${originalBridgeKey(button, index)}`,
      bridgeKey: originalBridgeKey(button, index),
      action: 'original-bridge',
      label: originalBridgeLabel(button),
      active: button.classList.contains('is-active') || button.getAttribute('aria-current') === 'page' || button.getAttribute('aria-expanded') === 'true',
    }))
    .filter((item) => item.label)
    .sort((a, b) => {
      const aOrder = ORIGINAL_BRIDGE_CLASSES.findIndex(([key]) => key === a.bridgeKey);
      const bOrder = ORIGINAL_BRIDGE_CLASSES.findIndex(([key]) => key === b.bridgeKey);
      return (aOrder < 0 ? Infinity : aOrder) - (bOrder < 0 ? Infinity : bOrder);
    });
}

function notificationStorageKey(currentUser) {
  return `bes-global-notifications:${currentUser?.id || currentUser?.email || 'guest'}`;
}

function readStoredNotifications(currentUser) {
  if (typeof window === 'undefined') return [];
  try {
    const rows = JSON.parse(window.localStorage.getItem(notificationStorageKey(currentUser)) || '[]');
    return (Array.isArray(rows) ? rows : [])
      .filter((item) => !item?.dismissed && !item?.archived)
      .sort((a, b) => new Date(b?.createdAt || b?.created_at || 0).getTime() - new Date(a?.createdAt || a?.created_at || 0).getTime())
      .slice(0, 30);
  } catch {
    return [];
  }
}

function MobileNotificationSheet({ open, currentUser, language, onClose }) {
  const [items, setItems] = useState(() => readStoredNotifications(currentUser));

  useEffect(() => {
    if (!open) return undefined;
    const refresh = () => setItems(readStoredNotifications(currentUser));
    refresh();
    window.addEventListener('bes-global-notification', refresh);
    window.addEventListener('bes:notification', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('bes-global-notification', refresh);
      window.removeEventListener('bes:notification', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [open, currentUser?.id, currentUser?.email]);

  if (!open) return null;
  const vi = language !== 'en';
  const sheet = (
    <div className="bes-mobile-sheet-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose?.(); }}>
      <section className="bes-mobile-sheet bes-mobile-notifications" role="dialog" aria-modal="true" aria-label={vi ? 'Thông báo' : 'Notifications'}>
        <div className="bes-mobile-sheet__handle" aria-hidden="true" />
        <header className="bes-mobile-sheet__head">
          <div><small>@augustverse</small><h2>{vi ? 'Thông báo' : 'Notifications'}</h2></div>
          <button type="button" className="bes-mobile-icon-button" onClick={onClose} aria-label={vi ? 'Đóng thông báo' : 'Close notifications'}><X size={22} /></button>
        </header>
        <div className="bes-mobile-notifications__list">
          {items.length ? items.map((item) => (
            <article key={item.id || `${item.title}-${item.createdAt}`} className={item.read ? '' : 'is-unread'}>
              <span className="bes-mobile-notifications__icon" aria-hidden="true"><Bell size={18} /></span>
              <div><strong>{item.title || '@augustverse'}</strong><p>{item.message || item.body || ''}</p></div>
            </article>
          )) : <div className="bes-mobile-empty-state">{vi ? 'Chưa có thông báo mới.' : 'No new notifications.'}</div>}
        </div>
      </section>
    </div>
  );

  return typeof document !== 'undefined' && document.body
    ? createPortal(sheet, document.body)
    : sheet;
}

export default function MobileAppShell({
  assessmentScrapbookActive = false, route = 'home', selectedTool = null, language = 'vi', currentUser, onLogout, appVisibility,
}) {
  const seasonalNavbar = useHalloweenNavbarTheme();
  const halloweenHome = useHalloweenHomeTheme();
  const scrapbook = useDashboardScrapbookTheme();
  const appsScrapbook = useAppsScrapbookTheme();
  const attendanceScrapbook = useAttendanceScrapbookTheme();
  const seasonalHome = { ...halloweenHome, enabled: halloweenHome.enabled && !assessmentScrapbookActive && !(scrapbook.enabled && route === 'dashboard') && !(appsScrapbook.enabled && route === 'apps') && !(attendanceScrapbook.enabled && route === 'attendance') };
  const [moreOpen, setMoreOpen] = useState(false);
  const [accountOpen, setAccountOpen] = useState(false);
  const [notificationsOpen, setNotificationsOpen] = useState(false);
  const [notifications, setNotifications] = useState(() => readStoredNotifications(currentUser));
  const [originalBridgeItems, setOriginalBridgeItems] = useState([]);
  const snapshot = appVisibility?.snapshot || {};
  const isAdminNavigation = isAdminRole(currentUser?.role);

  const canAccessRoute = useCallback((targetRoute) => {
    if (!hasRouteAccess(currentUser, targetRoute)) return false;
    const id = visibilityIdForRoute(targetRoute);
    return !isAppHiddenForUser(snapshot, currentUser, id);
  }, [currentUser, snapshot]);

  // Mirrors the existing global Attendance read-only bridge: every signed-in
  // account can view Calendar/History, while write tabs retain explicit grants.
  const canAccessAttendance = Boolean(currentUser?.id && hasAnyAttendanceAccess(withAttendanceReadOnlyAccess(currentUser)));
  const systemRole = normalizeSystemRole(currentUser?.role, SYSTEM_ROLES.GUEST);
  const canAccessTtcm = Boolean(currentUser?.id && [SYSTEM_ROLES.ADMIN, SYSTEM_ROLES.DEPARTMENT_HEAD, SYSTEM_ROLES.TEACHER].includes(systemRole));
  const canShowOriginalApps = Boolean(currentUser && (isAdminNavigation || hasRouteAccess(currentUser, 'apps')));
  const canAccessReports = Boolean(currentUser && (
    isDepartmentLeaderRole(currentUser.role) || hasToolAccess(currentUser, 'brian-team')
  ));
  const navigation = useMemo(() => buildMobileNavigationModel({
    authenticated: Boolean(currentUser),
    currentRoute: route,
    language,
    canAccessRoute,
    canAccessAttendance,
    isAdminNavigation,
    canShowOriginalApps,
    brianOSAllowed: canUseBrianOS(currentUser),
  }), [currentUser, route, language, canAccessRoute, canAccessAttendance, isAdminNavigation, canShowOriginalApps]);

  const drawerItems = useMemo(
    () => [...navigation.drawerBaseItems, ...originalBridgeItems],
    [navigation.drawerBaseItems, originalBridgeItems],
  );

  const titlePair = ROUTE_TITLES[route] || [selectedTool?.titleVi || selectedTool?.title || '@augustverse', selectedTool?.title || selectedTool?.titleVi || '@augustverse'];
  const title = language === 'en' ? titlePair[1] : titlePair[0];
  const hasUnread = notifications.some((item) => !item?.read);
  const reportActive = route === 'tool' && selectedTool?.slug === 'brian-team';

  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    let frame = 0;

    const syncViewport = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const visualHeight = viewport?.height || window.innerHeight;
        const visualTop = viewport?.offsetTop || 0;
        const bottomOcclusion = Math.max(0, window.innerHeight - visualHeight - visualTop);
        root.style.setProperty('--bes-mobile-browser-bottom-inset', `${Math.round(bottomOcclusion)}px`);
        root.style.setProperty('--bes-mobile-visual-height', `${Math.round(visualHeight)}px`);
      });
    };

    syncViewport();
    viewport?.addEventListener?.('resize', syncViewport);
    viewport?.addEventListener?.('scroll', syncViewport);
    window.addEventListener('resize', syncViewport);
    window.addEventListener('orientationchange', syncViewport);

    return () => {
      window.cancelAnimationFrame(frame);
      viewport?.removeEventListener?.('resize', syncViewport);
      viewport?.removeEventListener?.('scroll', syncViewport);
      window.removeEventListener('resize', syncViewport);
      window.removeEventListener('orientationchange', syncViewport);
      root.style.removeProperty('--bes-mobile-browser-bottom-inset');
      root.style.removeProperty('--bes-mobile-visual-height');
    };
  }, []);

  useEffect(() => {
    setAccountOpen(false);
  }, [route, currentUser?.id]);

  useEffect(() => {
    const host = document.querySelector('.bes-mobile-bridge-host');
    if (!host) return undefined;
    const sync = () => setOriginalBridgeItems(readOriginalBridgeItems(host));
    sync();
    const observer = new MutationObserver(sync);
    observer.observe(host, { childList: true, subtree: true, attributes: true, attributeFilter: ['class', 'aria-current', 'aria-expanded'] });
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const refresh = () => setNotifications(readStoredNotifications(currentUser));
    refresh();
    window.addEventListener('bes-global-notification', refresh);
    window.addEventListener('bes:notification', refresh);
    window.addEventListener('storage', refresh);
    return () => {
      window.removeEventListener('bes-global-notification', refresh);
      window.removeEventListener('bes:notification', refresh);
      window.removeEventListener('storage', refresh);
    };
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    const openAttendance = () => {
      let attempts = 0;
      const clickBridge = () => {
        attempts += 1;
        const button = document.querySelector('.bes-mobile-bridge-host .brian-nav__attendance-tab, .brian-nav__attendance-tab');
        if (button) {
          if (button.getAttribute('aria-expanded') !== 'true') button.click();
          return;
        }
        if (attempts < 12) window.setTimeout(clickBridge, 50);
      };
      clickBridge();
    };
    const openNotifications = () => setNotificationsOpen(true);
    window.addEventListener('bes-attendance-open', openAttendance);
    window.addEventListener('bes-mobile-notifications-open', openNotifications);
    return () => {
      window.removeEventListener('bes-attendance-open', openAttendance);
      window.removeEventListener('bes-mobile-notifications-open', openNotifications);
    };
  }, []);

  const selectItem = (item) => {
    setMoreOpen(false);
    setAccountOpen(false);
    if (item?.id === 'notifications') {
      setNotificationsOpen(true);
      return;
    }
    if (item?.action === 'original-bridge') {
      const host = document.querySelector('.bes-mobile-bridge-host');
      const source = originalBridgeButtons(host).find((button, index) => originalBridgeKey(button, index) === item.bridgeKey);
      source?.click?.();
      return;
    }
    runMobileNavigationItem(item);
  };

  const openReports = () => {
    if (!canAccessReports) return;
    setMoreOpen(false);
    setAccountOpen(false);
    const host = document.querySelector('.bes-mobile-bridge-host');
    const button = originalBridgeButtons(host).find((node, index) => originalBridgeKey(node, index) === 'reports');
    if (button) {
      button.click();
    } else {
      // Use the same destination when the desktop Reports portal has not mounted yet.
      runMobileNavigationItem({ id: 'reports', route: 'tool/brian-team', action: 'route', label: language === 'en' ? 'Reports' : 'Báo cáo' });
    }
  };

  const accountItem = currentUser
    ? { id: 'account', label: language === 'en' ? 'Account' : 'Tài khoản', route: 'settings', action: 'route' }
    : { id: 'login', label: language === 'en' ? 'Sign in' : 'Đăng nhập', route: 'login', action: 'route' };

  const openAccountMenu = () => {
    if (!currentUser) {
      selectItem(accountItem);
      return;
    }
    setMoreOpen(false);
    setNotificationsOpen(false);
    setAccountOpen((open) => !open);
  };

  const openAccountRoute = () => {
    setAccountOpen(false);
    runMobileNavigationItem({ id: 'account', action: 'route', route: 'settings' });
  };

  const openSettingsRoute = () => {
    setAccountOpen(false);
    runMobileNavigationItem({ id: 'settings', action: 'route', route: 'settings' });
  };

  const openAccountNotifications = () => {
    setAccountOpen(false);
    setNotificationsOpen(true);
  };

  const openHelpRoute = () => {
    setAccountOpen(false);
    runMobileNavigationItem({ id: 'help', action: 'route', route: 'contact' });
  };

  const logoutFromAccountMenu = () => {
    setAccountOpen(false);
    onLogout?.();
  };

  return (
    <>
      <div className="bes-mobile-shell" data-bes-mobile-shell="true" data-halloween-nav={seasonalHome.enabled && (route === "home" || seasonalNavbar.enabled) ? "true" : "false"} data-route={route}>
        <MobileTopBar
          language={language}
          onHome={() => runMobileNavigationItem({ id: 'home', route: 'home', action: 'route', label: language === 'en' ? 'Home' : 'Trang chủ' })}
          canAccessReports={canAccessReports}
          canAccessTtcm={canAccessTtcm}
          canAccessAttendance={canAccessAttendance}
          reportActive={reportActive}
          attendanceActive={route === 'attendance'}
          onReports={openReports}
          onTtcm={() => {
            if (!canAccessTtcm) return;
            setMoreOpen(false);
            setAccountOpen(false);
            window.dispatchEvent(new CustomEvent('bes-ttcm-open', { detail: { view: 'feed' } }));
          }}
          onAttendance={() => {
            if (!canAccessAttendance) return;
            setMoreOpen(false);
            setAccountOpen(false);
            runMobileNavigationItem({ id: 'attendance', action: 'attendance' });
          }}
          onMenu={() => { setAccountOpen(false); setMoreOpen(true); }}
          onNotifications={() => { setAccountOpen(false); setNotificationsOpen(true); }}
          onAccount={openAccountMenu}
          accountOpen={accountOpen}
          currentUser={currentUser}
          hasUnread={hasUnread}
        />
        <MobileBottomNavigation items={navigation.bottomItems} onSelect={selectItem} />
        <div className="brian-nav__primary bes-mobile-bridge-host" hidden aria-hidden="true">
          {/* Reuse the desktop Reports portal and its existing role gate on mobile. */}
          <div className="brian-nav__utility-reports" data-nav-key="reports" />
          {/* TTCM remains in the menu and also has its approved icon shortcut. */}
          <div className="brian-nav__utility-ttcm" data-nav-key="ttcm" />
        </div>
      </div>

      <MobileMoreSheet
        open={moreOpen}
        items={drawerItems}
        onClose={() => setMoreOpen(false)}
        onSelect={selectItem}
        currentUser={currentUser}
        onLogout={onLogout}
      />
      <MobileAccountMenu
        open={accountOpen}
        currentUser={currentUser}
        onClose={() => setAccountOpen(false)}
        onProfile={openAccountRoute}
        onSettings={openSettingsRoute}
        onNotifications={openAccountNotifications}
        onHelp={openHelpRoute}
        onLogout={logoutFromAccountMenu}
      />
      <MobileNotificationSheet open={notificationsOpen} currentUser={currentUser} language={language} onClose={() => setNotificationsOpen(false)} />
    </>
  );
}
