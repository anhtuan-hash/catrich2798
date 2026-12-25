import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';
import React, { useEffect } from 'react';
import Navigation from './GlobalCompactNavigation.jsx';
import MobileAppShell from './mobile/MobileAppShell.jsx';
import usePresentationMode from '../hooks/usePresentationMode.js';
import {useHalloweenHomeTheme} from '../utils/halloweenHomeTheme.js';
import { usePresentedNovemberTheme } from '../features/christmas/presentation.js';
import { useDashboardScrapbookTheme } from '../utils/dashboardScrapbookTheme.js';
import { useAppsScrapbookScope } from '../utils/appsScrapbookTheme.js';
import { useAttendanceScrapbookScope } from '../utils/attendanceScrapbookTheme.js';
import { useGradebookScrapbookScope } from '../utils/gradebookScrapbookTheme.js';
import { writePresentationOverride } from '../device/presentationMode.js';
import GlobalWindowsPhone8Loading from './GlobalWindowsPhone8Loading.jsx';
import GlobalPageLaunchEffect from './GlobalPageLaunchEffect.jsx';
import GlobalWindows8Experience from './GlobalWindows8Experience.jsx';
import GlobalEditorialBriefBar from './GlobalEditorialBriefBar.jsx';
import GlobalPinnedNavigationHub from './GlobalPinnedNavigationHub.jsx';
import {installHeaderStability} from '../features/fluid-motion/headerStabilityController.mjs';
import {excludedRoute as excludedMotionRoute} from '../features/fluid-motion/gestureController.mjs';
import GlobalNativeTextScaleReset from './GlobalNativeTextScaleReset.jsx';
import GlobalGuestNavigationHub from './GlobalGuestNavigationHub.jsx';
import GlobalUserProfileSettingsBridge from './GlobalUserProfileSettingsBridge.jsx';
import GlobalUserProfilePreviewGuard from './GlobalUserProfilePreviewGuard.jsx';
import GlobalSettingsAdminBridge from './GlobalSettingsAdminBridge.jsx';
import GlobalFontSettingsBridge from './GlobalFontSettingsBridge.jsx';
import GlobalSubtitleSettingsBridge from './GlobalSubtitleSettingsBridge.jsx';
import GlobalHeroGovernance from './GlobalHeroGovernance.jsx';
import GlobalAiWebsiteLauncher from './GlobalAiWebsiteLauncher.jsx';
import GlobalDashboardNavigationTab from './GlobalDashboardNavigationTab.jsx';
import GlobalTimetableNavigationTab from './GlobalTimetableNavigationTab.jsx';
import GlobalHomeroomNavigationTab from './GlobalHomeroomNavigationTab.jsx';
import GlobalGradebookNavigationTab from './GlobalGradebookNavigationTab.jsx';
import GlobalLessonCheckNavigationTab from './GlobalLessonCheckNavigationTab.jsx';
import GlobalReportsNavigationTab from './GlobalReportsNavigationTab.jsx';
import GlobalTtcmNavigationTab from './GlobalTtcmNavigationTab.jsx';
import GlobalTtcmMobileAdapter from './GlobalTtcmMobileAdapter.jsx';
import GlobalAttendanceNavigationTab from './GlobalAttendanceReadOnlyNavigationTab.jsx';
import GlobalAttendanceAdminPersistenceBridge from './GlobalAttendanceAdminPersistenceBridge.jsx';
import GlobalEnglishHubBrand from './GlobalEnglishHubBrand.jsx';
import GlobalWeeklyPracticeBridge from './GlobalWeeklyPracticeBridge.jsx';
import GlobalEditorialAuthorityRuntime from './GlobalEditorialAuthorityRuntime.jsx';
import GlobalNavigationSharedFit from './GlobalNavigationSharedFit.jsx';

// Shared utilities. Motion Library v2 owns general motion. Metro Sweep remains
// owned by GlobalPageLaunchEffect for compositor-only Windows 8 app launching.
import './GlobalGoogleMaterialOverride.css';
import './GlobalCommandPaletteGoogle.css';
import './GlobalCommandPaletteFocusFix.css';
import './GlobalNewsAndroidGoogle.css';
import './GlobalNewsDrawerScroll.css';
import './GlobalTextLabGoogleLarge.css';
import './GlobalAutosaveGoogle.css';
import './GlobalWorkScheduleModern.css';
import './GlobalScrollPerformance.css';
import './GlobalCriticalJankGuard.css';
import './GlobalNotificationCenterRemoval.css';
import './GlobalWindowsPhone8Loading.css';
import './GlobalNotificationCenterFinalRemoval.css';
import './GlobalHomeSparkleButton.css';
import './homeroom/HomeroomCompactDensity.css';
import '../styles/GlobalLayout16x9Authority.css';
import './GlobalNavigationPastelPalette.css';
import './DashboardTopChromeMockup.css';
// Desktop primary destinations only: uniform text-only pastel pills.
import './GlobalNavigationTextOnlyCompact.css';
import './GlobalNavigationUtilityIcons.css';
import './HalloweenNavigationSkin.css';
import './HalloweenNavigationRefinement.css';
import '../features/dashboard-scrapbook/dashboard-scrapbook.css';
import '../features/apps-scrapbook/apps-scrapbook.css';
import '../features/attendance-scrapbook/attendance-scrapbook.css';
import '../features/gradebook-scrapbook/gradebook-scrapbook.css';

