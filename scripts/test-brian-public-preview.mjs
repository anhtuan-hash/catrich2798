import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  GUEST_PREVIEW_ROUTES, GUEST_PREVIEW_TOOLS,
  GUEST_LOCKED_ROUTES, GUEST_LOCKED_TOOLS,
  isGuestPreviewRoute, isGuestLockedRoute,
} from '../src/utils/guestPreviewPolicy.js';

const root = new URL('../', import.meta.url);
const read = (path) => readFileSync(new URL(path, root), 'utf8');
const app = read('src/main.jsx');
const entrypoint = read('src/pages/GuestPreview.jsx');
const page = read('src/pages/GuestFullPages.jsx');
const appsPage = read('src/pages/WebAppsRedesign.jsx');
const pageStyle = read('src/pages/GuestFullPages.css');
const nav = read('src/components/GlobalGuestNavigationHub.jsx');
const shell = read('src/components/GlobalFlatNavigation.jsx');
const spec = read('docs/BRIAN_PUBLIC_PREVIEW_MODE.md');

assert.deepEqual([...GUEST_PREVIEW_ROUTES], ['home', 'apps', 'dashboard', 'attendance']);
assert.deepEqual([...GUEST_PREVIEW_TOOLS], ['lesson-check-studio']);
assert.deepEqual([...GUEST_LOCKED_ROUTES], ['homeroom']);
assert.deepEqual([...GUEST_LOCKED_TOOLS], ['gradebook-studio']);
for (const route of GUEST_PREVIEW_ROUTES) assert.equal(isGuestPreviewRoute(route), true);
assert.equal(isGuestPreviewRoute('tool', { slug: 'lesson-check-studio' }), true);
assert.equal(isGuestPreviewRoute('tool', { slug: 'gradebook-studio' }), false);
assert.equal(isGuestPreviewRoute('tool'), false);
assert.equal(isGuestPreviewRoute('homeroom'), false);
assert.equal(isGuestLockedRoute('homeroom'), true);
assert.equal(isGuestLockedRoute('tool', { slug: 'gradebook-studio' }), true);
assert.equal(isGuestLockedRoute('dashboard'), false);
assert.equal(isGuestLockedRoute('tool', { slug: 'lesson-check-studio' }), false);

assert.match(app, /authReady && requiresAuth && !currentUser && !guestPreviewAllowed/);
assert.match(app, /guestPreviewAllowed && currentRoute !== 'home' && <GuestPreview/);
assert.match(app, /currentRoute === 'dashboard' && currentUser && <WorkDashboard/);
assert.match(app, /currentRoute === 'attendance' && currentUser && <AttendanceWorkspace/);
assert.match(app, /currentRoute === 'tool' && currentUser && <ToolPage/);
assert.match(app, /currentRoute === 'homeroom' && currentUser && <HomeroomWorkspace/);
assert.match(app, /onClickCapture=\{guardGuestHomeInteraction\}/);
assert.match(app, /onKeyDownCapture=\{guardGuestHomeInteraction\}/);
assert.match(app, /onSubmitCapture=\{guardGuestHomeInteraction\}/);

