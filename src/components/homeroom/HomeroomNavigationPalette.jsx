import React, { useEffect, useMemo, useRef } from 'react';
import { HOMEROOM_TABS } from '../../data/homeroom.js';
import { LayoutDashboard, Layers3, UsersRound, FolderOpen, CalendarCheck2, Award, ShieldCheck } from 'lucide-react';

const HOMEROOM4_ICONS = Object.freeze({
  overview: LayoutDashboard,
  classes: Layers3,
  students: UsersRound,
  studentRecords: FolderOpen,
  attendance: CalendarCheck2,
  conduct: Award,
  safety: ShieldCheck,
});
function NavigationIcon({ tabKey }) {
  const Icon = HOMEROOM4_ICONS[tabKey] || Layers3;
  return <Icon size={19} strokeWidth={2.35} aria-hidden="true" />;
}
import { isClassTabAllowed, isSubjectClass } from '../../utils/homeroomClassTypes.js';

export default function HomeroomNavigationPalette({
  active,
  setActive,
  language = 'vi',
  currentUser,
  workspace,
  studio = false,
}) {
  const subjectMode = isSubjectClass(workspace);
  const availableTabs = useMemo(
    () => HOMEROOM_TABS.filter((tab) => (
      (!tab.adminOnly || currentUser?.role === 'admin')
      && isClassTabAllowed(tab.key, workspace, currentUser?.role === 'admin')
    )),
    [workspace?.id, workspace?.classProfile?.classType, currentUser?.role],
  );

  const dockRef = useRef(null);
  const scrollRef = useRef(null);

  useEffect(() => {
    const dock = dockRef.current;
    if (!dock || typeof document === 'undefined') return undefined;

    const chrome = document.querySelector('.app-shell[data-route="homeroom"] > .bes-top-chrome');
    let frame = 0;
    let previousTop = '';
    const measure = () => {
      window.cancelAnimationFrame(frame);
      frame = window.requestAnimationFrame(() => {
        const rect = chrome?.getBoundingClientRect();
        const chromeIsVisible = Boolean(rect && rect.bottom > 0 && rect.top < window.innerHeight);
        const nextTop = chromeIsVisible
          ? `${Math.max(8, Math.round(rect.bottom) + 8)}px`
          : 'max(8px, env(safe-area-inset-top))';
        if (nextTop === previousTop) return;
        previousTop = nextTop;
        dock.style.setProperty('--hr-tabs-sticky-top', nextTop);
      });
    };

    const resizeObserver = typeof ResizeObserver === 'function' && chrome
      ? new ResizeObserver(measure)
      : null;
    resizeObserver?.observe(chrome);
    window.addEventListener('scroll', measure, { passive: true });
    window.addEventListener('resize', measure, { passive: true });
    measure();

    return () => {
      window.cancelAnimationFrame(frame);
      resizeObserver?.disconnect();
      window.removeEventListener('scroll', measure);
      window.removeEventListener('resize', measure);
    };
  }, []);

  useEffect(() => {
    const scroller = scrollRef.current;
    const activeButton = scroller?.querySelector('button.active');
    if (!scroller || !activeButton || scroller.scrollWidth <= scroller.clientWidth) return undefined;

    const frame = window.requestAnimationFrame(() => {
      const scrollerRect = scroller.getBoundingClientRect();
      const buttonRect = activeButton.getBoundingClientRect();
      const leftLimit = scrollerRect.left + 12;
      const rightLimit = scrollerRect.right - 12;
      let delta = 0;
      if (buttonRect.left < leftLimit) delta = buttonRect.left - leftLimit;
      else if (buttonRect.right > rightLimit) delta = buttonRect.right - rightLimit;
      if (delta) {
        const reducedMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
        scroller.scrollTo({ left: scroller.scrollLeft + delta, behavior: reducedMotion ? 'auto' : 'smooth' });
      }
    });

    return () => window.cancelAnimationFrame(frame);
  }, [active, subjectMode]);

  if (studio) return <nav ref={dockRef} className="hrs-sidebar-nav" aria-label={language === 'vi' ? 'Chức năng quản lý lớp' : 'Class tools'}>
    <div className="hrs-sidebar-label">{language === 'vi' ? 'KHÔNG GIAN LÀM VIỆC' : 'WORKSPACE'}</div>
    <div ref={scrollRef} className="hrs-sidebar-items">
      {availableTabs.map((tab, index) => <button key={tab.key} type="button" data-tab-key={tab.key}
        className={active === tab.key ? 'active' : ''} aria-current={active === tab.key ? 'page' : undefined}
        aria-controls="hr-workspace-body" onClick={() => setActive(tab.key)}>
        <NavigationIcon tabKey={tab.key}/>
        <span>{subjectMode && tab.key === 'classes' ? (language === 'vi' ? 'Quản lý lớp' : 'Class management') : (language === 'vi' ? tab.titleVi : tab.title)}</span>
        <small aria-hidden="true">{String(index + 1).padStart(2,'0')}</small>
      </button>)}
    </div>
    <div className="hrs-sidebar-foot"><span>HOMEROOM</span><b>STUDIO</b></div>
  </nav>;

  return <div ref={dockRef} className="hr-tabs-dock is-expanded is-pinned">
    <nav className="hr-tabs" aria-label={language === 'vi' ? 'Chức năng quản lý lớp' : 'Class tools'}>
      <div ref={scrollRef} className="hr-tabs-scroll">
        {availableTabs.map((tab) => <button
          key={tab.key}
          type="button"
          data-tab-key={tab.key}
          data-tone={tab.key}
          className={active === tab.key ? 'active' : ''}
          aria-current={active === tab.key ? 'page' : undefined}
          aria-controls="hr-workspace-body"
          onClick={() => setActive(tab.key)}
        >
          <span className="hr-v4-tab-symbol"><NavigationIcon tabKey={tab.key} /></span>
          <b>{subjectMode && tab.key === 'classes'
            ? (language === 'vi' ? 'Quản lý lớp' : 'Class management')
            : (language === 'vi' ? tab.titleVi : tab.title)}</b>
        </button>)}
      </div>
    </nav>
  </div>;
}
