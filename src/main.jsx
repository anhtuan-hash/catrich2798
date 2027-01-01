import { loginScrapbook } from './features/login-scrapbook/theme.js';
import React, { Suspense, lazy, useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { useAssessmentScrapbookActive } from './features/assessment-scrapbook/theme.js';
import './index.css';
import './styles/GlobalDocumentFlow.css';
import './styles/v1093.css';
import './styles/v1095.css';
import './styles/v1096.css';
import './styles/v1097.css';
import './styles/v1098.css';
import './styles/v1099.css';
import './styles/v1120.css';
import './styles/v1131.css';
import './styles/v1132.css';
import './styles/v1133.css';
import './styles/v1136.css';
import './styles/v1137.css';
import './styles/v1154.css';
import './styles/v1158.css';
import './styles/v1159.css';
import './styles/GlobalMotionSystem.css';
import './styles/GlobalFontSystem.css';
import './styles/GlobalRegionalFontSystem.css';
import './styles/GlobalOuterHorizontalAlignment.css';
import './styles/ThreeFloatingActions.css';
import './styles/UnifiedBubbleMotion.css';
import './styles/BrianFloatingGlow.css';
import { APPS, SPECIAL_TOOLS, RESOURCE_ITEMS } from './data/apps.js';
import { getAppDesignProfile } from './data/designProfiles.js';
import { ChristmasDisplay, useChristmasDisplay } from './features/christmas/presentation.js';
import './features/christmas/christmas.css';
import './features/christmas/christmas-layout.css';
import GlobalFlatNavigation from './components/GlobalFlatNavigation.jsx';
const AdminObserverEntry = import.meta.env.VITE_ADMIN_OBSERVER_ENABLED === 'true' ? lazy(() => import('./components/AdminObserverEntry.jsx')) : null;
import { GlobalDriveMusicProvider } from './components/GlobalDriveMusic.jsx';
import AppErrorBoundary from './components/AppErrorBoundary.jsx';
import Footer from './components/Footer.jsx';
import './features/hue-editorial/shell.css';
import './features/hue-editorial/surfaces.css';
import './features/hue-editorial/workspaces.css';
import './features/hue-editorial/heroes.css';
import './features/hue-editorial/full-frame-heroes.css';
import './features/hue-editorial/dashboard-hero-geometry.css';
import useDashboardHeroGeometry from './features/hue-editorial/useDashboardHeroGeometry.js';
import { installMorphingHeroes } from './features/hue-editorial/morphingHeroRuntime.mjs';
import './features/hue-editorial/morphing-hero.css';
import useFullFrameHeroTone from './features/hue-editorial/useFullFrameHeroTone.js';
import useHueMotion from './features/hue-motion/useHueMotion.js';
import './styles/hide-conduct-period.css';
import { HueMasthead } from './features/login-editorial/HueLogin.jsx';
import GlobalLegacyI18nBridge from './components/GlobalLegacyI18nBridge.jsx';
import PermissionRequestButton from './components/PermissionRequestButton.jsx';
import { initializeAuthSession, logoutUser, subscribeToAuthChanges } from './utils/auth.js';
import { getActiveAiConfig, getAiConfigs, getAiProvider, getProviderSummary, setAiStorageUser } from './utils/aiProviders.js';
import { getFirstAllowedRoute, getRoutePermissionId, getPermissionItem, hasRouteAccess } from './utils/permissions.js';
import { mainSiteModulesDisabled, isMainSiteDisabledPath } from './data/mainSiteModulePolicy.js';
import { useGalleryFlag } from './features/immersive-gallery/useGalleryFlag.js';
import { applyPerformanceAttributes, getStoredPerformanceMode, resolvePerformanceMode } from './utils/performanceProfile.js';
import { setLibraryStorageUser } from './utils/library.js';
import { recordAppUsage } from './utils/appUsage.js';
import { setTrashStorageUser } from './utils/trash.js';
import { runConfigurationMigrations } from './utils/configMigration.js';
import { setAiGovernanceUser } from './utils/aiGovernance.js';
import { bootRuntimeCore } from './services/runtime/core.js';
import { installAccessibilityBootstrap } from './utils/accessibility.js';
import { collectWebVitals } from './utils/webVitals.js';
import { installPwaEventCapture, registerBrianPwa } from './utils/pwa.js';
import { APP_VERSION } from './config/version.js';
import { isAdminRole } from './utils/roles.js';
import { canUseBrianOS } from './features/brian-os/access.mjs';
import { useBrianOSOverlay } from './features/brian-os/useBrianOSOverlay.js';
import { launchRoute } from './utils/navigation.js';
import { canUseKoiGarden } from './features/koi-garden/access.mjs';
import { useGlobalChromeSettings } from './utils/globalChromeSettings.js';
import { isAppHiddenForUser, useAppVisibility } from './utils/appVisibility.js';
import { visibilityIdForRoute } from './data/appVisibilityRegistry.js';
import { installBursReadability } from './utils/bursReadability.js';
import { installAiRemovalGuard } from './utils/aiRemovalGuard.js';
import { installRetiredFeatureCleanup } from './utils/retiredFeatureCleanup.js';
import { installGlobalMotionSystem } from './utils/globalMotionSystem.js';
import { installGlobalFontSystem } from './utils/globalFontSystem.js';
import { installRegionalFontSystem } from './utils/globalRegionalFontSystem.js';
import usePresentationMode from './hooks/usePresentationMode.js';
import { withAttendanceReadOnlyAccess } from './utils/attendanceReadonlyAccess.js';
import { isGuestPreviewRoute } from './utils/guestPreviewPolicy.js';

// The same design contract reaches React routes and document.body portals.
if (mainSiteModulesDisabled || import.meta.env.DEV) {
  document.documentElement.dataset.brianDesign = 'hue';
}

runConfigurationMigrations();
installGlobalMotionSystem();
installGlobalFontSystem();
installRegionalFontSystem();
installRetiredFeatureCleanup();
installBursReadability();
installAiRemovalGuard();
installAccessibilityBootstrap();
installPwaEventCapture();
registerBrianPwa().catch((error) => console.warn('[PWA] registration failed', error));
collectWebVitals();
bootRuntimeCore().catch((error) => console.warn('[RuntimeCore] boot failed', error));

const PRELOAD_RECOVERY_KEY = 'bes-vite-preload-recovery-v1086';
if (typeof window !== 'undefined') {
  window.addEventListener('vite:preloadError', (event) => {
    event.preventDefault();
    let shouldReload = true;
    try {
      const lastReload = Number(window.sessionStorage.getItem(PRELOAD_RECOVERY_KEY) || 0);
      shouldReload = !lastReload || Date.now() - lastReload > 30000;
      if (shouldReload) window.sessionStorage.setItem(PRELOAD_RECOVERY_KEY, String(Date.now()));
    } catch { /* reload once even when storage is unavailable */ }
    if (shouldReload) window.location.reload();
  });
  window.setTimeout(() => {
    try { window.sessionStorage.removeItem(PRELOAD_RECOVERY_KEY); } catch { /* optional */ }
  }, 8000);
}

const Home = lazy(() => import('./pages/Home.jsx'));
const WebApps = lazy(() => import('./pages/WebApps.jsx'));
const SpecialTools = lazy(() => import('./pages/SpecialTools.jsx'));
const Resources = lazy(() => import('./pages/Resources.jsx'));
const Contact = lazy(() => import('./pages/Contact.jsx'));
const ToolPage = lazy(() => import('./pages/ToolPage.jsx'));
const Settings = lazy(() => import('./pages/Settings.jsx'));
const Library = lazy(() => import('./pages/Library.jsx'));
const ResourceLibrary = lazy(() => import('./pages/ResourceLibrary.jsx'));
const NewsReader = lazy(() => import('./pages/NewsReader.jsx'));
const QAHealthCheck = lazy(() => import('./pages/QAHealthCheck.jsx'));
const AuthPage = lazy(() => import('./pages/AuthPage.jsx'));
const CinematicAuthDialog = lazy(() => import('./components/CinematicAuthDialog.jsx'));
const GalleryCreatorGuestPage = lazy(() => import('./features/immersive-gallery/v3/MuseumLabStudent.jsx'));
const AdminPage = lazy(() => import('./pages/AdminPage.jsx'));
const SupabaseSetup = lazy(() => import('./pages/SupabaseSetup.jsx'));
const HomeroomWorkspace = lazy(() => import('./pages/HomeroomWorkspace.jsx'));
const AttendanceWorkspace = lazy(() => import('./pages/AttendanceWorkspace.jsx'));
const HomeroomPortal = lazy(() => import('./pages/HomeroomPortal.jsx'));
const StatusMenuBar = lazy(() => import('./components/StatusMenuBar.jsx'));
const GlobalCommandPalette = lazy(() => import('./components/GlobalCommandPalette.jsx'));
const GlobalQuickAccessRail = lazy(() => import('./components/GlobalQuickAccessRail.jsx'));
const SmartBubbleDock = lazy(() => import('./components/SmartBubbleDock.jsx'));
const SharedChatbotDrawer = lazy(() => import('./components/SharedChatbotDrawer.jsx'));
const PermissionApprovalInbox = lazy(() => import('./components/PermissionApprovalInbox.jsx'));
const GlobalAutosave = lazy(() => import('./components/GlobalAutosave.jsx'));
const GlobalRuntimeGuard = lazy(() => import('./components/GlobalRuntimeGuard.jsx'));
const AdminMfaSecurity = lazy(() => import('./components/AdminMfaSecurity.jsx'));
const TeacherFirstLoginPasswordGate = lazy(() => import('./components/TeacherFirstLoginPasswordGate.jsx'));
const TrashCenter = lazy(() => import('./pages/TrashCenter.jsx'));
const SystemHealthCenter = lazy(() => import('./pages/SystemHealthCenter.jsx'));
const ContentTransferHub = lazy(() => import('./components/ContentTransferHub.jsx'));
const TransferInboxBanner = lazy(() => import('./components/TransferInboxBanner.jsx'));
const SyncQueueIndicator = lazy(() => import('./components/SyncQueueIndicator.jsx'));
const WorkspaceExportEntry = lazy(() => import('./features/workspace/WorkspaceExportEntry.jsx'));
const WeeklyPracticePage = lazy(() => import('./pages/WeeklyPracticePage.jsx'));
const WorkspaceStudio = lazy(() => import('./features/workspace/WorkspaceStudio.jsx'));
const WorkDashboard = lazy(() => import('./pages/WorkDashboard.jsx'));
const GuestPreview = lazy(() => import('./pages/GuestPreview.jsx'));
const BrianOS = lazy(() => import('./features/brian-os/BrianOS.jsx'));
const loadBrianOSOverlay = () => import('./features/brian-os/BrianOSOverlay.jsx');
const BrianOSOverlay = lazy(loadBrianOSOverlay);
const KoiGarden = lazy(() => import('./features/koi-garden/Garden.jsx'));
const BrianFocus = lazy(() => import('./components/BrianFocus/BrianFocus.jsx'));
const BrianBoard = lazy(() => import('./components/BrianBoard/BrianBoard.jsx'));
const BrianBombArena = lazy(() => import('./components/BrianBombArena/BrianBombArena.jsx'));
const BrianFamilyFeud = lazy(() => import('./components/BrianFamilyFeud/BrianFamilyFeud.jsx'));
const BrianInstantTools = lazy(() => import('./components/BrianInstantTools/BrianInstantTools.jsx'));
const StudentSupportCenter = lazy(() => import('./pages/StudentSupportCenter.jsx'));
const EarlyWarningPage = lazy(() => import('./features/early-warning/EarlyWarningPage.jsx'));
const KnowledgeHub = lazy(() => import('./pages/KnowledgeHub.jsx'));
const PlatformReadiness = lazy(() => import('./pages/PlatformReadiness.jsx'));
const CloudOperations = lazy(() => import('./pages/CloudOperations.jsx'));
const DataGovernance = lazy(() => import('./pages/DataGovernance.jsx'));
const ProductionHardening = lazy(() => import('./pages/ProductionHardening.jsx'));
const GlobalAccessibilityAnnouncer = lazy(() => import('./components/GlobalAccessibilityAnnouncer.jsx'));
const HiddenAppsVault = lazy(() => import('./pages/HiddenAppsVault.jsx'));
const QuestionBank = lazy(() => import('./pages/QuestionBank.jsx'));
const QuestionBankPractice = lazy(() => import('./pages/QuestionBankPractice.jsx'));
const ClassroomJoin = lazy(() => import('./pages/ClassroomJoin.jsx'));
const BoardLiveJoin = lazy(() => import('./pages/BoardLiveJoin.jsx'));
const PhotoSlideshow = lazy(() => import('./pages/PhotoSlideshow.jsx'));
const QuestJoin = lazy(() => import('./features/questatlas/QuestJoin.jsx'));

const ROUTES = ['brian-os', 'koi-garden', 'weekly-practice', 'workspace', 'home', 'apps', 'news', 'tools', 'homeroom', 'attendance', 'homeroom-portal', 'classroom-join', 'board-live', 'quest-join', 'slideshow', 'resources', 'library', 'resource-library', 'knowledge-hub', 'dashboard', 'work-hub', 'student-support', 'early-warning', 'content-ecosystem', 'assessment-core', 'platform-readiness', 'automation-center', 'cloud-operations', 'collaboration-hub', 'data-governance', 'production-hardening', 'practice', 'qb-practice', 'qa', 'trash', 'contact', 'settings', 'login', 'register', 'admin', 'app-vault', 'gallery-create', 'setup'];
// Retain historical paths and their access checks, but show a recovery state
// for entries that no longer have a mounted workspace.
const UNAVAILABLE_ROUTES = new Set(['automation-center', 'collaboration-hub', 'content-ecosystem']);
const PUBLIC_ROUTES = new Set(['not-found', 'home', 'resources', 'contact', 'login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'board-live', 'quest-join', 'slideshow', 'qb-practice', 'gallery-create']);

// Only known internal destinations can be resumed after successful sign-in.
const AUTH_DIALOG_DESTINATIONS = new Set(['workspace','apps','dashboard','homeroom','tool/gradebook-studio','tool/lesson-check-studio','tool/brian-team','work-hub','admin','settings']);
const AUTH_DIALOG_RETURN_KEY = 'av-auth-dialog-return-v1';
function authDialogTarget(value) {
  const target = String(value || '').replace(/^#\/?/, '').split('?')[0].split('&')[0];
  return AUTH_DIALOG_DESTINATIONS.has(target) ? target : '';
}
function authDialogRoute(user, target, tools) {
  if (!target) return 'home';
  const tool = target.startsWith('tool/') ? tools.find(item => item.slug === target.slice(5)) : null;
  const route = tool ? 'tool' : target;
  return hasRouteAccess(user, route, tool) ? target : getFirstAllowedRoute(user);
}

const LEGACY_CONTEST_PATH = '/nguyen-anh-tuan-bai-du-thi-stem-steam-day-hoc-so-2026-2027';

function onLegacyContestPath() {
  const path = String(window.location.pathname || '/').replace(/\/+$/, '') || '/';
  return path === LEGACY_CONTEST_PATH;
}

// Old shared contest links used a pretty path. Send them back to the hash route
// and never rewrite #/tool/immersive-gallery into that path again.
function restoreGalleryHash() {
  if (!onLegacyContestPath()) return;
  if (mainSiteModulesDisabled) { window.history.replaceState(null, '', '/#/apps'); return; }
  const fromHash = window.location.hash.includes('?')
    ? window.location.hash.slice(window.location.hash.indexOf('?'))
    : '';
  const fromSearch = window.location.search && window.location.search !== '?' ? window.location.search : '';
  window.history.replaceState(null, '', '/#/tool/immersive-gallery' + (fromHash || fromSearch));
}

function getInitialRoute() {
  restoreGalleryHash();
  const href = window.location.href || '';
  const cleanHash = window.location.hash.replace('#/', '').replace('#', '').trim();
  if (href.includes('type=recovery') || href.includes('recovery=1')) return 'login';
  const routeOnly = cleanHash.split('?')[0].split('&')[0];
  if (isMainSiteDisabledPath(routeOnly) || isMainSiteDisabledPath(window.location.pathname)) {
    window.history.replaceState(null, '', '/#/apps');
    return 'apps';
  }
  return routeOnly || 'home';
}

const ROUTE_DESIGN_PROFILES = {
  'weekly-practice': { accent: '#A2242D', soft: '#FAF7EE', ink: '#173644' },
  home: { accent: '#FFC69D', soft: '#FFF1E2', ink: '#171312' },
  apps: { accent: '#F05A7E', soft: '#FFE1EA', ink: '#2F111A' },
  news: { accent: '#167D78', soft: '#DDF5F1', ink: '#083B38' },
  homeroom: { accent: '#1F8F70', soft: '#DDF7ED', ink: '#0B382B' },
  attendance: { accent: '#155ED6', soft: '#E8F1FF', ink: '#10294E' },
  'homeroom-portal': { accent: '#1F8F70', soft: '#DDF7ED', ink: '#0B382B' },
  'classroom-join': { accent: '#315FC4', soft: '#EAF0FF', ink: '#14213D' },
  'board-live': { accent: '#23835F', soft: '#E5F4E9', ink: '#1B4932' },
  slideshow: { accent: '#9DCAFF', soft: '#182037', ink: '#F3F6FF' },
  library: { accent: '#6FBA7B', soft: '#E4F6E6', ink: '#17351D' },
  'resource-library': { accent: '#2878D0', soft: '#E7F2FF', ink: '#0D2947' },
  'knowledge-hub': { accent: '#315FC4', soft: '#EAF0FF', ink: '#10264A' },
  workspace: { accent: '#A2242D', soft: '#FAF7EE', ink: '#173644' },
  dashboard: { accent: '#315FC4', soft: '#EAF3FF', ink: '#10264A' },
  'student-support': { accent: '#2F8F76', soft: '#E5F7F0', ink: '#173B31' },
  'early-warning': { accent: '#16394C', soft: '#E8F1F4', ink: '#102C3A' },
  'assessment-core': { accent: '#315FC4', soft: '#EAF0FF', ink: '#14213D' },
  'platform-readiness': { accent: '#0F766E', soft: '#DFF7F4', ink: '#0C3B38' },
  'cloud-operations': { accent: '#167B68', soft: '#E4F6EF', ink: '#183F3C' },
  'data-governance': { accent: '#A24B35', soft: '#FFF0E8', ink: '#4A1E14' },
  'production-hardening': { accent: '#0F766E', soft: '#DFF7F4', ink: '#0C3B38' },
  practice: { accent: '#00A4EF', soft: '#DCF4FF', ink: '#063048' },
  'qb-practice': { accent: '#315FC4', soft: '#EAF0FF', ink: '#14213D' },
  admin: { accent: '#D13438', soft: '#FFE1E3', ink: '#351014' },
  'app-vault': { accent: '#684CC6', soft: '#EFE8FF', ink: '#211541' },
  settings: { accent: '#123C69', soft: '#DCEBFA', ink: '#07192C' },
  resources: { accent: '#D99A1E', soft: '#FFF0C8', ink: '#392406' },
  contact: { accent: '#00A6A6', soft: '#D8FAFA', ink: '#073434' },
  qa: { accent: '#123C69', soft: '#DCEBFA', ink: '#07192C' },
  trash: { accent: '#A43B57', soft: '#FFE5EC', ink: '#3C101D' },
  tools: { accent: '#E86D1F', soft: '#FFE3CD', ink: '#211510' },
  login: { accent: '#191515', soft: '#F3DFD8', ink: '#191515' },
  register: { accent: '#00A6A6', soft: '#D8FAFA', ink: '#073434' },
  setup: { accent: '#2E9E5D', soft: '#DDF6E6', ink: '#0F2D1C' },
};

function getActiveDesignProfile(currentRoute, selectedTool) {
  if (currentRoute === 'tool' && selectedTool?.slug) return getAppDesignProfile(selectedTool.slug);
  return ROUTE_DESIGN_PROFILES[currentRoute] || ROUTE_DESIGN_PROFILES.home;
}

function normalizeMetroIntensity(value) {
  const raw = String(value || '').trim().toLowerCase();
  if (raw === ['vi', 'vid'].join('')) return 'strong';
  if (raw === ['ne', 'on'].join('')) return 'bold';
  return ['soft', 'balanced', 'strong', 'bold'].includes(raw) ? raw : 'balanced';
}

function App() {
  useFullFrameHeroTone();
  useDashboardHeroGeometry();
  useEffect(() => installMorphingHeroes(), []);
  const presentation = usePresentationMode();
  const [route, setRoute] = useState(getInitialRoute);
  const [language, setLanguage] = useState(() => localStorage.getItem('bet-language') || 'vi');
  const theme = 'light';
  const [apiKey, setApiKey] = useState(() => getActiveAiConfig().apiKey || '');
  const [aiModel, setAiModel] = useState(() => getActiveAiConfig().model || 'Admin quản lý trên máy chủ');
  const [aiProvider, setAiProviderState] = useState(() => getAiProvider());
  const [providerConfigs, setProviderConfigs] = useState(() => getAiConfigs());
  const [currentUser, setCurrentUser] = useState(null);
  const galleryEnabled = useGalleryFlag(mainSiteModulesDisabled ? null : currentUser);
  const chromeSettings = useGlobalChromeSettings(currentUser);
  const [authReady, setAuthReady] = useState(false);
  const [guestHomeNotice, setGuestHomeNotice] = useState(false);
  const [authDialog, setAuthDialog] = useState(null);
  const authDialogContextRef = useRef({ route, currentUser });
  authDialogContextRef.current = { route, currentUser };
  const [loadingState, setLoadingState] = useState({ active: false, label: '' });
  const [aiOperationState, setAiOperationState] = useState({ active: false, label: '', provider: '' });
  const aiOperationIdsRef = useRef(new Set());
  const aiIndicatorHideTimerRef = useRef(null);
  const languageRef = useRef(language);
  const [performanceMode, setPerformanceMode] = useState(getStoredPerformanceMode);
  const [themeIntensity, setThemeIntensityState] = useState(() => normalizeMetroIntensity(localStorage.getItem('bes-theme-intensity') || 'balanced'));
  const setThemeIntensity = (value) => setThemeIntensityState(normalizeMetroIntensity(value));
  const [tileBorder, setTileBorder] = useState(() => localStorage.getItem('bes-tile-border') || 'soft');
  const [indicatorMode, setIndicatorMode] = useState(() => localStorage.getItem('bes-windows-indicator') || 'on');
  const resolvedPerformance = resolvePerformanceMode(performanceMode);

  useEffect(() => {
    let alive = true;
    const openAuth = (event) => {
      const { route: activeRoute, currentUser: user } = authDialogContextRef.current;
      if (user || activeRoute !== 'home') return;
      setGuestHomeNotice(false);
      setAuthDialog({ mode: event.detail?.mode === 'register' ? 'register' : 'login', target: authDialogTarget(event.detail?.target) });
    };
    const onHashChange = () => {
      const next = getInitialRoute();
      const { route: activeRoute, currentUser: user } = authDialogContextRef.current;
      const recovery = /(?:type=recovery|recovery=1|access_token=|code=)/.test(window.location.href);
      if (!user && activeRoute === 'home' && !recovery && (['login','register'].includes(next) || (mainSiteModulesDisabled && authDialogTarget(next)))) {
        window.history.replaceState(window.history.state, '', '#/home');
        openAuth({ detail: { mode: next === 'register' ? 'register' : 'login', target: next } });
        return;
      }
      setRoute(next);
    };
    window.addEventListener('hashchange', onHashChange);
    window.addEventListener('av-open-auth-dialog', openAuth);

    initializeAuthSession().then((user) => {
      if (!alive) return;
      setCurrentUser(user);
      setAuthReady(true);
    });

    const unsubscribe = subscribeToAuthChanges((user) => {
      if (!alive) return;
      setCurrentUser(user);
      setAuthReady(true);
    });

    return () => {
      alive = false;
      window.removeEventListener('hashchange', onHashChange);
      window.removeEventListener('av-open-auth-dialog', openAuth);
      unsubscribe?.();
    };
  }, []);

  useEffect(() => {
    const onAiSettings = () => {
      const active = getActiveAiConfig();
      setAiProviderState(getAiProvider());
      setProviderConfigs(getAiConfigs());
      setApiKey(active.apiKey || '');
      setAiModel(active.model || active.providerInfo?.defaultModel || 'Admin quản lý trên máy chủ');
    };
    window.addEventListener('bes-ai-settings-updated', onAiSettings);
    return () => window.removeEventListener('bes-ai-settings-updated', onAiSettings);
  }, []);

  useEffect(() => {
    const defaultLabel = () => languageRef.current === 'vi' ? 'AI đang xử lý nội dung...' : 'AI is processing your content...';
    const onStart = (event) => {
      const detail = event.detail || {};
      const id = detail.id || `ai-${Date.now()}`;
      window.clearTimeout(aiIndicatorHideTimerRef.current);
      aiOperationIdsRef.current.add(id);
      setAiOperationState({
        active: true,
        label: detail.label || defaultLabel(),
        provider: detail.provider || '',
      });
    };
    const onUpdate = (event) => {
      const detail = event.detail || {};
      if (!aiOperationIdsRef.current.size) return;
      setAiOperationState((current) => ({
        ...current,
        active: true,
        label: detail.label || current.label || defaultLabel(),
        provider: detail.provider || current.provider || '',
      }));
    };
    const onEnd = (event) => {
      const detail = event.detail || {};
      if (detail.id) aiOperationIdsRef.current.delete(detail.id);
      else aiOperationIdsRef.current.clear();
      if (aiOperationIdsRef.current.size > 0) return;
      window.clearTimeout(aiIndicatorHideTimerRef.current);
      aiIndicatorHideTimerRef.current = window.setTimeout(() => {
        setAiOperationState({ active: false, label: '', provider: '' });
      }, 320);
    };
    window.addEventListener('bes-ai-operation-start', onStart);
    window.addEventListener('bes-ai-operation-update', onUpdate);
    window.addEventListener('bes-ai-operation-end', onEnd);
    return () => {
      window.removeEventListener('bes-ai-operation-start', onStart);
      window.removeEventListener('bes-ai-operation-update', onUpdate);
      window.removeEventListener('bes-ai-operation-end', onEnd);
      window.clearTimeout(aiIndicatorHideTimerRef.current);
      aiOperationIdsRef.current.clear();
    };
  }, []);

  useEffect(() => {
    setAiStorageUser(currentUser);
    setLibraryStorageUser(currentUser);
    setTrashStorageUser(currentUser);
    setAiGovernanceUser(currentUser);
    const active = getActiveAiConfig();
    setAiProviderState(getAiProvider());
    setProviderConfigs(getAiConfigs());
    setApiKey(active.apiKey || '');
    setAiModel(active.model || active.providerInfo?.defaultModel || 'Admin quản lý trên máy chủ');
  }, [currentUser?.id, currentUser?.email]);

  useEffect(() => {
    languageRef.current = language;
    document.documentElement.lang = language === 'vi' ? 'vi' : 'en';
    document.documentElement.dataset.language = language;
  }, [language]);

  useEffect(() => {
    document.documentElement.dataset.themeIntensity = themeIntensity;
    document.documentElement.dataset.tileBorder = tileBorder;
    document.documentElement.dataset.windowsIndicator = indicatorMode;
    try {
      localStorage.setItem('bes-theme-intensity', themeIntensity);
      localStorage.setItem('bes-tile-border', tileBorder);
      localStorage.setItem('bes-windows-indicator', indicatorMode);
    } catch { /* ignore */ }
  }, [themeIntensity, tileBorder, indicatorMode]);

  useEffect(() => { localStorage.setItem('bet-language', language); }, [language]);

  useEffect(() => {
    try {
      localStorage.setItem('bes-performance-mode', performanceMode);
      localStorage.removeItem('bes-motion-mode');
    } catch { /* ignore */ }
    applyPerformanceAttributes({ performanceMode });
  }, [performanceMode]);

  const allTools = useMemo(() => [...APPS, ...SPECIAL_TOOLS], []);
  const toolSlug = route.startsWith('tool/') ? route.replace('tool/', '') : '';
  const mainGuestBlocked = mainSiteModulesDisabled && !currentUser && !['home', 'login', 'register'].includes(route);
  // Successful authentication still goes through the normal route/visibility
  // and MFA gates. Never mount protected content for guests.
  useEffect(() => {
    if (!authReady || !currentUser || currentUser.approved === false) return;
    let pending = null;
    try {
      const raw = sessionStorage.getItem(AUTH_DIALOG_RETURN_KEY);
      if (raw) { pending = JSON.parse(raw); sessionStorage.removeItem(AUTH_DIALOG_RETURN_KEY); }
    } catch { /* storage may be disabled */ }
    if (!authDialog && !(pending && Date.now() - pending.at < 15 * 60 * 1000 && route === 'home')) return;
    const target = authDialogTarget(authDialog?.target || pending?.target);
    setAuthDialog(null);
    const next = authDialogRoute(currentUser, target, allTools);
    if (next !== 'home') window.location.hash = '#/' + next;
  }, [authReady, currentUser, authDialog, allTools, route]);
  const selectedTool = mainGuestBlocked ? undefined : allTools.find((item) => item.slug === toolSlug);
  // Resolve the effective route before mounting any protected page, including during session hydration.
  const usesHueSite = mainSiteModulesDisabled || import.meta.env.DEV;
  const unknownRoute = usesHueSite ? 'not-found' : 'home';
  const currentRoute = mainGuestBlocked ? 'login' : ROUTES.includes(route) ? route : selectedTool ? 'tool' : unknownRoute;
  const christmas = useChristmasDisplay(currentRoute, selectedTool?.slug);
  const assessmentScrapbookActive = useAssessmentScrapbookActive(currentRoute, selectedTool?.slug);
  const hueEditorial = usesHueSite && (
    ['workspace', 'settings', 'dashboard', 'work-hub', 'apps', 'homeroom', 'news', 'library', 'resource-library',
      'assessment-core', 'student-support', 'knowledge-hub', 'cloud-operations',
      'data-governance', 'platform-readiness', 'production-hardening', 'trash',
      'admin', 'qa', 'app-vault', 'tools', 'resources', 'contact'].includes(currentRoute)
    || (currentRoute === 'home' && christmas === 'off')
    || (currentRoute === 'tool' && ['gradebook-studio', 'lesson-check-studio', 'brian-team'].includes(selectedTool?.slug))
  );
  const loginScrapbookActive = loginScrapbook.useTheme(currentRoute === 'login').enabled;
  const editorialLogin = ['login', 'register'].includes(currentRoute) && !loginScrapbookActive && usesHueSite;
  useHueMotion(currentRoute, usesHueSite && (currentRoute === 'home' || hueEditorial || editorialLogin || currentRoute === 'register' || currentRoute === 'tool'), resolvedPerformance, selectedTool?.slug);
  const appVisibility = useAppVisibility(currentUser);
  const visibilityId = visibilityIdForRoute(currentRoute, selectedTool);
  const visibilityReady = !currentUser || isAdminRole(currentUser?.role) || appVisibility.ready;
  const temporarilyHidden = currentRoute !== 'slideshow' && visibilityReady && isAppHiddenForUser(appVisibility.snapshot, currentUser, visibilityId);
  const visibleForCurrentUser = (item) => !isAppHiddenForUser(appVisibility.snapshot, currentUser, `tool:${item.slug}`);
  const accessibleApps = APPS.filter(item => visibleForCurrentUser(item) && (item.slug !== 'immersive-gallery' || galleryEnabled));
  const accessibleTools = SPECIAL_TOOLS.filter(visibleForCurrentUser);

  const requiresAuth = currentRoute === 'tool' || !PUBLIC_ROUTES.has(currentRoute);
  const guestPreviewAllowed = !currentUser && isGuestPreviewRoute(currentRoute, selectedTool);
  const publicMuseum = !currentUser && selectedTool?.slug === 'immersive-gallery';
  const museumLink = selectedTool?.slug === 'immersive-gallery';
  const canAccessRoute = visibilityReady && !temporarilyHidden && (currentRoute === 'brian-os' ? canUseBrianOS(currentUser) : currentRoute === 'koi-garden' ? canUseKoiGarden(currentUser) : (!requiresAuth || hasRouteAccess(
    currentRoute === 'attendance' ? withAttendanceReadOnlyAccess(currentUser) : currentUser,
    currentRoute,
    selectedTool,
  )));

  // Same account, host and visibility guard as the actual protected route.
  const brianOSShortcutAllowed = authReady && visibilityReady && canUseBrianOS(currentUser)
    && !isAppHiddenForUser(appVisibility.snapshot, currentUser, visibilityIdForRoute('brian-os'));
  const bosOverlay = useBrianOSOverlay({allowed:brianOSShortcutAllowed,owner:currentUser?.id,route:currentRoute,
    navigate:target=>launchRoute({target,label:'BRIAN OS'})});
  useEffect(() => {
    if (!brianOSShortcutAllowed || navigator.connection?.saveData) return;
    let cancelled=false;
    const warm=()=>{if(!cancelled&&document.visibilityState==='visible')loadBrianOSOverlay().then(m=>{if(!cancelled)return m.prewarmBrianOS(currentUser.id)}).catch(()=>{})};
    const idle=typeof window.requestIdleCallback==='function';
    const ticket=idle?window.requestIdleCallback(warm):window.setTimeout(warm,1500);
    return()=>{cancelled=true;if(idle)window.cancelIdleCallback(ticket);else window.clearTimeout(ticket)};
  },[brianOSShortcutAllowed,currentUser?.id]);

  useEffect(() => {
    if (authReady && mainGuestBlocked) {
      window.location.replace('#/login');
      return;
    }
    if (authReady && requiresAuth && !currentUser && !guestPreviewAllowed && !publicMuseum) {
      window.location.hash = '#/login';
    }
  }, [authReady, requiresAuth, currentUser, guestPreviewAllowed, publicMuseum, mainGuestBlocked, route]);

  useEffect(() => {
    if (authReady && currentUser && ['login', 'register'].includes(currentRoute)) {
      window.location.hash = `#/${getFirstAllowedRoute(currentUser)}`;
    }
  }, [authReady, currentUser, currentRoute]);

  // Move the router to the public home before signOut emits its auth-change
  // event, so the protected-route guard never mounts the fallback login page.
  const handleLogout = async () => {
    setAuthDialog(null);
    setGuestHomeNotice(false);
    try { sessionStorage.removeItem(AUTH_DIALOG_RETURN_KEY); } catch { /* storage may be disabled */ }
    setRoute('home');
    window.location.replace('#/home');
    await logoutUser();
    setCurrentUser(null);
  };

  const setGlobalLoading = (active, label = '') => setLoadingState({ active, label: label || (language === 'vi' ? 'Đang tải...' : 'Loading...') });

  // Public Home is read-only except explicitly permitted published practice.
  const guardGuestHomeInteraction = (event) => {
    if (currentUser || currentRoute !== 'home' || (!authReady && !mainSiteModulesDisabled)) return;
    const node = event.target;
    if (!(node instanceof Element)) return;
    const action = node.closest('button, a, input, select, textarea, [role="button"], [contenteditable="true"]');
    // Published weekly practice is intentionally public on both desktop and mobile.
    // Keep the production Home-only restriction for all other interactions.
    if (!action || action.closest('[data-guest-allow="public-weekly-practice"]') || (!mainSiteModulesDisabled && action.closest('[data-guest-allow]'))) return;
    if (event.type === 'keydown' && !['Enter', ' '].includes(event.key) && !action.matches('input, select, textarea, [contenteditable="true"]')) return;
    event.preventDefault();
    event.stopPropagation();
    window.dispatchEvent(new CustomEvent('av-open-auth-dialog'));
  };

  // Quick Access is a desktop/web-only affordance. The mobile presentation owns
  // its own top bar, bottom navigation and drawer, so the desktop rail must not
  // render or reserve safe-area space while the mobile shell is active.
  const quickAccessWebAllowed = presentation.presentationMode === 'desktop';
  const quickAccessEnabled = Boolean(
    quickAccessWebAllowed
    && chromeSettings.showActionDock
    && currentUser
    && canAccessRoute
    && currentRoute !== 'home'
    && currentRoute !== 'slideshow'
    && currentRoute !== 'koi-garden'
    && currentRoute !== 'brian-os'
    && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute)
  );

  const context = {
    language,
    hueEditorial,
    setLanguage,
    theme,
    apiKey,
    setApiKey,
    aiModel,
    setAiModel,
    aiProvider,
    setAiProviderState,
    providerConfigs,
    setProviderConfigs,
    aiSummary: getProviderSummary(),
    hasApiKey: Boolean(getProviderSummary().serverManaged || getProviderSummary().hasKey || apiKey.trim().length > 8),
    currentUser,
    authReady,
    setCurrentUser,
    setGlobalLoading,
    performanceMode,
    setPerformanceMode,
    resolvedPerformance,
    themeIntensity,
    setThemeIntensity,
    tileBorder,
    setTileBorder,
    indicatorMode,
    setIndicatorMode,
    appVisibility,
  };

  const activeDesignProfile = getActiveDesignProfile(currentRoute, selectedTool);

  useEffect(() => {
    if (!currentUser || !canAccessRoute || ['workspace', 'login', 'register', 'homeroom-portal'].includes(currentRoute)) return;
    const routeTitles = {
      'brian-os': ['BRIAN OS', 'BRIAN OS'],
      'koi-garden': ['Koi Garden', 'Vườn cá Koi'],
      'weekly-practice': ['Weekly Practice Studio','Luyện tập tiếng Anh'],
      home: ['Home', 'Trang chủ'], apps: ['Apps', 'Ứng dụng'], news: ['Newsroom', 'Đọc báo'],
      homeroom: ['Homeroom', 'Giáo viên chủ nhiệm'], library: ['Library', 'Thư viện'],
      'resource-library': ['Resource Library', 'Kho học liệu'], 'knowledge-hub': ['Smart Knowledge Library', 'Kho học liệu thông minh'],
      dashboard: ['Work Dashboard', 'Bảng điều hành'],
      'student-support': ['Student Support Center', 'Trung tâm Hỗ trợ Học sinh'],
      'early-warning': ['Early Warning & Learning Intervention', 'Cảnh báo sớm & Can thiệp học tập'],
      'assessment-core': ['Question Bank', 'Ngân hàng câu hỏi'],
      'work-hub': ['Department Channel', 'Kênh TTCM'], 
      'platform-readiness': ['Platform Readiness', 'Sẵn sàng nền tảng'],
      
      'cloud-operations': ['Cloud Operations', 'Vận hành nền'],
      
      'data-governance': ['Data Governance', 'Quản trị dữ liệu'],
      'production-hardening': ['Production Hardening', 'Sẵn sàng Production'],
      'app-vault': ['Hidden Apps Vault', 'Thư mục ứng dụng đã ẩn'],
       settings: ['Settings', 'Cài đặt'],
      admin: ['Admin', 'Quản trị'], resources: ['Resources', 'Tài nguyên'], contact: ['Contact', 'Liên hệ'], qa: ['System Health', 'Trạng thái hệ thống'], trash: ['Trash', 'Thùng rác'],
    };
    if (selectedTool?.slug) {
      const profile = getAppDesignProfile(selectedTool.slug);
      recordAppUsage(currentUser, {
        id: `tool:${selectedTool.slug}`, target: `#/tool/${selectedTool.slug}`,
        title: selectedTool.title || selectedTool.titleVi || selectedTool.slug,
        titleVi: selectedTool.titleVi || selectedTool.title || selectedTool.slug,
        icon: String(selectedTool.icon || selectedTool.title || 'AP').slice(0, 2).toUpperCase(), color: profile.accent, kind: 'tool',
      });
      return;
    }
    const pair = routeTitles[currentRoute] || [currentRoute, currentRoute];
    recordAppUsage(currentUser, {
      id: `route:${currentRoute}`, target: `#/${currentRoute}`, title: pair[0], titleVi: pair[1],
      icon: String(pair[0] || 'GO').slice(0, 2).toUpperCase(), color: activeDesignProfile.accent, kind: 'route',
    });
  }, [currentRoute, selectedTool?.slug, currentUser?.id, currentUser?.email, canAccessRoute]);

  // The student Creator Pass is a deliberately isolated, public, group-scoped
  // application. Never nest it in the authenticated Brian shell: global
  // overlays, floating docks and 16:9 layout transforms must not intercept
  // the student's click, pointer, keyboard or touch events.
  // All hooks above continue running in their original order.
  if (currentRoute === 'gallery-create') {
    return (
      <Suspense fallback={<div role="status" style={{padding:24}}>Opening Student Creator…</div>}>
        <GalleryCreatorGuestPage />
        <Footer language={language} />
      </Suspense>
    );
  }

  return (
    <GlobalDriveMusicProvider currentUser={currentUser} route={currentRoute}>
    <ChristmasDisplay.Provider value={christmas}>
      <Suspense fallback={null}><GlobalAccessibilityAnnouncer /></Suspense>
      <GlobalLegacyI18nBridge language={language} />
      <div
        className="app-shell metro-shell metro-clean-system"
        data-route={currentRoute}
        data-brian-os-active={currentRoute === "brian-os" && authReady && canAccessRoute ? "true" : undefined}
        data-page-flow={['home','brian-os','slideshow','board-live','classroom-join','homeroom-portal','quest-join','gallery-create'].includes(currentRoute)||publicMuseum ? 'specialized' : 'document'}
        data-hue-editorial={hueEditorial ? 'on' : undefined}
        data-hue-navigation={usesHueSite && (currentUser || hueEditorial) ? 'on' : undefined}
        data-christmas={christmas !== 'off' ? 'on' : undefined}
        data-tool={selectedTool?.slug || currentRoute}
        data-login-editorial={editorialLogin || undefined}
        data-login-scrapbook={loginScrapbookActive ? 'on' : undefined}
        data-assessment-scrapbook={assessmentScrapbookActive ? 'on' : undefined}
        data-performance={resolvedPerformance}
        data-intensity={themeIntensity}
        data-tile-border={tileBorder}
        data-windows-indicator={indicatorMode}
        data-app-version={APP_VERSION}
        data-burs="comfortable"
        data-quick-access-layout={quickAccessEnabled ? 'true' : 'false'}
        data-halloween-mobile-guest={currentRoute === 'home' && !currentUser ? 'true' : undefined}
        style={{
          '--active-app-accent': activeDesignProfile.accent,
          '--active-app-soft': activeDesignProfile.soft,
          '--active-app-ink': activeDesignProfile.ink,
        }}
      >
        {currentRoute === 'home' ? <div className="halloween-home-scene" aria-hidden="true" style={{ display: 'none' }} /> : null}
        {editorialLogin && <HueMasthead language={language} />}
        {!publicMuseum && !['homeroom-portal', 'classroom-join', 'board-live', 'slideshow', 'gallery-create'].includes(currentRoute) ? <div className="bes-top-chrome" inert={currentRoute === "brian-os" && authReady && canAccessRoute ? true : undefined} id={editorialLogin ? 'hue-site-navigation' : undefined}>
          {currentRoute !== 'quest-join' && <>
            <Suspense fallback={null}>
              <StatusMenuBar route={currentRoute} {...context} />
            </Suspense>
            <AppErrorBoundary compact scope="global-navigation" label={language === 'vi' ? 'thanh điều hướng' : 'navigation'}>
              <GlobalFlatNavigation ttcmPageAllowed={canAccessRoute && authReady} route={currentRoute} assessmentScrapbookActive={assessmentScrapbookActive} selectedTool={selectedTool} chromeSettings={chromeSettings} onLogout={handleLogout} {...context} />
            </AppErrorBoundary>
            {AdminObserverEntry && currentUser?.id && <Suspense fallback={null}><AdminObserverEntry key={currentUser.id} currentUser={currentUser} language={language} /></Suspense>}
          </>}
        </div> : null}

        {quickAccessEnabled && (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="quick-access-rail" label={language === 'vi' ? 'thanh truy cập nhanh' : 'quick access'}>
              <GlobalQuickAccessRail
                currentUser={currentUser}
                currentRoute={currentRoute}
                selectedTool={selectedTool}
                language={language}
                appVisibility={appVisibility}
              />
            </AppErrorBoundary>
          </Suspense>
        )}

        {currentUser && canAccessRoute && !['login', 'register', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute) && (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="command-palette" label={language === 'vi' ? 'tìm kiếm nhanh' : 'command palette'}>
              <GlobalCommandPalette
                language={language}
                currentUser={currentUser}
                currentRoute={currentRoute}
                selectedTool={selectedTool}
              />
            </AppErrorBoundary>
          </Suspense>
        )}

        <Suspense fallback={null}>
          <GlobalRuntimeGuard language={language} christmasActive={christmas !== 'off'} />
        </Suspense>
        {/* The login challenge must be mounted by the active app entrypoint, not a legacy account-center component. */}
        {currentUser?.provider === 'supabase' && String(currentUser?.role || '').toLowerCase() === 'admin' && (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="admin-mfa" label={language === 'vi' ? 'xác thực hai lớp' : 'two-factor authentication'}>
              <AdminMfaSecurity user={currentUser} route={currentRoute} language={language} />
            </AppErrorBoundary>
          </Suspense>
        )}
        {currentUser?.provider === 'supabase' ? (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="teacher-first-login-password" label="đổi mật khẩu lần đầu">
              <TeacherFirstLoginPasswordGate currentUser={currentUser} language={language} />
            </AppErrorBoundary>
          </Suspense>
        ) : null}
        {currentUser && canAccessRoute && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute) ? (
          <Suspense fallback={null}>
            <TransferInboxBanner currentUser={currentUser} route={currentRoute} selectedTool={selectedTool} language={language} />
          </Suspense>
        ) : null}
        {currentUser && selectedTool?.slug !== 'questatlas' && !['homeroom-portal', 'classroom-join', 'board-live', 'quest-join', 'slideshow'].includes(currentRoute) ? (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="shared-chatbot-drawer" label={language === 'vi' ? 'chatbot dùng chung' : 'shared chatbot'}>
              <SharedChatbotDrawer currentUser={currentUser} language={language} />
            </AppErrorBoundary>
          </Suspense>
        ) : null}

        {currentUser && canAccessRoute && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'board-live', 'quest-join', 'slideshow'].includes(currentRoute) ? (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="smart-bubble-dock" label="Smart Bubble Dock">
              <SmartBubbleDock currentUser={currentUser} language={language} />
            </AppErrorBoundary>
          </Suspense>
        ) : null}
        {currentUser && canAccessRoute && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute) ? (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="global-brian-focus" label="@augustverse Focus">
              <BrianFocus currentUser={currentUser} language={language} performance={resolvedPerformance} />
            </AppErrorBoundary>
            <AppErrorBoundary compact scope="global-brian-teaching-board" label="@augustverse Board">
              <BrianBoard currentUser={currentUser} language={language}/>
            </AppErrorBoundary>
            <AppErrorBoundary compact scope="global-brian-bomb-arena" label="@augustverse Bomb Arena">
              <BrianBombArena currentUser={currentUser} language={language}/>
            </AppErrorBoundary>
            <AppErrorBoundary compact scope="global-brian-family-feud" label="@augustverse Family Feud">
              <BrianFamilyFeud key={currentUser.id} currentUser={currentUser} language={language}/>
            </AppErrorBoundary>
            <AppErrorBoundary compact scope="global-brian-instant-tools" label="@augustverse Instant Tools">
              <BrianInstantTools key={currentUser.id} currentUser={currentUser} language={language}/>
            </AppErrorBoundary>
          </Suspense>
        ) : null}

        {currentUser && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute) ? (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="ttcm-approval-inbox" label={language === 'vi' ? 'duyệt quyền truy cập' : 'access approvals'}>
              <PermissionApprovalInbox currentUser={currentUser} language={language} />
            </AppErrorBoundary>
          </Suspense>
        ) : null}

        <main id="bes-main-content" tabIndex={-1} key={`${currentRoute}:${selectedTool?.slug || 'root'}`} className="wp8-page-stage wp8-door-page" data-route={currentRoute} onClickCapture={guardGuestHomeInteraction} onKeyDownCapture={guardGuestHomeInteraction} onSubmitCapture={guardGuestHomeInteraction} onChangeCapture={guardGuestHomeInteraction} onPasteCapture={guardGuestHomeInteraction} onBeforeInputCapture={guardGuestHomeInteraction}>
          <div className="bqa-content-safe-frame" data-quick-access-safe-frame={quickAccessEnabled ? 'true' : 'false'}>
          <Suspense fallback={<RouteFallback language={language} />}>
            {authReady && (currentRoute === 'not-found' || (usesHueSite && UNAVAILABLE_ROUTES.has(currentRoute) && canAccessRoute)) && (
              <UnavailableRoute language={language} currentUser={currentUser} missing={currentRoute === 'not-found'} />
            )}
            {currentRoute === 'home' && (!currentUser || visibilityReady) && <Home {...context} />}
            {currentRoute === 'gallery-create' && <GalleryCreatorGuestPage />}
            {authReady && currentRoute === 'brian-os' && canAccessRoute && <AppErrorBoundary scope="brian-os" label="BRIAN OS"><BrianOS key={currentUser.id} currentUser={currentUser} language={language} appVisibility={appVisibility} onLogout={handleLogout}/></AppErrorBoundary>}
            {authReady && currentRoute === 'koi-garden' && canAccessRoute && <AppErrorBoundary scope="koi-garden" label="Koi Garden"><KoiGarden key={currentUser.id} currentUser={currentUser} language={language} /></AppErrorBoundary>}
            {authReady && guestPreviewAllowed && currentRoute !== 'home' && <GuestPreview route={currentRoute} language={language} />}
            {currentRoute === 'home' && currentUser && !visibilityReady ? <div className="windows-loader-wrap"><div className="windows-loader-card">{language === 'vi' ? 'Đang đồng bộ danh sách ứng dụng…' : 'Syncing app visibility…'}</div></div> : null}
            {requiresAuth && currentUser && !canAccessRoute && visibilityReady && !museumLink && <AccessDenied language={language} currentUser={currentUser} route={currentRoute} selectedTool={selectedTool} temporarilyHidden={temporarilyHidden} />}
            {requiresAuth && currentUser && !visibilityReady ? <div className="windows-loader-wrap"><div className="windows-loader-card">{language === 'vi' ? 'Đang đồng bộ danh sách ứng dụng…' : 'Syncing app visibility…'}</div></div> : null}
            {import.meta.env.VITE_WORKSPACE_EXPORT_BRIDGE_ENABLED === 'true' && authReady && currentUser && canAccessRoute && hasRouteAccess(currentUser,'workspace') && visibilityReady && !isAppHiddenForUser(appVisibility.snapshot,currentUser,'route:workspace') && ['dashboard','homeroom','attendance','work-hub','assessment-core','tool'].includes(currentRoute) && <AppErrorBoundary compact scope="workspace-export-intake" label="Workspace"><WorkspaceExportEntry key={currentUser.id||currentUser.email} currentUser={currentUser} route={currentRoute} tool={selectedTool?.slug} language={language}/></AppErrorBoundary>}
            {canAccessRoute && currentRoute === 'apps' && currentUser && (
              <AppErrorBoundary scope="apps-launcher" label={language === 'vi' ? 'trang Ứng dụng' : 'Apps page'}>
                <WebApps apps={accessibleApps} {...context} />
              </AppErrorBoundary>
            )}
            {authReady && canAccessRoute && currentRoute === 'weekly-practice' && currentUser && <AppErrorBoundary scope="weekly-practice-studio" label="Weekly Practice Studio"><WeeklyPracticePage key={currentUser.id||currentUser.email} {...context}/></AppErrorBoundary>}
            {canAccessRoute && currentRoute === 'news' && currentUser && <NewsReader {...context} />}
            {canAccessRoute && currentRoute === 'tools' && currentUser && <SpecialTools tools={accessibleTools} {...context} />}
            {canAccessRoute && currentRoute === 'homeroom' && currentUser && <HomeroomWorkspace {...context} />}
            {canAccessRoute && currentRoute === 'attendance' && currentUser && <AttendanceWorkspace {...context} />}
            {currentRoute === 'homeroom-portal' && <HomeroomPortal {...context} />}
            {currentRoute === 'classroom-join' && <ClassroomJoin />}
            {currentRoute === 'board-live' && <BoardLiveJoin />}
            {currentRoute === 'slideshow' && <PhotoSlideshow {...context} />}
            {currentRoute === 'quest-join' && <QuestJoin />}
            {currentRoute === 'resources' && <Resources items={RESOURCE_ITEMS} {...context} />}
            {canAccessRoute && currentRoute === 'library' && currentUser && <Library {...context} />}
            {canAccessRoute && currentRoute === 'resource-library' && currentUser && <ResourceLibrary {...context} />}
            {canAccessRoute && currentRoute === 'knowledge-hub' && currentUser && <KnowledgeHub {...context} />}
            {authReady && canAccessRoute && currentRoute === 'workspace' && currentUser && <AppErrorBoundary scope="workspace-studio" label="Workspace Studio"><WorkspaceStudio key={currentUser.id||currentUser.email} {...context}/></AppErrorBoundary>}
            {canAccessRoute && currentRoute === 'dashboard' && currentUser && <WorkDashboard {...context} thptPracticeAllowed={Boolean(allTools.find(item => item.slug === 'thpt-practice-hub' && visibleForCurrentUser(item) && hasRouteAccess(currentUser, 'tool', item)))} />}
            {authReady && canAccessRoute && currentRoute === 'work-hub' && currentUser && <div id="ttcm-app-host" className="ttcm-app-host" />}
            {canAccessRoute && currentRoute === 'student-support' && currentUser && <StudentSupportCenter {...context} />}
            {authReady && canAccessRoute && currentRoute === 'early-warning' && currentUser && <AppErrorBoundary scope="early-warning" label="Cảnh báo sớm & Can thiệp"><EarlyWarningPage key={currentUser.id||currentUser.email} {...context}/></AppErrorBoundary>}
            {canAccessRoute && currentRoute === 'assessment-core' && currentUser && (
              <AppErrorBoundary scope="question-bank" label={language === 'vi' ? 'Ngân hàng câu hỏi' : 'Question Bank'}>
                <QuestionBank {...context} />
              </AppErrorBoundary>
            )}
            {currentRoute === 'qb-practice' && <QuestionBankPractice />}
            {canAccessRoute && currentRoute === 'platform-readiness' && currentUser && <PlatformReadiness {...context} />}
            {canAccessRoute && currentRoute === 'cloud-operations' && currentUser && <CloudOperations {...context} />}
            {canAccessRoute && currentRoute === 'data-governance' && currentUser && <DataGovernance {...context} />}
            {canAccessRoute && currentRoute === 'production-hardening' && currentUser && <ProductionHardening {...context} />}
            {canAccessRoute && currentRoute === 'app-vault' && currentUser && <HiddenAppsVault {...context} />}
            {canAccessRoute && currentRoute === 'qa' && currentUser && <SystemHealthCenter {...context} />}
            {canAccessRoute && currentRoute === 'trash' && currentUser && <TrashCenter {...context} />}
            {currentRoute === 'contact' && <Contact {...context} />}
            {canAccessRoute && currentRoute === 'settings' && currentUser && <Settings {...context} />}
            {currentRoute === 'login' && mainGuestBlocked && !authReady && <RouteFallback language={language} />}
            {currentRoute === 'login' && (!mainGuestBlocked || authReady) && <AuthPage editorial={editorialLogin} scrapbookActive={loginScrapbookActive} mode="login" onLogin={(u) => { setCurrentUser(u); window.location.hash = `#/${getFirstAllowedRoute(u)}`; }} {...context} />}
            {currentRoute === 'register' && <AuthPage mode="register" editorial={editorialLogin} onLogin={(u) => { if (u) { setCurrentUser(u); window.location.hash = `#/${getFirstAllowedRoute(u)}`; } }} {...context} />}
            {canAccessRoute && currentRoute === 'admin' && currentUser && <AdminPage {...context} />}
            {currentRoute === 'setup' && <SupabaseSetup {...context} />}
            {authReady && publicMuseum && <ToolPage tool={selectedTool} {...context} publicReadOnly />}
            {authReady && currentUser && museumLink && !canAccessRoute && <ToolPage tool={selectedTool} {...context} publicReadOnly />}
            {canAccessRoute && currentRoute === 'tool' && currentUser && <ToolPage tool={selectedTool} {...context} />}
          </Suspense>
          </div>
        </main>

        {authDialog && !currentUser && currentRoute === 'home' && <Suspense fallback={null}>
          <CinematicAuthDialog mode={authDialog.mode} language={language}
            onModeChange={mode => setAuthDialog(previous => previous ? {...previous, mode} : null)}
            onClose={() => setAuthDialog(null)}
            onLogin={user => { if (user && user.approved !== false) setCurrentUser(user); }}
            onBeforeGoogle={() => { try { sessionStorage.setItem(AUTH_DIALOG_RETURN_KEY, JSON.stringify({target: authDialog.target, at: Date.now()})); } catch {} }}
            onGoogleFailure={() => { try { sessionStorage.removeItem(AUTH_DIALOG_RETURN_KEY); } catch {} }}
          />
        </Suspense>}

        {guestHomeNotice && !currentUser && currentRoute === 'home' && (
          <div className="brian-guest-lock-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget) setGuestHomeNotice(false); }}>
            <section className="brian-guest-lock-dialog" role="dialog" aria-modal="true" aria-labelledby="guest-home-notice-title">
              <h2 id="guest-home-notice-title">{language === 'vi' ? 'Chế độ xem trước' : 'Preview mode'}</h2>
              <p>{language === 'vi' ? 'Bạn có thể xem và cuộn nội dung. Vui lòng đăng nhập để sử dụng các chức năng của @augustverse.' : 'You can browse and scroll the content. Sign in to use @augustverse features.'}</p>
              <div className="brian-guest-lock-dialog__actions">
                <button type="button" onClick={() => setGuestHomeNotice(false)}>{language === 'vi' ? 'Tiếp tục xem' : 'Keep browsing'}</button>
                <a href="#/login" onClick={() => setGuestHomeNotice(false)}>{language === 'vi' ? 'Đăng nhập' : 'Sign in'}</a>
              </div>
            </section>
          </div>
        )}

        {currentUser && canAccessRoute && !['login', 'register', 'homeroom-portal', 'classroom-join', 'quest-join', 'slideshow'].includes(currentRoute) && (
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="global-autosave" label={language === 'vi' ? 'tự lưu' : 'autosave'}>
              <GlobalAutosave route={currentRoute} selectedTool={selectedTool} currentUser={currentUser} language={language} />
            </AppErrorBoundary>
          </Suspense>
        )}
        {currentUser && canAccessRoute && !['login', 'register', 'setup', 'homeroom-portal', 'classroom-join', 'dashboard', 'slideshow'].includes(currentRoute) ? <>
          <Suspense fallback={null}>
            <AppErrorBoundary compact scope="content-transfer" label={language === 'vi' ? 'gửi nội dung' : 'content transfer'}>
              <ContentTransferHub currentUser={currentUser} currentRoute={currentRoute} selectedTool={selectedTool} language={language} accent={activeDesignProfile.accent} appVisibility={appVisibility} />
            </AppErrorBoundary>
          </Suspense>
          <Suspense fallback={null}>
            <SyncQueueIndicator currentUser={currentUser} language={language} externalLauncher />
          </Suspense>
        </> : null}
        <Footer language={language} home={currentRoute === 'home'} interactive={Boolean(currentUser) && !['login','register','setup','auth'].includes(currentRoute)} routeKey={`${currentRoute}:${selectedTool?.slug || 'root'}`} />
      </div>
      {bosOverlay.state.present && brianOSShortcutAllowed && <Suspense fallback={null}>
        <BrianOSOverlay key={currentUser.id} state={bosOverlay.state} onClose={bosOverlay.close} onClosed={bosOverlay.finish}
          currentUser={currentUser} language={language} appVisibility={appVisibility} onLogout={handleLogout}/>
      </Suspense>}
    </ChristmasDisplay.Provider>
    </GlobalDriveMusicProvider>
  );
}