export default function GlobalFlatNavigation(props) {
  const presentation = usePresentationMode();
  const seasonalHome = useHalloweenHomeTheme();
  const november = usePresentedNovemberTheme();
  const scrapbook = useDashboardScrapbookTheme();
  useAppsScrapbookScope(props.route);
  useAttendanceScrapbookScope(props.route);
  useGradebookScrapbookScope(props.route, props.selectedTool?.slug);
  useEffect(() => {
    const root = document.documentElement;
    const shell = document.querySelector('.app-shell');
    const active = scrapbook.enabled && props.route === 'dashboard';
    root.dataset.dashboardScrapbook = active ? 'on' : 'off';
    if (shell) shell.dataset.dashboardScrapbook = active ? 'on' : 'off';
    return () => {
      delete root.dataset.dashboardScrapbook;
      if (shell) delete shell.dataset.dashboardScrapbook;
    };
  }, [scrapbook.enabled, props.route]);
  useEffect(() => {
    const root = document.documentElement;
    const shell = document.querySelector('.app-shell');
    const active = november.enabled && props.route === 'home';
    root.dataset.novemberHome = active ? 'on' : 'off';
    if (shell) shell.dataset.novemberHome = active ? 'on' : 'off';
    return () => { delete root.dataset.novemberHome; if (shell) delete shell.dataset.novemberHome; };
  }, [november.enabled, props.route]);
  useEffect(() => {
    const root = document.documentElement;
    const shell = document.querySelector('.app-shell');
    const active = Boolean(seasonalHome.enabled && !props.assessmentScrapbookActive);
    root.dataset.halloweenHomeV4 = active ? 'on' : 'off';
    if (shell) shell.dataset.halloweenHomeV4 = active ? 'on' : 'off';
    return () => {
      delete root.dataset.halloweenHomeV4;
      if (shell) delete shell.dataset.halloweenHomeV4;
    };
  }, [seasonalHome.enabled, props.assessmentScrapbookActive]);
  const mobile = presentation.presentationMode === 'mobile';
  const forcedMobile = mobile && presentation.override === 'mobile' && presentation.deviceClass !== 'phone';
  const returnLabel = props.language === 'en' ? 'Desktop' : 'Máy tính';
  const returnAria = props.language === 'en' ? 'Return to desktop layout' : 'Trở về giao diện máy tính';

  useEffect(() => {
    const root = document.documentElement;
    const shell = document.querySelector('.app-shell');
    root.dataset.presentationMode = presentation.presentationMode;
    root.dataset.deviceClass = presentation.deviceClass;
    root.dataset.deviceOrientation = presentation.orientation;
    if (presentation.override) root.dataset.presentationOverride = presentation.override;
    else delete root.dataset.presentationOverride;
    root.classList.toggle('bes-mobile-shell-active', mobile);
    if (shell) {
      shell.dataset.presentation = presentation.presentationMode;
      shell.dataset.deviceClass = presentation.deviceClass;
      shell.dataset.orientation = presentation.orientation;
      if (presentation.override) shell.dataset.presentationOverride = presentation.override;
      else delete shell.dataset.presentationOverride;
    }

    return () => {
      root.classList.remove('bes-mobile-shell-active');
      delete root.dataset.presentationMode;
      delete root.dataset.deviceClass;
      delete root.dataset.deviceOrientation;
      delete root.dataset.presentationOverride;
      if (shell) {
        delete shell.dataset.presentation;
        delete shell.dataset.deviceClass;
        delete shell.dataset.orientation;
        delete shell.dataset.presentationOverride;
      }
    };
  }, [presentation.presentationMode, presentation.deviceClass, presentation.orientation, presentation.override, mobile]);

  useEffect(() => {
    if(props.currentUser&&!excludedMotionRoute(props.route))return installHeaderStability({route:props.route});
    const chrome = document.querySelector('.app-shell > .bes-top-chrome');
    if (!chrome) return undefined;

    const ownedProperties = ['position', 'top', 'right', 'bottom', 'left', 'inset', 'transform', 'translate', 'width', 'max-width', 'margin', 'z-index', 'overflow'];
    if (props.route === 'dashboard') {
      chrome.dataset.dashboardStaticChrome = 'true';
      chrome.style.setProperty('position', props.currentUser ? 'sticky' : 'relative', 'important');
      chrome.style.setProperty('top', props.currentUser ? '0px' : 'auto', 'important');
      chrome.style.setProperty('right', 'auto', 'important');
      chrome.style.setProperty('bottom', 'auto', 'important');
      chrome.style.setProperty('left', 'auto', 'important');
      chrome.style.setProperty('inset', props.currentUser ? '0px auto auto' : 'auto', 'important');
      chrome.style.setProperty('transform', 'none', 'important');
      chrome.style.setProperty('translate', 'none', 'important');
      chrome.style.setProperty('width', 'var(--dashboard-nav-width, var(--dashboard-shell-width))', 'important');
      chrome.style.setProperty('max-width', 'var(--dashboard-nav-max-width, 1520px)', 'important');
      chrome.style.setProperty('margin', 'var(--dashboard-nav-margin, 8px auto 0)', 'important');
      chrome.style.setProperty('z-index', props.currentUser ? '1600' : '120', 'important');
      chrome.style.setProperty('overflow', 'visible', 'important');
    } else if (chrome.dataset.dashboardStaticChrome === 'true') {
      delete chrome.dataset.dashboardStaticChrome;
      ownedProperties.forEach((property) => chrome.style.removeProperty(property));
    }

    return () => {
      if (chrome.dataset.dashboardStaticChrome === 'true') {
        delete chrome.dataset.dashboardStaticChrome;
        ownedProperties.forEach((property) => chrome.style.removeProperty(property));
      }
    };
  }, [props.route, Boolean(props.currentUser), mobile]);

  return (
    <>
      <GlobalNativeTextScaleReset />
      {mobile ? <MobileAppShell {...props} /> : <Navigation {...props} />}
      {forcedMobile ? (
        <button
          type="button"
          className="bes-mobile-desktop-return"
          onClick={() => writePresentationOverride(null)}
          aria-label={returnAria}
          title={returnAria}
        >
          <span aria-hidden="true">▣</span>
          <strong>{returnLabel}</strong>
        </button>
      ) : null}

      {!mobile && props.route !== 'dashboard' && (!props.currentUser||excludedMotionRoute(props.route)) ? <GlobalPinnedNavigationHub route={props.route} /> : null}
      <GlobalPageLaunchEffect route={props.route} />
      <GlobalWindows8Experience route={props.route} />
      <GlobalWindowsPhone8Loading />
      {!mobile && props.chromeSettings?.showNewswire !== false ? <GlobalEditorialBriefBar route={props.route} language={props.language} currentUser={props.currentUser} /> : null}
      <GlobalGuestNavigationHub route={props.route} language={props.language} currentUser={props.currentUser} selectedTool={props.selectedTool} mobile={mobile} />
      <GlobalWeeklyPracticeBridge route={props.route} language={props.language} currentUser={props.currentUser} />
      <GlobalHeroGovernance route={props.route} />
      <GlobalUserProfileSettingsBridge {...props} />
      <GlobalUserProfilePreviewGuard route={props.route} />
      <GlobalSettingsAdminBridge {...props} />
      <GlobalFontSettingsBridge {...props} />
      <GlobalSubtitleSettingsBridge {...props} />
      {!mobile ? <GlobalAiWebsiteLauncher {...props} /> : null}

      <GlobalDashboardNavigationTab {...props} />
      <GlobalTimetableNavigationTab {...props} mobile={mobile} />
      <GlobalHomeroomNavigationTab {...props} />
      <GlobalGradebookNavigationTab {...props} />
      <GlobalLessonCheckNavigationTab {...props} />
      <GlobalReportsNavigationTab {...props} />
      <GlobalTtcmNavigationTab {...props} />
      <GlobalTtcmMobileAdapter />
      {!mainSiteModulesDisabled && props.route !== 'attendance' ? <GlobalAttendanceNavigationTab {...props} /> : null}
      {!mainSiteModulesDisabled && <GlobalAttendanceAdminPersistenceBridge {...props} />}
      {!mobile ? <GlobalEnglishHubBrand /> : null}
      <GlobalEditorialAuthorityRuntime />
      <GlobalNavigationSharedFit route={props.route} mobile={mobile} />
    </>
  );
}
