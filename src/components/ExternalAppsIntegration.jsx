import { lazy, Suspense, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { CheckCircle2, ChevronRight, FileCode2, Globe2 } from 'lucide-react';
import { canManageAiWebsites } from '../utils/aiWebsiteSettings.js';
import { EXTERNAL_APP_SOURCE_HTML, loadExternalWebApps, standaloneAuthAppUrl, subscribeExternalWebApps } from '../utils/externalWebApps.js';
import './ExternalWebApps.css';
import './ExternalAppApprovalRestore.css';
import './ApprovedExternalAppsList.css';

const ExternalWebAppManager = lazy(() => import('./ExternalWebAppManagerV2.jsx'));
const ExternalWebAppViewer = lazy(() => import('./ExternalWebAppViewer.jsx'));

const GROUPS = {
  plan: { label: 'Soạn bài', accent: '#1a73e8' },
  create: { label: 'Tạo học liệu', accent: '#188038' },
  assess: { label: 'Kiểm tra', accent: '#e37400' },
  manage: { label: 'Quản lý', accent: '#9334e6' },
};
const TONES = ['#1a73e8', '#188038', '#e37400', '#9334e6', '#12b5cb', '#d93025'];
function routeStateFromHash(hash = '') {
  const clean = String(hash || '').replace(/^#\//, '');
  const [route = '', query = ''] = clean.split('?');
  const params = new URLSearchParams(query);
  return {
    route,
    dedicatedAppId: params.get('app') || '',
  };
}

function externalAppRoute(app = {}) {
  const id = String(app.id || '').trim();
  return id ? `#/apps?app=${encodeURIComponent(id)}` : '#/apps';
}

function tone(value = '') {
  let hash = 0;
  for (const char of String(value)) hash = (hash * 31 + char.charCodeAt(0)) >>> 0;
  return TONES[hash % TONES.length];
}

export function WebsiteAppCard({ app, onOpen, language = 'vi' }) {
  const htmlApp = app.sourceType === EXTERNAL_APP_SOURCE_HTML;
  const standaloneUrl = standaloneAuthAppUrl(app);
  const OpenControl = standaloneUrl ? 'a' : 'button';
  const group = GROUPS[app.groupId] || null;
  const accent = app.accent || group?.accent || tone(app.externalUrl || app.fileName || app.title);
  const appTitle = app.title || (language === 'vi' ? 'Ứng dụng đã duyệt' : 'Approved application');
  const description = app.descVi || app.description || (language === 'vi'
    ? 'Ứng dụng đã được TTCM duyệt và có thể chạy trực tiếp trong @augustverse.'
    : 'Approved by the department head and available directly in @augustverse.');
  const sourceLabel = htmlApp ? 'HTML' : 'Website';
  const groupLabel = group?.label || (htmlApp ? 'Ứng dụng HTML' : 'Ứng dụng website');

  return (
    <article
      className={`apps-list-row external-approved-app ${htmlApp ? 'is-html-app' : 'is-url-app'}`}
      style={{ '--app-accent': accent, '--app-soft': htmlApp ? '#fef7e0' : '#e8f0fe', '--app-ink': '#202124' }}
      data-launcher-item={`external-${app.id}`}
      data-app-title={app.title || ''}
      data-app-group={app.groupId || ''}
      data-app-source={app.sourceType || 'url'}
      data-standalone-auth={standaloneUrl ? 'true' : undefined}
    >
      <OpenControl
        type={standaloneUrl ? undefined : 'button'}
        href={standaloneUrl || undefined}
        target={standaloneUrl ? '_blank' : undefined}
        rel={standaloneUrl ? 'noopener noreferrer' : undefined}
        className="apps-list-open"
        onClick={standaloneUrl ? undefined : () => onOpen(app)}
        aria-label={standaloneUrl
          ? (language === 'vi'
            ? `Mở ${appTitle} trong tab riêng để đăng nhập`
            : `Open ${appTitle} in a separate tab to sign in`)
          : `${language === 'vi' ? 'Mở' : 'Open'}: ${appTitle}`}
      >
        <span className="apps-list-icon external-approved-list-icon" aria-hidden="true">
          {app.icon ? <span className="external-approved-icon-glyph">{app.icon}</span> : (htmlApp ? <FileCode2 /> : <Globe2 />)}
        </span>
        <span className="apps-list-copy">
          <span className="apps-list-meta">
            <b>{groupLabel}</b>
            <em className="external-approved-badge"><CheckCircle2 /> {language === 'vi' ? 'TTCM đã duyệt' : 'Approved'}</em>
            <em>{sourceLabel}</em>
          </span>
          <strong>{appTitle}</strong>
          <small>{description}</small>
        </span>
        <span className="apps-list-primary-action" aria-hidden="true">
          <b>{language === 'vi' ? 'Mở' : 'Open'}</b>
          <ChevronRight />
        </span>
      </OpenControl>
      {standaloneUrl ? (
        <button
          type="button"
          className="external-approved-embed-preview"
          onClick={() => onOpen(app)}
          title={language === 'vi'
            ? 'Xem trò chơi công khai trong @augustverse (không đăng nhập Google)'
            : 'Preview public activities in @augustverse without Google sign-in'}
        >
          {language === 'vi' ? 'Xem trong @augustverse' : 'Preview in @augustverse'}
        </button>
      ) : null}
    </article>
  );
}

export default function ExternalAppsIntegration({ currentUser, language = 'vi' }) {
  const manager = canManageAiWebsites(currentUser);
  const [routeHash, setRouteHash] = useState(() => location.hash || '#/apps');
  const [hosts, setHosts] = useState({ hero: null, grid: null });
  const [data, setData] = useState({ approved: [], mine: [], requests: [] });
  const [dialog, setDialog] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const { route, dedicatedAppId } = useMemo(() => routeStateFromHash(routeHash), [routeHash]);
  const pending = useMemo(() => data.requests.filter((request) => request.status === 'pending').length, [data.requests]);
  const isDedicatedAppRoute = route === 'apps' && Boolean(dedicatedAppId);
  const dedicatedApp = useMemo(
    () => data.approved.find((app) => String(app.id || '') === String(dedicatedAppId)) || null,
    [data.approved, dedicatedAppId],
  );
  const approvedLauncherApps = useMemo(() => data.approved, [data.approved]);

  useEffect(() => {
    const updateRoute = () => setRouteHash(location.hash || '#/apps');
    addEventListener('hashchange', updateRoute);
    return () => removeEventListener('hashchange', updateRoute);
  }, []);

  useEffect(() => {
    if (route !== 'apps' || dedicatedAppId) {
      setHosts({ hero: null, grid: null });
      return undefined;
    }

    let observer = null;
    let frame = 0;
    let stopped = false;
    let attempts = 0;

    const findHosts = () => {
      if (stopped) return true;
      const scope = document.querySelector('.metro-clean-system[data-route="apps"]') || document;
      // The current Scrapbook App Directory uses editorial-apps-hero-actions.
      // Retain the legacy anchors for older launcher layouts.
      const hero = scope.querySelector('.editorial-apps-hero-actions')
        || scope.querySelector('.apps-directory-actions')
        || scope.querySelector('.apps-directory-hero-copy')
        || scope.querySelector('.flat-apps-hero-copy')
        || document.querySelector('.editorial-apps-hero-actions, .apps-directory-actions, .apps-directory-hero-copy, .flat-apps-hero-copy');
      const grid = scope.querySelector('#apps-directory-grid')
        || scope.querySelector('.apps-directory-list-native')
        || scope.querySelector('.apps-directory-grid-native')
        || scope.querySelector('.flat-apps-collage-grid')
        || document.querySelector('#apps-directory-grid, .apps-directory-list-native, .apps-directory-grid-native, .flat-apps-collage-grid');

      setHosts((current) => (current.hero === hero && current.grid === grid ? current : { hero, grid }));
      const complete = Boolean(hero && grid);
      if (complete) observer?.disconnect();
      return complete;
    };

    const retry = () => {
      if (stopped || findHosts()) return;
      attempts += 1;
      if (attempts < 24) frame = window.requestAnimationFrame(retry);
    };

    if (!findHosts()) {
      const scopeRoot = document.querySelector('.metro-clean-system[data-route="apps"]')
        || document.getElementById('root')
        || document.body;
      observer = new MutationObserver(() => {
        if (findHosts()) observer?.disconnect();
      });
      observer.observe(scopeRoot, { childList: true, subtree: true });
      frame = window.requestAnimationFrame(retry);
    }

    return () => {
      stopped = true;
      if (frame) window.cancelAnimationFrame(frame);
      observer?.disconnect();
    };
  }, [route, dedicatedAppId]);

  useEffect(() => {
    if (!currentUser || route !== 'apps') return undefined;
    let activeSubscription = true;
    let unsubscribe = () => {};
    setLoaded(false);
    const applyData = (next) => {
      if (!activeSubscription || !next) return;
      setData(next);
      setLoaded(true);
    };
    const includeRequests = route === 'apps' && !dedicatedAppId && manager;

    loadExternalWebApps(currentUser, { includeRequests })
      .then(applyData)
      .catch((error) => {
        setLoaded(true);
        console.warn('[External apps] initial load failed; add-app controls remain available', error);
      });

    try {
      unsubscribe = subscribeExternalWebApps(currentUser, applyData, { includeRequests }) || (() => {});
    } catch (error) {
      console.warn('[External apps] realtime disabled; add-app controls remain available', error);
    }

    return () => {
      activeSubscription = false;
      try { unsubscribe?.(); } catch (error) { console.warn('[External apps] subscription cleanup failed', error); }
    };
  }, [currentUser?.id, currentUser?.email, currentUser?.role, manager, route, dedicatedAppId]);

  const openApprovedApp = (app) => { window.location.hash = externalAppRoute(app); };

  if (!currentUser) return null;

  const routeHost = isDedicatedAppRoute && typeof document !== 'undefined'
    ? document.getElementById('bes-main-content')
    : null;

  return (
    <>
      {route === 'apps' && !dedicatedAppId && hosts.hero ? createPortal(
        <div className="external-app-integration-actions">
          <button type="button" className="launcher-add-external-app" onClick={() => setDialog(true)}>
            <span aria-hidden="true">⇧</span>
            <span>{manager ? 'Thêm / duyệt ứng dụng' : 'Gửi ứng dụng website'}</span>
            {manager && pending ? <b>{pending}</b> : null}
          </button>
        </div>,
        hosts.hero,
      ) : null}

      {route === 'apps' && !dedicatedAppId && hosts.grid ? createPortal(
        approvedLauncherApps.map((app) => <WebsiteAppCard key={app.id} app={app} onOpen={openApprovedApp} language={language} />),
        hosts.grid,
      ) : null}

      {route === 'apps' && !dedicatedAppId && dialog ? (
        <Suspense fallback={null}>
          <ExternalWebAppManager
            open
            onClose={() => setDialog(false)}
            currentUser={currentUser}
            language={language}
            onChanged={setData}
          />
        </Suspense>
      ) : null}

      {isDedicatedAppRoute && dedicatedApp ? (
        <Suspense fallback={null}>
          <ExternalWebAppViewer
            app={dedicatedApp}
            language={language}
            explorerId="external-app-runtime"
            onClose={() => { window.location.hash = '#/apps'; }}
          />
        </Suspense>
      ) : null}


      {isDedicatedAppRoute && routeHost && !dedicatedApp ? createPortal(
        <div style={{ minHeight: '68vh', display: 'grid', placeItems: 'center', padding: '32px' }}>
          <section style={{ maxWidth: '720px', width: '100%', padding: '32px', borderRadius: '28px', background: '#fff', border: '1px solid #d9e4f2', boxShadow: '0 18px 50px rgba(34, 65, 110, .12)', textAlign: 'center' }}>
            <div style={{ fontSize: '48px', marginBottom: '12px' }}>▦</div>
            <h1 style={{ margin: '0 0 10px' }}>{language === 'en' ? 'Application' : 'Ứng dụng'}</h1>
            <p style={{ margin: '0 0 20px', color: '#5f6368' }}>{loaded
              ? (language === 'en' ? 'This approved application is no longer available.' : 'Không tìm thấy ứng dụng đã duyệt này trong kho ứng dụng.')
              : (language === 'en' ? 'Loading application…' : 'Đang tải ứng dụng…')}</p>
            {loaded ? <button type="button" onClick={() => { window.location.hash = '#/apps'; }} style={{ border: 0, borderRadius: '999px', padding: '12px 22px', background: '#1a73e8', color: '#fff', fontWeight: 700, cursor: 'pointer' }}>{language === 'en' ? 'Back to Apps' : 'Quay lại Ứng dụng'}</button> : null}
          </section>
        </div>,
        routeHost,
      ) : null}

    </>
  );
}