assert.match(nav, /id: 'homeroom'[^\n]*locked: true/);
assert.match(nav, /id: 'gradebook'[^\n]*locked: true/);
assert.match(nav, /id: 'assessment'[^\n]*lesson-check-studio/);
assert.match(nav, /id: 'attendance'[^\n]*#\/attendance/);
assert.match(nav, /aria-modal="true"/);
assert.match(shell, /<GlobalGuestNavigationHub[^\n]*mobile=\{mobile\}/);

assert.match(entrypoint, /GuestFullPages\.jsx/);
assert.match(page, /data-real-public-data=\{section!==\'attendance\'/);
assert.match(page, /<WebAppsRedesign/);
assert.match(page, /<DashboardWorkPlanner/);
assert.match(page, /<DashboardNewsHub/);
assert.match(page, /GuestAssessment/);
assert.match(page, /GuestAttendance/);
assert.match(page, /\.from\('bes_guest_preview_entries'\)/);
assert.match(appsPage, /publicReadonly \? group\.items : group\.items\.slice\(0, 4\)/);
assert.match(appsPage, /data-public-readonly-apps/);
// Regression: guest Apps mounts WebAppsRedesign directly, not AndroidDrawer.
// It MUST own all the visual layers used by the authenticated route.
for (const cssFile of [
  'apps-permission-request-material.css',
  'apps-list-view.css',
  'apps-performance-recovery.css',
  'apps-google-material-list-v2.css',
  'apps-editorial-five-column-v8.css',
  'apps-grid-5x4-scroll.css',
]) {
  assert.ok(appsPage.includes(`import '../styles/${cssFile}';`), `Missing shared Apps CSS: ${cssFile}`);
}
const editorialCss = read('src/styles/apps-editorial-five-column-v8.css');
assert.match(editorialCss, /\.editorial-apps-hero/);
assert.match(editorialCss, /\.editorial-app-card-icon svg/);
const authAppsEntry = read('src/pages/WebAppsAndroidDrawer.jsx');
assert.match(authAppsEntry, /WebAppsRedesign/);
assert.match(page, /onClickCapture=\{inertAction\}/);
assert.match(page, /onDragStartCapture=\{inertAction\}/);
assert.doesNotMatch(page, /onWheelCapture|onTouchMoveCapture|onScrollCapture/);
assert.match(pageStyle, /overflow:visible!important/);
assert.match(page, /\.from\('bes_guest_preview_feed'\)/);
assert.match(page, /\.from\('custom_game_platforms'\)/);
assert.match(page, /\.eq\('status','approved'\)/);
assert.doesNotMatch(page, /\.from\('(?:lesson_check_activities|work_hub_items|bes_extra_attendance_sessions)'\)/);
assert.doesNotMatch(page, /\b(?:XMLHttpRequest|localStorage|sessionStorage)\b/);
assert.doesNotMatch(page, /<iframe|<form|<input|<textarea|<select/);
assert.match(page, /PRIVATE_TOOLS/);
assert.match(page, /'gradebook-studio'/);
const navCss = read('src/components/GlobalGuestNavigationHub.css');
assert.match(navCss, /\[data-guest-destination="apps"\] \{ order: 20 !important; \}/);
assert.match(navCss, /\.brian-nav__primary:has\(> \[data-guest-destination\]\) > button:first-child \{ order: -10 !important; \}/);

assert.match(page, /room_label,time_label,periods,difficulty,duration_minutes/);
assert.match(page, /start_time,end_time,refreshed_at/);
assert.doesNotMatch(page, /function GuestScheduleArchive/);
assert.match(page, /function GuestDashboard/);
assert.match(page, /title:item.title/);
assert.match(page, /date:item.start_time/);
assert.match(page, /schedule_end_at:item.end_time/);
assert.match(page, /schedule_location:item.room_label/);
assert.doesNotMatch(page, /GuestScheduleArchive|Toàn bộ lịch làm việc chi tiết|LỊCH LÀM VIỆC THỰC TẾ/);
assert.doesNotMatch(page, /countWeight:/);
assert.doesNotMatch(page, /title:\(Number\(item.total_count\)/);
assert.doesNotMatch(page, /entries\.flatMap\(item=>/);
assert.match(page, /brian-guest-full__extended-report/);
// Guest Attendance shows a complete app, but its data stays fixed and private.
assert.match(page, /<GuestAttendanceStudio language=\{language\}\/>/);
assert.match(page, /section !== 'attendance' && <PublicPreviewBanner/);
assert.match(page, /data-demo-only=\{section==='attendance'/);
const guestStudio = read('src/components/GuestAttendanceStudio.jsx');
const studioCss = read('src/components/GuestAttendanceStudio.css');
for (const cls of ['10.5','11.1','11.3','12.2']) {
  assert.ok(guestStudio.includes("'" + cls + "'"), "Missing dotted class " + cls);
}
assert.doesNotMatch(guestStudio, /\b(?:10A1|11A3|12A2|11A1)\b/);
for (const part of ['CalendarPanel','TodaySessions','QuickAttendance','AttendanceHistory','AttendanceReports']) {
  assert.match(guestStudio,new RegExp('function ' + part));
}
assert.match(guestStudio,/data-guest-attendance-studio="true"/);
assert.match(guestStudio,/data-sample-fixture="true"/);
assert.match(studioCss,/\.gas-primary-grid/);
assert.match(studioCss,/\.gas-secondary-grid/);
assert.match(studioCss,/@media \(max-width:600px\)/);
assert.doesNotMatch(guestStudio, /\b(?:supabase|fetch\(|axios|XMLHttpRequest|localStorage|sessionStorage)\b/);
assert.doesNotMatch(guestStudio, /<button|<input|<select|<textarea|onClick=|onChange=/);
assert.doesNotMatch(guestStudio, />[^<]*(?:dữ liệu mô phỏng|dữ liệu mẫu|sample data)[^<]*</i);
assert.match(page, /if\(section==='attendance'\)/);
assert.doesNotMatch(page, /bes_guest_attendance_schedule|GuestAttendanceRealCalendar/);
assert.doesNotMatch(page, /function GuestScheduleArchive|<GuestScheduleArchive/);
assert.match(page, /section==='dashboard'\?<GuestDashboard/);

assert.match(read('src/components/DashboardWorkPlanner.jsx'), /countWeight/);
assert.match(pageStyle, /brian-guest-full__activity-grid \{ display:grid !important/);
assert.match(pageStyle, /brian-guest-full__calendar-archive/);
assert.match(pageStyle, /\.bwp-agenda \{max-height:none!important;overflow:visible!important/);
assert.match(spec, /Supabase RLS/);

console.log('BRIAN Public Preview: full read-only attendance studio, dotted classes, no private data reads, scroll-safe display — PASS');

// Production main-site policy: only Home and authentication are accessible to guests.
const policySource = read('src/utils/guestPreviewPolicy.js');
const mainPolicy = await import('data:text/javascript,' + encodeURIComponent(policySource.replace("import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';", 'const mainSiteModulesDisabled = true;')));
assert.deepEqual([...mainPolicy.GUEST_PREVIEW_ROUTES], ['home']);
assert.deepEqual([...mainPolicy.GUEST_PREVIEW_TOOLS], []);
for (const route of ['apps','dashboard','homeroom','attendance','resources','contact','classroom-join','homeroom-portal','qb-practice','register','setup']) assert.equal(mainPolicy.isGuestPreviewRoute(route),false);
for (const slug of ['lesson-check-studio','gradebook-studio','immersive-gallery']) assert.equal(mainPolicy.isGuestPreviewRoute('tool',{slug}),false);
assert.match(app,/mainGuestBlocked = mainSiteModulesDisabled && !currentUser && !\['home', 'login', 'register'\]\.includes\(route\)/);
assert.match(app,/currentRoute = mainGuestBlocked \? 'login'/);
assert.match(app,/if \(authReady && mainGuestBlocked\) \{\s*window\.location\.replace\('#\/login'\)/);
assert.match(nav,/mainSiteModulesDisabled && item\.id !== 'home'\) \{ window\.location\.hash = '#\/login'/);
const christmasLayout = read('src/features/christmas/christmas-layout.css');
assert.match(christmasLayout,/--winter-width:var\(--bes-unified-stage-width/);
assert.doesNotMatch(christmasLayout,/--winter-width:min\(94\.2vw,1120px\)/);
const authPage = read('src/pages/AuthPage.jsx');
assert.match(authPage, /href=\{isRegister \|\| recoveryMode \? '#\/login' : '#\/register'\}/);
assert.match(app, /currentRoute === 'register' && <AuthPage mode="register"/);
console.log('Main-site guest-only Home, authentication routes and viewport Christmas layout — PASS');
