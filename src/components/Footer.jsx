import React from 'react';
import { HueFooter } from '../features/login-editorial/HueLogin.jsx';
import { createPortal } from 'react-dom';
import './FooterCompactDisclosure.css';
import './FooterAuthCards.css';
import './FooterIntegrity.css';
import './FooterDashboardMockup.css';
import './FooterPortfolio.css';
import './HalloweenFooterSkin.css';
import './HalloweenFooterRefinement.css';
import { useHalloweenFooterTheme } from '../utils/halloweenFooterTheme.js';
import { useHalloweenHomeTheme } from '../utils/halloweenHomeTheme.js';
import { usePresentedNovemberTheme } from '../features/christmas/presentation.js';
import { useDashboardScrapbookTheme } from '../utils/dashboardScrapbookTheme.js';
import { useAppsScrapbookTheme } from '../utils/appsScrapbookTheme.js';
import { useAttendanceScrapbookTheme } from '../utils/attendanceScrapbookTheme.js';
import { useGradebookScrapbookTheme } from '../utils/gradebookScrapbookTheme.js';

const ENGLISH_DETAILS = {
  language: 'EN',
  name: 'NGUYEN ANH TUAN (MR.)',
  role: 'Head of English Department',
  school: 'Pétrus Ký Primary - High school',
  phone: '0339 270798',
  centre: 'Cambridge Authorised Test Centre VN070 | HCM Department of Education and Training.',
  examiner: 'Certified Cambridge English Speaking Examiner',
  credentialsTitle: 'Academic & professional credentials',
  credentials: [
    'Bachelor of Arts in English Linguistics',
    'Postgraduate Diploma in Educational Management and Leadership (UK)',
    'Master of Arts in Teaching English to Speakers of Other Languages',
    'Master of Arts in Educational Management',
    'Currently pursuing Master of Arts in English Linguistics',
  ],
};

const VIETNAMESE_DETAILS = {
  language: 'VI',
  name: 'NGUYỄN ANH TUẤN (MR.)',
  role: 'Tổ trưởng chuyên môn tiếng Anh',
  school: 'Trường Trung – Tiểu học Pétrus Ký',
  phone: '0339 270798',
  centre: 'Trung tâm khảo thí uỷ quyền tiếng Anh Cambridge VN070 | Sở giáo dục và đào tạo Thành phố Hồ Chí Minh',
  examiner: 'Giám khảo vấn đáp các kì thi tiếng Anh Cambridge',
  credentialsTitle: 'Học vấn & chứng chỉ chuyên môn',
  credentials: [
    'Cử nhân Ngôn ngữ Anh',
    'Văn bằng sau đại học chuyên ngành Quản lý giáo dục và lãnh đạo (Vương quốc Anh)',
    'Thạc sĩ Giảng dạy tiếng Anh cho người nói ngôn ngữ khác',
    'Thạc sĩ Quản lí giáo dục',
    'Đang theo học Thạc sĩ Ngôn ngữ Anh',
  ],
};

const PORTFOLIO_URL = 'https://decisive-difference-557977.framer.app/';

const MIN_DESKTOP_FRAME_WIDTH = 1440;

