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

function FooterPortfolioDialog({ isVi, onClose }) {
  const closeButtonRef = React.useRef(null);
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

  return (
    <div
      className="bes-portfolio-backdrop"
      onMouseDown={(event) => {
        if (event.target === event.currentTarget) onClose();
      }}
    >
      <section
        className="bes-portfolio-dialog"
        role="dialog"
        aria-modal="true"
        aria-labelledby="bes-portfolio-dialog-title"
      >
        <header className="bes-portfolio-dialog-header">
          <div className="bes-portfolio-dialog-heading">
            <h2 id="bes-portfolio-dialog-title">Portfolio <span aria-hidden="true">·</span> Nguyễn Anh Tuấn</h2>
          </div>
          <a
            className="bes-portfolio-dialog-original"
            href={PORTFOLIO_URL}
            target="_blank"
            rel="noopener noreferrer"
            aria-label={isVi ? 'Mở portfolio gốc trong tab mới' : 'Open original portfolio in a new tab'}
          >
            <span>{isVi ? 'Mở bản gốc' : 'Open original'}</span>
            <span aria-hidden="true">↗</span>
          </a>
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
        <div className="bes-portfolio-frame-wrap">
          <iframe
            className="bes-portfolio-frame"
            title={isVi ? 'Portfolio Nguyễn Anh Tuấn trên Framer' : 'Nguyễn Anh Tuấn Framer portfolio'}
            src={PORTFOLIO_URL}
            loading="eager"
            referrerPolicy="strict-origin-when-cross-origin"
            allowFullScreen
            tabIndex={0}
          />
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
