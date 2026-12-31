import React, { lazy, Suspense, useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { hasRouteAccess } from '../utils/permissions.js';
import { isAppHiddenForUser } from '../utils/appVisibility.js';
import AppErrorBoundary from './AppErrorBoundary.jsx';
import { readMotionDuration } from '../utils/globalMotionSystem.js';
import './GlobalTimetableNavigationTab.css';
import './GlobalTimetableApprovedLight.css';

const TimetablePage = lazy(() => import('../features/timetable/TimetablePage.jsx'));
const DIALOG_ID = 'brian-global-timetable';

function TimetableDialog({ currentUser, language, closing, onClose, onClosed, mobile, origin }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const vi = language === 'vi';
  useLayoutEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    // Native modal top layer keeps the route, video widgets and sticky chrome
    // in place while making the background inert and trapping keyboard focus.
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    // Commit the hidden starting style before revealing the native modal.
    // A transition (rather than separate keyframes) also reverses smoothly
    // if the user dismisses the dialog before the entrance finishes.
    dialog.getBoundingClientRect();
    dialog.setAttribute('data-visible', '');
    return () => {
      dialog.removeAttribute('data-visible');
      if (dialog.open) dialog.close();
      if (document.body.style.overflow === 'hidden') document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body && !previousFocus.closest('[hidden]')) {
        previousFocus.focus?.({ preventScroll: true });
      } else if (mobile) {
        document.querySelector('.bes-mobile-topbar__menu')?.focus?.({ preventScroll: true });
      }
    };
  }, [mobile]);

  useEffect(() => {
    if (!closing) return undefined;
    // transitionend is the normal path; the timeout also covers interrupted
    // transitions and reduced-motion environments without transition events.
    const duration = readMotionDuration('modal', 'exit');
    const timeout = window.setTimeout(onClosed, duration ? duration + 60 : 0);
    return () => window.clearTimeout(timeout);
  }, [closing, onClosed]);

  return createPortal(
    <dialog
      ref={dialogRef}
      id={DIALOG_ID}
      className="pek-timetable-modal"
      data-bos-origin={origin === 'brian-os' ? 'true' : undefined}
      data-motion-managed=""
      data-closing={closing ? '' : undefined}
      onTransitionEnd={(event) => {
        if (closing && event.target === event.currentTarget && event.propertyName === 'opacity') onClosed();
      }}
      aria-label={vi ? 'Thời khóa biểu' : 'Timetable'}
      onCancel={(event) => { event.preventDefault(); onClose(); }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const rect = event.currentTarget.getBoundingClientRect();
        if (event.clientX < rect.left || event.clientX > rect.right ||
            event.clientY < rect.top || event.clientY > rect.bottom) onClose();
      }}
    >
      <button ref={closeRef} type="button" className="pek-timetable-modal__close"
        aria-label={vi ? 'Đóng thời khóa biểu' : 'Close timetable'}
        title={vi ? 'Đóng' : 'Close'}
        onPointerDown={(event) => {
          // A loading-to-content layout shift can move the close control between
          // press and release. Keep the native click target without closing on down.
          if (origin === 'brian-os' && event.button === 0 && event.isPrimary) {
            try { event.currentTarget.setPointerCapture(event.pointerId); } catch { /* native click remains */ }
          }
        }}
        onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
      <AppErrorBoundary compact scope="global-timetable" label={vi ? 'thời khóa biểu' : 'timetable'}>
        <Suspense fallback={<div className="pek-timetable-modal__loading" role="status">{vi ? 'Đang tải thời khóa biểu…' : 'Loading timetable…'}</div>}>
          <TimetablePage currentUser={currentUser} language={language} embedded modal />
        </Suspense>
      </AppErrorBoundary>
    </dialog>,
    document.body,
  );
}

function TimetableNavigation({ currentUser, language, route, mobile }) {
  const [host, setHost] = useState(null);
  const [phase, setPhase] = useState('closed');
  const open = phase !== 'closed';
  const close = useCallback(() => setPhase(value => value === 'open' ? 'closing' : value), []);
  const finishClose = useCallback(() => setPhase(value => value === 'closing' ? 'closed' : value), []);
  const vi = language === 'vi';

  useEffect(() => {
    const selector = mobile ? '.bes-mobile-bridge-host' : '.bes-top-chrome .brian-nav > .brian-nav__primary';
    let mountedHost = null;
    const connect = () => {
      const next = document.querySelector(selector);
      if (next !== mountedHost) {
        mountedHost = next;
        setHost(next);
      }
    };
    connect();
    const observer = new MutationObserver(() => {
      if (!mountedHost?.isConnected) connect();
    });
    const root = document.querySelector('.bes-top-chrome');
    if (root) observer.observe(root, { childList: true, subtree: true });
    return () => observer.disconnect();
  }, [mobile]);

  useEffect(() => { close(); }, [route, close]);
  useEffect(() => {
    if (route !== 'brian-os') return undefined;
    const open = () => setPhase('open');
    window.addEventListener('bes:brian-os-open-timetable', open);
    return () => window.removeEventListener('bes:brian-os-open-timetable', open);
  }, [route]);
  return <>
    {host && createPortal(
      <button type="button" className="brian-nav__timetable-tab" data-nav-key="timetable"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? DIALOG_ID : undefined}
        aria-label={vi ? 'Thời khóa biểu' : 'Timetable'} title={vi ? 'Thời khóa biểu' : 'Timetable'}
        onClick={() => setPhase('open')}>{vi ? 'TKB' : 'Schedule'}</button>,
      host, 'global-timetable-navigation-tab',
    )}
    {open && <TimetableDialog currentUser={currentUser} language={language} closing={phase === 'closing'} onClose={close} onClosed={finishClose} mobile={mobile} origin={route} />}
  </>;
}

export default function GlobalTimetableNavigationTab({ currentUser, language = 'vi', route = 'home', mobile = false, appVisibility }) {
  // Match the existing Dashboard timetable exposure, not a new access policy.
  if (!currentUser?.id || currentUser.approved !== true || !hasRouteAccess(currentUser, 'dashboard') ||
      isAppHiddenForUser(appVisibility?.snapshot, currentUser, 'route:dashboard')) return null;
  return <TimetableNavigation key={currentUser.id} currentUser={currentUser} language={language} route={route} mobile={mobile} />;
}