function FooterPortfolioDialog({ isVi, onClose }) {
  const closeButtonRef = React.useRef(null);
  const previewRef = React.useRef(null);
  const [viewport, setViewport] = React.useState({ width: 1440, height: 850 });
  // Safari on iPhone can render cross-origin, transform-scaled iframes as an
  // empty white canvas. Use the Framer site's native responsive viewport there.
  // Desktop keeps the wide Framer layout and its existing interactive effects.
  const [isMobileViewport, setIsMobileViewport] = React.useState(() => (
    typeof window !== 'undefined' && window.matchMedia('(max-width: 720px)').matches
  ));

  React.useEffect(() => {
    const query = window.matchMedia('(max-width: 720px)');
    const onChange = () => setIsMobileViewport(query.matches);
    onChange();
    query.addEventListener?.('change', onChange);
    return () => query.removeEventListener?.('change', onChange);
  }, []);

  React.useLayoutEffect(() => {
    const node = previewRef.current;
    if (!node) return undefined;
    const measure = () => {
      const rect = node.getBoundingClientRect();
      const width = Math.max(1, Math.round(rect.width));
      const height = Math.max(1, Math.round(rect.height));
      setViewport((old) => old.width === width && old.height === height ? old : { width, height });
    };
    measure();
    const observer = typeof ResizeObserver === 'function' ? new ResizeObserver(measure) : null;
    observer?.observe(node);
    window.addEventListener('resize', measure, { passive: true });
    return () => {
      observer?.disconnect();
      window.removeEventListener('resize', measure);
    };
  }, []);

  React.useEffect(() => {
    const previousBodyOverflow = document.body.style.overflow;
    const previousHtmlOverflow = document.documentElement.style.overflow;
    document.body.style.overflow = 'hidden';
    document.documentElement.style.overflow = 'hidden';
    closeButtonRef.current?.focus({ preventScroll: true });

    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        onClose();
        return;
      }
      if (event.key !== 'Tab') return;
      const dialog = closeButtonRef.current?.closest('[role="dialog"]');
      if (!dialog) return;
      const targets = Array.from(dialog.querySelectorAll('a[href],button:not([disabled]),iframe[tabindex]'));
      const first = targets[0];
      const last = targets[targets.length - 1];
      if (!first || !last) return;
      if (event.shiftKey && document.activeElement === first) {
        event.preventDefault();
        last.focus();
      } else if (!event.shiftKey && document.activeElement === last) {
        event.preventDefault();
        first.focus();
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('keydown', onKeyDown);
      document.body.style.overflow = previousBodyOverflow;
      document.documentElement.style.overflow = previousHtmlOverflow;
    };
  }, [onClose]);

  // A genuine 1440px desktop iframe remains available on desktop.
  // On iPhone, avoid scaling a cross-origin iframe altogether (WebKit bug).
  // The standalone Framer site is responsive and can render at mobile width.
  const desktopWidth = Math.max(MIN_DESKTOP_FRAME_WIDTH, viewport.width);
  const scale = Math.min(1, viewport.width / MIN_DESKTOP_FRAME_WIDTH);
  const desktopHeight = Math.ceil(viewport.height / Math.max(scale, 0.01));
  const frameStyle = isMobileViewport
    ? { width: '100%', height: '100%', transform: 'none' }
    : {
        width: `${desktopWidth}px`,
        height: `${desktopHeight}px`,
        transform: `scale(${scale})`,
      };

  return (
    <div
      className="bes-portfolio-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="bes-portfolio-dialog"
        data-framer-mode={isMobileViewport ? 'mobile' : 'desktop'}
        role="dialog"
        aria-modal="true"
        aria-labelledby="bes-portfolio-dialog-title"
        aria-describedby="bes-portfolio-dialog-hint"
      >
        <header className="bes-portfolio-dialog-header">
          <span className="bes-portfolio-dialog-monogram" aria-hidden="true">AT</span>
          <div className="bes-portfolio-dialog-heading">
            <span className="bes-portfolio-dialog-eyebrow">
              {isVi ? 'HỒ SƠ CÁ NHÂN · FRAMER' : 'PERSONAL PORTFOLIO · FRAMER'}
            </span>
            <h2 id="bes-portfolio-dialog-title">Portfolio · Nguyễn Anh Tuấn</h2>
            <p id="bes-portfolio-dialog-hint">
              {isVi ? 'Khám phá hồ sơ và các dự án ngay trong ESL Brian' : 'Explore the original website without leaving ESL Brian'}
            </p>
          </div>
          {!isMobileViewport && (
            <span className="bes-portfolio-dialog-desktop-chip" aria-label={isVi ? 'Giữ giao diện máy tính' : 'Desktop layout preserved'}>
              <span aria-hidden="true">▣</span> Desktop
            </span>
          )}
          <button
            ref={closeButtonRef}
            type="button"
            className="bes-portfolio-dialog-close"
            onClick={onClose}
            aria-label={isVi ? 'Đóng portfolio' : 'Close portfolio'}
          >
            <span aria-hidden="true">✕</span>
            <span>{isVi ? 'Đóng' : 'Close'}</span>
          </button>
        </header>
        <div className="bes-portfolio-frame-wrap" ref={previewRef}>
          <iframe
            key={isMobileViewport ? 'ios-responsive' : 'desktop'}
            className="bes-portfolio-frame"
            title={isVi ? 'Portfolio Nguyễn Anh Tuấn trên Framer' : 'Nguyễn Anh Tuấn Framer portfolio'}
            src={PORTFOLIO_URL}
            loading="eager"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            tabIndex={0}
            style={frameStyle}
          />
        </div>
        <div className="bes-portfolio-dialog-footnote">
          <span>{isMobileViewport
            ? (isVi ? 'Bố cục Framer tối ưu cho iPhone · Cuộn để khám phá' : 'iPhone-ready Framer layout · Scroll to explore')
            : (isVi ? 'Bản Framer gốc · Giữ bố cục desktop và hiệu ứng tương tác' : 'Original Framer site · Desktop layout and interactions')}</span>
          <a href={PORTFOLIO_URL} target="_blank" rel="noopener noreferrer">
            {isVi ? 'Mở bản gốc ↗' : 'Open original ↗'}
          </a>
        </div>
      </section>
    </div>
  );
}