function RouteNotice({ title, description, children, loading = false }) {
  return (
    <div className="page narrow">
      <section className="metro-panel empty-state hue-route-notice" data-hue-surface="route-notice" role={loading ? 'status' : undefined}>
        <h1>{title}</h1>
        {description && <p>{description}</p>}
        {children}
      </section>
    </div>
  );
}

function RouteFallback({ language }) {
  return <RouteNotice title={language === 'vi' ? 'Đang mở trang...' : 'Opening page...'} loading />;
}

function UnavailableRoute({ language, currentUser, missing }) {
  const vi = language === 'vi';
  const title = missing
    ? (vi ? 'Không tìm thấy trang' : 'Page not found')
    : (vi ? 'Mục này hiện không khả dụng' : 'This area is currently unavailable');

  return (
    <RouteNotice title={title} description={vi ? 'Mở một mục khả dụng để tiếp tục.' : 'Open an available area to continue.'}>
      <a className="hue-route-notice-action" href={`#/${getFirstAllowedRoute(currentUser)}`}>
        {vi ? 'Về mục khả dụng' : 'Go to an available area'}
      </a>
    </RouteNotice>
  );
}

function AccessDenied({ language, currentUser, route, selectedTool, temporarilyHidden = false }) {
  const fallback = getFirstAllowedRoute(currentUser);
  const permissionId = route === 'tool' && selectedTool?.slug ? `tool:${selectedTool.slug}` : getRoutePermissionId(route);
  const requestItem = selectedTool || getPermissionItem(permissionId);
  if (temporarilyHidden) {
    return (
      <section className="temporary-hidden-access">
        <span aria-hidden="true">▣</span>
        <h1>{language === 'vi' ? 'Ứng dụng đang tạm ẩn' : 'This app is temporarily hidden'}</h1>
        <p>{language === 'vi' ? 'Admin đã tạm ẩn ứng dụng này vì hiện chưa được sử dụng. Ứng dụng cũng không xuất hiện trong Launcher, thanh điều hướng hoặc tìm kiếm nhanh của giáo viên.' : 'Admin has temporarily hidden this unused app. It is also removed from the teacher launcher, navigation and quick search.'}</p>
        <button onClick={() => { window.location.hash = '#/apps'; }}>{language === 'vi' ? 'Quay lại Ứng dụng' : 'Back to Apps'}</button>
      </section>
    );
  }
  return (
    <RouteNotice title={language === 'vi' ? 'Chưa được cấp quyền' : 'Permission required'}
      description={language === 'vi' ? 'Tài khoản của bạn chưa được admin cấp quyền truy cập mục này.' : 'Your account has not been granted access to this area by an admin.'}>
        <div className="access-denied-actions">
          {permissionId ? (
            <PermissionRequestButton
              currentUser={currentUser}
              permissionId={permissionId}
              item={requestItem}
              language={language}
              className="secondary request-access-btn"
            />
          ) : null}
          <button className="primary" onClick={() => (window.location.hash = `#/${fallback}`)}>
            {language === 'vi' ? 'Về mục được cấp quyền' : 'Go to allowed area'}
          </button>
        </div>
    </RouteNotice>
  );
}

// Deliberately disabled until the dedicated sandbox deployment and integration
// checks are complete. Do not grant the simulated account production Admin.
const SandboxEntry = import.meta.env.VITE_ADMIN_SANDBOX_ENABLED === 'true'
  ? lazy(() => import('./sandbox/SandboxEntry.jsx'))
  : null;

createRoot(document.getElementById('root')).render(
  <AppErrorBoundary scope="application-root">
    {SandboxEntry ? <Suspense fallback={<RouteFallback language="vi" />}><SandboxEntry><App /></SandboxEntry></Suspense> : <App />}
  </AppErrorBoundary>,
);

