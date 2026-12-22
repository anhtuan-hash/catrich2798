import React from 'react';
import { createPortal } from 'react-dom';
import { Building2, GraduationCap, Landmark, Phone, ShieldCheck, UserRound } from 'lucide-react';
import './FooterPortfolio.css';
import './SiteFooter.css';
export {nextFooterStage} from '../features/fluid-motion/gestureController.mjs';

const teacherName = 'Nguyễn Anh Tuấn';
const profile = [
  [Landmark, 'Pétrus Ký Primary and Secondary School'],
  [GraduationCap, 'Head of the English Department'],
  [Phone, '0339 270798', 'tel:0339270798'],
  [Building2, 'Cambridge English Exam Centre VN070'],
  [ShieldCheck, 'Speaking Examiner for Cambridge English Qualifications'],
];
const qualifications = [
  'BA in English Language',
  'Postgraduate Diploma in Educational Management and Leadership (UK)',
  'Master’s in TESOL',
  'Master’s in Educational Management',
  'Master’s in English Language Studies (in progress)',
];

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
              {isVi ? 'Khám phá hồ sơ và các dự án ngay trong @augustverse' : 'Explore the original website without leaving @augustverse'}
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


// React owns semantic state; the shared motion engine owns transient geometry.
export default function Footer({ language, home = false, interactive = false }) {
  const [portfolioOpen, setPortfolioOpen] = React.useState(false);
  const portfolioTriggerRef = React.useRef(null);
  const closePortfolio = React.useCallback(() => {
    setPortfolioOpen(false);
    window.requestAnimationFrame(() => portfolioTriggerRef.current?.focus({ preventScroll: true }));
  }, []);

  const details = <>
      <div className="hue-footer-grid">
        <div className="hue-partners">
          <img className="hue-partner-transparent" src="/assets/home/cinematic-v2/logo-so-gddt-tphcm.webp" width="299" height="300" alt="Sở Giáo dục và Đào tạo Thành phố Hồ Chí Minh" />
          <img className="hue-partner-transparent" src="/assets/home/cinematic-v2/logo-petrus-ky.webp" width="1682" height="2048" alt="Pétrus Ký School" />
          <img className="hue-partner-transparent hue-cambridge-crest av-cambridge-assessment" src="/assets/home/cinematic-v2/logo-cambridge-assessment.webp" width="185" height="260" alt="Cambridge Assessment English" />
        </div>
        <section className="hue-profile">
          <h2>{home && <UserRound aria-hidden="true" size={16}/>}{home ? teacherName : `Mr ${teacherName}`}</h2>
          <ul>{(home ? [profile[0],profile[1],profile[2]] : profile).map(([Icon, text, href]) => <li key={text}>
            <Icon aria-hidden="true" strokeWidth={1.8} />
            {href ? <a href={href}>{text}</a> : <span>{text}</span>}
          </li>)}</ul>
        </section>
        <section className="hue-qualifications">
          <h2>{home && <GraduationCap aria-hidden="true" size={17}/>}Academic Qualifications</h2>
          <ul>{qualifications.map(text => <li key={text}>{text}</li>)}</ul>
        </section>
        {home && <section className="av-home-signature">
          <button type="button" ref={portfolioTriggerRef} onClick={() => setPortfolioOpen(true)} aria-haspopup="dialog">
            <svg viewBox="0 0 130 44" fill="none" stroke="currentColor" strokeWidth="1.3" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M2 39h126M10 37l13-4 12 1 10-3h40l10 3 12-1 13 4M41 30h48M44 19h42v11H44zM38 19h54l-12-5H50zM49 12h32l-9-6H58zM58 6V3h14v3M51 20v9M58 20v9M65 20v9M72 20v9M79 20v9"/></svg>
            <span>Designed &amp; developed by</span><strong>{teacherName}</strong>
          </button>
        </section>}
      </div>
      {!home && <div className="hue-credit"><button type="button" ref={portfolioTriggerRef} onClick={() => setPortfolioOpen(true)} aria-haspopup="dialog">
        Designed &amp; developed by <strong>{teacherName}</strong>
      </button></div>}
  </>;
  return <>
    <footer className={`hue-footer${home ? ' av-home-signature-footer' : ''}${interactive && !home ? ' av-smart-footer av-footer-always-open' : ''}`} data-app-shell-footer="true" lang="en" aria-label="@augustverse">
      {interactive && !home ? <>
        <div className="av-footer-rail">
          <div className="av-footer-rail-brand"><span className="av-footer-wordmark">@augustophile</span></div>
        </div>
        <div className="av-footer-details"><div className="av-footer-details-inner">{details}</div></div>
      </> : details}
    </footer>
    {portfolioOpen && createPortal(
      <FooterPortfolioDialog isVi={language === 'vi'} onClose={closePortfolio} />,
      document.body,
    )}
  </>;
}