function DashboardFooterArtwork() {
  return (
    <div className="signature-footer-dashboard-artwork" aria-hidden="true">
      <svg className="signature-footer-dashboard-landscape" viewBox="0 0 1440 150" preserveAspectRatio="none" focusable="false">
        <path d="M0 118C94 76 170 86 241 113c66-50 168-45 229-2 78-58 189-53 252 0 78-54 185-49 250 6 75-47 181-39 242 11 72-37 150-28 226 7v35H0Z" fill="#dff3ff" />
        <path d="M0 132c80-42 152-26 203 5 61-47 160-36 210 5 72-50 170-42 223 3 77-53 181-39 231 8 71-42 164-28 211 13 70-34 165-22 242 13v21H0Z" fill="#e5f7ed" opacity=".96" />
        <path d="M210 150c19-34 48-51 77-32 10-31 40-47 64-29 22-25 55-28 75-5 18-17 48-12 64 10 12 17 15 36 13 56H210Z" fill="#ffe7f1" opacity=".80" />
        <path d="M1010 150c20-42 56-59 87-34 11-31 39-47 66-28 25-31 65-31 86-3 23-17 55-8 69 18 7 13 10 29 9 47h-317Z" fill="#e7e0ff" opacity=".78" />
        <g transform="translate(66 75)" fill="none" stroke="#70bd8a" strokeWidth="3" strokeLinecap="round">
          <path d="M18 61C18 33 28 16 48 5M19 52C7 37 2 24 7 13M29 37c13-13 27-16 39-9" />
          <path d="M47 5c-18 1-25 10-25 23 16-1 24-9 25-23ZM7 13c-7 16-2 27 11 32 7-13 4-24-11-32Zm61 15c-17-3-27 3-31 16 15 5 26 0 31-16Z" fill="#a9ddb5" stroke="none" />
        </g>
        <g transform="translate(1260 70)" fill="none" stroke="#8f78e9" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round">
          <path d="M8 39c25-31 40 16 66-10 13-13 24-15 55-7-13 7-22 15-27 32" />
          <path d="M69 0v12M63 6h12" />
          <path d="m116 17 5 7 8-3-4 8 7 5-9 1-1 9-5-8-8 3 4-8-7-5 9-1Z" fill="#b9a9ff" stroke="none" />
        </g>
      </svg>
      <span className="signature-footer-dashboard-signoff">Teach Better Together ♡</span>
    </div>
  );
}

function DetailRow({ type, children }) {
  return (
    <li className={`signature-footer-v50-detail detail-${type}`}>
      <span className="signature-footer-v50-detail-icon" aria-hidden="true" />
      <span>{children}</span>
    </li>
  );
}

