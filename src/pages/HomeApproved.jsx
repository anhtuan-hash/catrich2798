import React, { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import {
  ArrowRight, BarChart3, Check, ClipboardClock, FileCheck2, Files,
  FolderOpen, GraduationCap, MessageSquareText, NotebookTabs,
  School, UsersRound,
} from 'lucide-react';
import { APPS, GAME_APPS, SPECIAL_TOOLS } from '../data/apps.js';
import { getFirstAllowedRoute, hasRouteAccess } from '../utils/permissions.js';
import { launchRoute } from '../utils/navigation.js';
import { isAppHiddenForUser } from '../utils/appVisibility.js';
import { visibilityIdForRoute } from '../data/appVisibilityRegistry.js';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import { listPublicWeeklyPractices } from '../utils/weeklyPractice.js';
import { usePresentedNovemberTheme } from '../features/christmas/presentation.js';
import { getHalloweenHomeTheme } from '../utils/halloweenHomeTheme.js';
import usePresentationMode from '../hooks/usePresentationMode.js';
import HomeHeroExperience2026 from '../components/HomeHeroExperience2026.jsx';
import HomeCinematic from './HomeCinematic.jsx';
import HomePublishedSlideshow from '../components/HomePublishedSlideshow.jsx';
import MobileHomeView from '../components/mobile/MobileHomeView.jsx';
import WorldExplorer from '../features/world-explorer/WorldExplorer.jsx';
import './HomeApproved.css';
import './HomePracticeIntegration.css';
import './HomePracticeByGrade.css';
import './HomePracticeFinalFix.css';

// Global Home navigation and the seasonal hero already subscribe to the
// theme service; read their local publication without adding network polling.
const HALLOWEEN_EVENT = 'bes-halloween-home-master-updated';
function subscribeHalloweenPresentation(listener) {
  window.addEventListener(HALLOWEEN_EVENT, listener);
  return () => window.removeEventListener(HALLOWEEN_EVENT, listener);
}
const halloweenPresentation = () => getHalloweenHomeTheme().enabled;
const noHalloweenPresentation = () => false;

const ALL_APPS = [...APPS, ...GAME_APPS, ...SPECIAL_TOOLS];
const isPublicTarget = (target) => ['#/home', '#/resources', '#/contact', '#/login', '#/register', '#/apps', '#/dashboard', '#/attendance', '#/tool/lesson-check-studio'].includes(target);
const findApp = (slug) => ALL_APPS.find((item) => item.slug === slug);
const appTarget = (slug, fallback = '#/apps') => {
  const app = findApp(slug);
  return app ? (app.route ? `#/${app.route}` : `#/tool/${app.slug}`) : fallback;
};
const launch = (target, label, color, currentUser, sourceEl) => launchRoute({
  target: !currentUser && !isPublicTarget(target) ? '#/login' : target,
  label,
  color,
  sourceEl,
});

const TEXT = {
  vi: {
    badge: 'ENGLISH HUB', headline: 'Không gian dạy học thông minh', highlight: '& sáng tạo',
    subtitle: 'Tích hợp các công cụ hỗ trợ giảng dạy, học tập và quản lý hiệu quả — tối ưu cho giáo viên và học sinh.',
    start: 'Bắt đầu ngay', guide: 'Xem hướng dẫn', tools: 'CÔNG CỤ NỔI BẬT', all: 'Xem tất cả',
    practice: 'WEEKLY ENGLISH PRACTICE', practiceTitle: 'Hub bài tập theo tuần',
    practiceSub: 'Cuộn để xem toàn bộ bài của từng khối và sắp xếp theo ABC hoặc ngày công bố.',
    manage: 'Quản lý bài tuần', statistics: 'Thống kê TTCM', weekly: 'Theo tuần', curriculum: 'Chưa có bài đang mở', enter: 'Vào bài',
    grade: 'KHỐI', english: 'Tiếng Anh', loading: 'Đang đồng bộ bài tập…', empty: 'Bài tập đang được chuẩn bị', retry: 'Thử lại',
  },
  en: {
    badge: 'ENGLISH HUB', headline: 'A smart teaching workspace', highlight: '& creative learning',
    subtitle: 'Teaching, learning and management tools in one efficient workspace for teachers and students.',
    start: 'Get started', guide: 'View guide', tools: 'FEATURED TOOLS', all: 'View all',
    practice: 'WEEKLY ENGLISH PRACTICE', practiceTitle: 'Weekly practice hub',
    practiceSub: 'Scroll through every lesson in each grade and sort by ABC or publication date.',
    manage: 'Manage weekly lessons', statistics: 'TTCM statistics', weekly: 'Weekly practice', curriculum: 'No open lesson yet', enter: 'Open lesson',
    grade: 'GRADE', english: 'English', loading: 'Syncing weekly practice…', empty: 'Practice is being prepared', retry: 'Try again',
  },
};

const TOOL_DEFS = [
  ['textcare', FileCheck2, 'TextCare Fixer', 'TextCare Fixer', 'Chuẩn hoá, kiểm tra và sửa văn bản.', 'Polish, check and improve documents.', 'textcare', '#/apps', '#188038', '#edf7ee'],
  ['library', FolderOpen, 'Thư viện', 'Library', 'Quản lý và chia sẻ tài liệu học tập.', 'Manage and share learning resources.', null, '#/library', '#f29900', '#fff7e2', 'library'],
  ['weekly', ClipboardClock, 'Bài tập theo tuần', 'Weekly Practice', 'Luyện tập đều đặn theo từng khối lớp.', 'Regular practice paths by grade level.', 'thpt-practice-hub', '#/practice', '#00a6c7', '#eaf8fb'],
  ['homeroom', UsersRound, 'Chủ nhiệm', 'Homeroom', 'Quản lý lớp học và hồ sơ học sinh.', 'Manage classes and student records.', null, '#/homeroom', '#7e57c2', '#f4efff', 'homeroom'],
  ['dashboard', School, 'Quản lý lớp học', 'Class Management', 'Theo dõi công việc và vận hành lớp học.', 'Track classroom work and operations.', null, '#/dashboard', '#2684ff', '#eef5ff', 'dashboard'],
  ['resources', Files, 'Thư viện tài liệu', 'Resource Library', 'Truy cập kho học liệu dùng chung.', 'Open the shared resource library.', null, '#/resource-library', '#34a853', '#eef8f0', 'resource-library'],
];

function cleanText(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function inferGrade(item) {
  const explicit = String(item?.grade || '').match(/(?:^|\D)(10|11|12)(?:\D|$)/)?.[1];
  if (explicit) return Number(explicit);
  return Number(String(item?.title || '').match(/(?:tiếng\s*anh|english)\s*(10|11|12)/i)?.[1] || 10);
}

function safeDate(value) {
  const date = value ? new Date(value) : null;
  return date && !Number.isNaN(date.getTime()) ? date : null;
}

function openTimestamp(item) {
  return safeDate(item?.opens_at)?.getTime()
    || safeDate(item?.published_at)?.getTime()
    || safeDate(item?.created_at)?.getTime()
    || 0;
}

function isAlreadyOpen(item, now = Date.now()) {
  if (cleanText(item?.status).toLowerCase() !== 'published') return false;
  const opensAt = safeDate(item?.opens_at)?.getTime();
  return !opensAt || opensAt <= now;
}

function latestOpened(items) {
  return [...(items || [])]
    .filter((item) => isAlreadyOpen(item))
    .sort((a, b) => openTimestamp(b) - openTimestamp(a))[0] || null;
}

function paletteForGrade(grade) {
  if (grade === 10) return { accent: '#346ea8', soft: '#edf3f8' };
  if (grade === 11) return { accent: '#76588e', soft: '#f4eff4' };
  return { accent: '#557a4d', soft: '#eff4ec' };
}

function findLegacyPracticeButton(item) {
  const root = document.getElementById('bes-weekly-practice-root');
  if (!root || !item) return null;
  const id = String(item.id || '');
  const card = [...root.querySelectorAll('[data-practice-id]')].find((node) => node.dataset.practiceId === id);
  const cardButton = card?.querySelector('.bes-weekly-grade-card__action > button, button');
  if (cardButton) return cardButton;
  const article = [...root.querySelectorAll('.bes-weekly-featured, .bes-weekly-list article')].find((node) => {
    const title = cleanText(node.querySelector('h3, strong')?.textContent);
    return title === cleanText(item.title);
  });
  return article?.querySelector('button') || null;
}

function clickPracticeButton(button, item) {
  if (!button) return false;
  const originallyDisabled = button.disabled;
  const realDate = window.Date;
  const opensAt = safeDate(item?.opens_at)?.getTime() || Date.now();
  const closesAt = safeDate(item?.closes_at)?.getTime() || Number.POSITIVE_INFINITY;
  const needsHistoricalClock = closesAt < Date.now();

  try {
    if (needsHistoricalClock) {
      const fakeNow = opensAt + 1000;
      class PracticeDate extends realDate {
        constructor(...args) { super(...(args.length ? args : [fakeNow])); }
        static now() { return fakeNow; }
      }
      PracticeDate.parse = realDate.parse;
      PracticeDate.UTC = realDate.UTC;
      window.Date = PracticeDate;
    }
    button.disabled = false;
    button.click();
    return true;
  } finally {
    window.Date = realDate;
    button.disabled = originallyDisabled;
  }
}

function openLegacyPractice(item, language, attempt = 0) {
  if (item && window.__weeklyDailyReady) { window.dispatchEvent(new CustomEvent('bes-weekly-v2-open', { detail: item })); return; }
  if (!item || !isAlreadyOpen(item)) {
    window.dispatchEvent(new CustomEvent('bes-weekly-show-schedule', { detail: { item } }));
    return;
  }

  const button = findLegacyPracticeButton(item);
  if (button && clickPracticeButton(button, item)) return;

  const showAll = document.querySelector('#bes-weekly-practice-root .bes-weekly-show-all');
  if (showAll && !/thu gọn|collapse/i.test(cleanText(showAll.textContent))) showAll.click();

  if (attempt < 12) {
    window.setTimeout(() => openLegacyPractice(item, language, attempt + 1), 140);
    return;
  }
  window.alert(language === 'en' ? 'The lesson is still syncing. Please try again.' : 'Bài đang được đồng bộ. Hãy thử lại sau vài giây.');
}

function openLegacyManager(language, attempt = 0) {
  if (window.__weeklyDailyReady) { window.dispatchEvent(new CustomEvent('bes-weekly-v2-manager')); return; }
  const button = document.querySelector('#bes-weekly-practice-root .bes-weekly-manage-button');
  if (button) {
    button.click();
    return;
  }
  if (attempt < 10) {
    window.setTimeout(() => openLegacyManager(language, attempt + 1), 160);
    return;
  }
  window.alert(language === 'en' ? 'The manager is still syncing.' : 'Trình quản lý đang được đồng bộ.');
}

function ToolCard({ item, currentUser, language }) {
  const Icon = item.Icon;
  const vi = language === 'vi';
  return (
    <button type="button" className="bha-tool" data-guest-allow="public-home-navigation" style={{ '--accent': item.accent, '--soft': item.soft }}
      onClick={(event) => launch(item.target, item.id.toUpperCase().slice(0, 2), item.accent, currentUser, event.currentTarget)}>
      <span className="bha-tool-icon"><Icon size={27} strokeWidth={2.15} /></span>
      <span><strong>{vi ? item.title : item.titleEn}</strong><small>{vi ? item.description : item.descriptionEn}</small></span>
    </button>
  );
}

function GradeArt({ grade }) {
  const Icon = grade === 10 ? NotebookTabs : grade === 11 ? MessageSquareText : GraduationCap;
  return (
    <div className="bha-grade-art bha-folio-grade__art" aria-hidden="true">
      <span className="bha-folio-grade__serial">0{grade - 9}</span>
      <Icon />
      <b>{grade}</b>
      <i /><i />
    </div>
  );
}

function GradeCard({ grade, items, t, language, holiday, hueEditorial }) {
  const palette = paletteForGrade(grade);
  const newestOpen = latestOpened(items);
  const lessonCount = items?.length || 0;
  const artwork = `/assets/home/hue-editorial/fine-ink/weekly-grade-${grade}`;
  return (
    <article className={`bha-grade bha-grade--with-lessons bha-folio-grade bha-folio-grade--${grade}`} style={{ '--accent': palette.accent, '--soft': palette.soft }}>
      <div className="bha-folio-grade__rule" aria-hidden="true" />
      <header className="bha-folio-grade__masthead">
        <span>{holiday && <GraduationCap size={18} aria-hidden="true" />} {holiday && language !== 'en' ? 'Khối' : t.grade} {grade}</span>
        <small>{String(lessonCount).padStart(2, '0')} {language === 'en' ? 'lessons' : 'bài'}</small>
      </header>
      <div className="bha-grade-copy bha-folio-grade__copy">
        <p className="bha-folio-grade__kicker"><Check size={14} /> <b>{t.weekly}</b></p>
        <h3>{t.english} {grade}</h3>
        <small title={newestOpen?.title || t.curriculum}>{newestOpen?.title || t.curriculum}</small>
        <button type="button" disabled={!newestOpen} onClick={() => newestOpen && openLegacyPractice(newestOpen, language)}>
          {t.enter} <ArrowRight size={14} />
        </button>
      </div>
      <GradeArt grade={grade} />
      {hueEditorial && (
        <img
          className="bha-folio-grade__illustration"
          src={`${artwork}-720.webp`}
          srcSet={`${artwork}-720.webp 720w, ${artwork}.webp 1440w`}
          sizes="(max-width: 730px) 100vw, (max-width: 1320px) 33vw, 440px"
          width={1440}
          height={372}
          loading="lazy"
          decoding="async"
          alt=""
        />
      )}
    </article>
  );
}

function roleCanManagePractice(role) {
  const normalized = cleanText(role).toLowerCase();
  return isDepartmentLeaderRole(role) || /(^|[_\s-])(admin|ttcm|department.?leader|to.?truong)([_\s-]|$)/i.test(normalized);
}

export default function HomeApproved({ currentUser, language = 'vi', appVisibility, hueEditorial: hueEditorialAllowed = false }) {
  const november = usePresentedNovemberTheme();
  const halloweenEnabled = useSyncExternalStore(subscribeHalloweenPresentation, halloweenPresentation, noHalloweenPresentation);
  const hueEditorial = hueEditorialAllowed && !november.enabled && !november.christmasActive && !halloweenEnabled;
  const t = TEXT[language] || TEXT.vi;
  const presentation = usePresentationMode();
  const visibilitySnapshot = appVisibility?.snapshot;
  const firstRoute = currentUser ? getFirstAllowedRoute(currentUser) : 'login';
  const [practiceItems, setPracticeItems] = useState([]);
  const [practiceLoading, setPracticeLoading] = useState(true);
  const [practiceError, setPracticeError] = useState('');
  const canManagePractice = roleCanManagePractice(currentUser?.role);

  const tools = useMemo(() => TOOL_DEFS.map(([id, Icon, title, titleEn, description, descriptionEn, slug, fallback, accent, soft, permissionRoute]) => {
    const target = slug ? appTarget(slug, fallback) : fallback;
    const visibilityId = slug ? `tool:${slug}` : visibilityIdForRoute(permissionRoute);
    return { id, Icon, title, titleEn, description, descriptionEn, target, accent, soft, permissionRoute, visibilityId };
  }).filter((item) => {
    if (item.permissionRoute && currentUser && !hasRouteAccess(currentUser, item.permissionRoute)) return false;
    return !item.visibilityId || !isAppHiddenForUser(visibilitySnapshot, currentUser, item.visibilityId);
  }), [currentUser, visibilitySnapshot]);

  const refreshPractice = useCallback(async ({ silent = false } = {}) => {
    if (!silent) setPracticeLoading(true);
    try {
      const items = await listPublicWeeklyPractices();
      setPracticeItems(items || []);
      setPracticeError('');
    } catch (error) {
      setPracticeError(error?.message || t.empty);
    } finally {
      if (!silent) setPracticeLoading(false);
    }
  }, [t.empty]);

  useEffect(() => {
    refreshPractice();
    const refreshAfterManagement = () => refreshPractice({ silent: true });
    window.addEventListener('bes-weekly-practice-updated', refreshAfterManagement);
    return () => window.removeEventListener('bes-weekly-practice-updated', refreshAfterManagement);
  }, [refreshPractice]);

  const practicesByGrade = useMemo(() => ({
    10: practiceItems.filter((item) => inferGrade(item) === 10),
    11: practiceItems.filter((item) => inferGrade(item) === 11),
    12: practiceItems.filter((item) => inferGrade(item) === 12),
  }), [practiceItems]);

  const cinematic = hueEditorial && presentation.presentationMode !== 'mobile';
  const hero = (
    <HomeHeroExperience2026
      cinematic={cinematic}
      currentUser={currentUser}
      language={language}
      t={t}
      practiceCount={practiceItems.length}
      onStart={(event) => launch(currentUser ? `#/${firstRoute}` : '#/login', 'GO', '#1a73e8', currentUser, event.currentTarget)}
      onGuide={(event) => launch('#/apps', 'AP', '#1a73e8', currentUser, event.currentTarget)}
    />
  );

  if (presentation.presentationMode === 'mobile' && !november.enabled) {
    return (
      <MobileHomeView
        t={t}
        language={language}
        tools={tools}
        practiceItems={practiceItems}
        practicesByGrade={practicesByGrade}
        practiceLoading={practiceLoading}
        practiceError={practiceError}
        canManagePractice={canManagePractice}
        editorialHero={hueEditorial ? hero : null}
        homeSlideshow={<HomePublishedSlideshow language={language} />}
        worldExplorer={<WorldExplorer currentUser={currentUser} language={language} />}
        onStart={(event) => launch(currentUser ? `#/${firstRoute}` : '#/login', 'GO', '#1a73e8', currentUser, event?.currentTarget)}
        onOpenApps={(event) => launch('#/apps', 'AP', '#1a73e8', currentUser, event?.currentTarget)}
        onOpenTool={(item, event) => launch(item.target, item.id.toUpperCase().slice(0, 2), item.accent, currentUser, event?.currentTarget)}
        onOpenPractice={(item) => openLegacyPractice(item, language)}
        onRetryPractice={() => refreshPractice()}
        onOpenStatistics={() => window.dispatchEvent(new CustomEvent('bes-open-weekly-statistics'))}
        onOpenManager={() => openLegacyManager(language)}
      />
    );
  }

  if (cinematic) return <HomeCinematic hero={hero} language={language} practicesByGrade={practicesByGrade} practiceLoading={practiceLoading} practiceError={practiceError} onRetry={()=>refreshPractice()} onOpenPractice={item=>openLegacyPractice(item,language)} isOpen={isAlreadyOpen} canManagePractice={canManagePractice} onManage={()=>openLegacyManager(language)} onStatistics={()=>window.dispatchEvent(new CustomEvent('bes-open-weekly-statistics'))} explorer={<WorldExplorer currentUser={currentUser} language={language}/>} slideshow={<HomePublishedSlideshow language={language}/>}/>;

  const toolCards = (
      <section className="bha-tools">
        <header><h2>{t.tools}</h2><button type="button" data-guest-allow="public-home-navigation" onClick={(event) => launch('#/apps', 'AP', '#1a73e8', currentUser, event.currentTarget)}>{t.all}<ArrowRight size={15} /></button></header>
        <div>{tools.map((item) => <ToolCard key={item.id} item={item} currentUser={currentUser} language={language} />)}</div>
      </section>
  );

  return (
    <div className={`bha-home bha-home--editorial-v3${hueEditorial ? ' bha-home--hue-editorial' : ''}`} aria-label="English Hub homepage">
      <div className="bha-editorial-dateline" aria-label={language === 'en' ? '@augustverse teaching studio' : '@augustverse — không gian dạy học'}>
        <span>@augustverse</span>
        <i aria-hidden="true" />
        <span>{language === 'en' ? 'TEACHING STUDIO' : 'KHÔNG GIAN DẠY HỌC'}</span>
        <strong>2026—2027</strong>
      </div>

      <div className="bha-top bha-top--editorial-v3">
        {hero}
        <HomePublishedSlideshow language={language} />
        {!hueEditorial && toolCards}
      </div>

      <WorldExplorer currentUser={currentUser} language={language} />

      <section className="bha-practice bha-practice--editorial-v3" data-guest-allow="public-weekly-practice">
        <header className="bha-practice__editorial-header">
          <div className="bha-practice__editorial-copy">
            <span><ClipboardClock size={17} />{t.practice}</span>
            <h2>{november.christmasActive && language !== 'en' ? 'LUYỆN TẬP TIẾNG ANH MỖI TUẦN' : t.practiceTitle}</h2>
            <p>{november.christmasActive && language !== 'en' ? 'Củng cố kiến thức, rèn luyện kỹ năng và sẵn sàng cho các bài kiểm tra.' : t.practiceSub}</p>
          </div>
          <div className="bha-practice__editorial-side">
            <div className="bha-practice__published-count">
              <span>{language === 'en' ? 'PUBLISHED' : 'ĐÃ XUẤT BẢN'}</span>
              <strong>{practiceItems.length}</strong>
              <small>{language === 'en' ? 'weekly lessons' : 'bài luyện tập'}</small>
            </div>
            <div className="bha-practice-header-actions">
              {canManagePractice ? <button type="button" className="bha-statistics-practice" onClick={() => window.dispatchEvent(new CustomEvent('bes-open-weekly-statistics'))}><BarChart3 size={17} />{t.statistics}</button> : null}
              {canManagePractice ? <button type="button" className="bha-manage-practice" onClick={() => openLegacyManager(language)}>{t.manage}</button> : null}
            </div>
          </div>
        </header>
        <div className="bha-practice__editorial-rule" aria-hidden="true"><span>10</span><i /><span>11</span><i /><span>12</span></div>
        {practiceLoading ? <div className="bha-practice-state"><span />{t.loading}</div> : null}
        {!practiceLoading && practiceError ? <div className="bha-practice-state is-error">{practiceError}<button type="button" onClick={() => refreshPractice()}>{t.retry}</button></div> : null}
        {!practiceLoading && !practiceError ? (
          <div className="bha-grades bha-grades--folio">
            {[10, 11, 12].map((grade) => (
              <GradeCard key={grade} grade={grade} items={practicesByGrade[grade]} t={t} language={language}
                holiday={november.christmasActive} hueEditorial={hueEditorial} />
            ))}
          </div>
        ) : null}
      </section>
      {hueEditorial && <div className="bha-home-supplement">{toolCards}</div>}
    </div>
  );
}