export default function Footer({ language, route = '', hueEditorial = false, editorialLogin = false, assessmentScrapbookActive = false, loginScrapbookActive = false }) {
  const isVi = language === 'vi';
  const seasonalFooter = useHalloweenFooterTheme();
  const halloweenHome = useHalloweenHomeTheme();
  const november = usePresentedNovemberTheme();
  const scrapbook = useDashboardScrapbookTheme();
  const appsScrapbook = useAppsScrapbookTheme();
  const attendanceScrapbook = useAttendanceScrapbookTheme();
  const gradebookScrapbook = useGradebookScrapbookTheme();
  const resolvedRoute = route || (typeof document !== 'undefined' ? (document.querySelector('.app-shell')?.dataset?.route || '') : '');
  const christmasHome = november.christmasActive && resolvedRoute === 'home';
  const scrapbookActive = scrapbook.enabled && resolvedRoute === 'dashboard';
  const appsScrapbookActive = appsScrapbook.enabled && resolvedRoute === 'apps';
  const attendanceScrapbookActive = attendanceScrapbook.enabled && resolvedRoute === 'attendance';
  const gradebookScrapbookActive = gradebookScrapbook.enabled && resolvedRoute === 'tool' && typeof document !== 'undefined' && document.querySelector('.app-shell')?.dataset.tool === 'gradebook-studio';
  const seasonalHome = { ...halloweenHome, enabled: halloweenHome.enabled && !scrapbookActive && !appsScrapbookActive && !attendanceScrapbookActive && !gradebookScrapbookActive && !assessmentScrapbookActive && !loginScrapbookActive };
  const hueFooter = hueEditorial && !christmasHome && !(resolvedRoute === 'home' && november.enabled)
    && !seasonalHome.enabled && !scrapbookActive && !appsScrapbookActive
    && !gradebookScrapbookActive && !assessmentScrapbookActive;
  const content = isVi ? VIETNAMESE_DETAILS : ENGLISH_DETAILS;
  const [portfolioOpen, setPortfolioOpen] = React.useState(false);
  const portfolioTriggerRef = React.useRef(null);
  const closePortfolio = React.useCallback(() => {
    setPortfolioOpen(false);
    window.requestAnimationFrame(() => portfolioTriggerRef.current?.focus({ preventScroll: true }));
  }, []);

  return (
    <>
    {editorialLogin ? <HueFooter onPortfolio={() => setPortfolioOpen(true)} triggerRef={portfolioTriggerRef} /> : <footer
      className={`footer footer-v10 signature-footer-v75 signature-footer-v50 signature-footer-collapsible signature-footer-dashboard-global ${isVi ? 'signature-footer-v50-vi' : 'signature-footer-v50-en'}`}
      aria-label={isVi ? 'Thông tin English Hub' : 'English Hub information'}
      data-app-shell-footer="true"
      data-halloween-footer={seasonalHome.enabled && (resolvedRoute === "home" || seasonalFooter.enabled) ? "true" : "false"}
      data-hue-editorial-footer={hueFooter ? "on" : undefined}
      data-footer-mode="full"
      data-footer-route={resolvedRoute || undefined}
    >
      {christmasHome && <div className="brian-christmas-snowbank" aria-hidden="true" />}
      {christmasHome && <div className="brian-christmas-signoff"><span>Teach Better Together ♡</span></div>}
      <div id="english-hub-footer-details" className="signature-footer-expanded-panel">
        <div className="signature-footer-v50-main">
          <section className="signature-footer-v50-brand" aria-label="English Hub, Pétrus Ký and Cambridge Assessment English">
            {hueFooter ? (
              <div className="hue-editorial-footer-wordmark">
                <img src="/brian-english-brand-mark.png" alt="" width="48" height="54" />
                <strong>BRIAN<br />ENGLISH</strong>
              </div>
            ) : (
              <img className="signature-footer-v50-brian-logo" src="/brian-english-brand-logo.png" alt="English Hub" />
            )}
            {seasonalHome.enabled && seasonalFooter.enabled ? (
              <div className="signature-footer-h11-brand-copy">
                <strong>BRIAN ENGLISH</strong>
                <span>{isVi ? 'Learn Today, Brighter Tomorrows — Đồng hành trên hành trình học tiếng Anh sáng tạo.' : 'Learn Today, Brighter Tomorrows — A creative and inspiring English journey.'}</span>
              </div>
            ) : null}
            <div className="signature-footer-v50-affiliations">
              <img src="/footer-pek-logo.png" alt="Pétrus Ký School" />
              <span className="signature-footer-v50-logo-divider" aria-hidden="true" />
              <img src="/footer-cambridge-logo.png" alt="Cambridge Assessment English" />
            </div>
            {hueFooter ? <p className="hue-editorial-footer-motto">Better Learners · Brighter Futures</p> : null}
            {!hueFooter && november.enabled && resolvedRoute === 'home' ? <p className="november-footer-motto">Better Learners · Brighter Futures</p> : null}
            {scrapbookActive ? <p className="dashboard-scrapbook-footer-motto">Better Learners · Brighter Futures</p> : null}
            {appsScrapbookActive ? <p className="apps-scrapbook-footer-motto">Better Learners · Brighter Futures</p> : null}
            {attendanceScrapbookActive ? <p className="attendance-scrapbook-footer-motto">Better Learners · Brighter Futures</p> : null}
            {loginScrapbookActive && <p className="login-paper-motto">Better Learners · Brighter Futures</p>}
            {assessmentScrapbookActive && <p className="assessment-paper-motto">Better Learners · Brighter Futures</p>}
            {gradebookScrapbookActive ? <p className="gradebook-scrapbook-footer-motto">Better Learners · Brighter Futures</p> : null}
          </section>

          <section className="signature-footer-v50-profile">
            {november.enabled && resolvedRoute === 'home' ? (november.avatarUrl ? <img className="november-footer-avatar" src={november.avatarUrl} alt={content.name} loading="lazy" decoding="async" /> : <span className="november-footer-avatar november-footer-avatar--placeholder" aria-hidden="true"><svg viewBox="0 0 64 64" fill="currentColor"><circle cx="32" cy="22" r="12" /><path d="M9 59v-7a23 23 0 0 1 46 0v7Z" /></svg></span>) : null}
            <span className="signature-footer-v50-language-badge">{content.language}</span>
            <h2>{content.name}</h2>
            <ul className="signature-footer-v50-details">
              <DetailRow type="school">{content.school}</DetailRow>
              <DetailRow type="role">{content.role}</DetailRow>
              <DetailRow type="phone">{content.phone}</DetailRow>
              <DetailRow type="centre">{content.centre}</DetailRow>
              <DetailRow type="examiner">{content.examiner}</DetailRow>
            </ul>
          </section>

          <section className="signature-footer-v50-credentials">
            <span className="signature-footer-v50-section-label">{content.credentialsTitle}</span>
            <ul>
              {content.credentials.map((item) => (
                <li key={item}>
                  <span className="signature-footer-v50-star" aria-hidden="true">★</span>
                  <span>{item}</span>
                </li>
              ))}
            </ul>
          </section>
        </div>

      </div>

      {!christmasHome && !hueFooter && <DashboardFooterArtwork />}

      <div className="signature-footer-static-summary signature-footer-static-summary--attribution-only">
        <button
          ref={portfolioTriggerRef}
          type="button"
          className="bes-portfolio-footer-trigger"
          onClick={() => setPortfolioOpen(true)}
          aria-haspopup="dialog"
        >
          <span>Designed &amp; Developed by</span>
          <strong>Nguyễn Anh Tuấn</strong>
          <span className="bes-portfolio-footer-trigger-icon" aria-hidden="true">↗</span>
        </button>
        {hueFooter ? <span className="hue-editorial-footer-signoff">Teach Better Together ♡</span> : null}
        {!hueFooter && seasonalHome.enabled && seasonalFooter.enabled ? (
          <>
            <span className="signature-footer-h11-slogan">✦ Teach Better Together ✦</span>
            <span className="signature-footer-h11-year">BRIAN ENGLISH © {new Date().getFullYear()} 🎃</span>
          </>
        ) : null}
      </div>
    </footer>}
    {portfolioOpen && createPortal(
      <FooterPortfolioDialog isVi={isVi} onClose={closePortfolio} />,
      document.body,
    )}
  </>
  );
}
