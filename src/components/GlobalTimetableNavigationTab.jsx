import React, { lazy, Suspense, useCallback, useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { X } from 'lucide-react';
import { hasRouteAccess } from '../utils/permissions.js';
import { isAppHiddenForUser } from '../utils/appVisibility.js';
import AppErrorBoundary from './AppErrorBoundary.jsx';
import './GlobalTimetableNavigationTab.css';

const TimetablePage = lazy(() => import('../features/timetable/TimetablePage.jsx'));
const DIALOG_ID = 'brian-global-timetable';

function TimetableDialog({ currentUser, language, onClose, mobile }) {
  const dialogRef = useRef(null);
  const closeRef = useRef(null);
  const vi = language === 'vi';
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return undefined;
    const previousFocus = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    // Native modal top layer keeps the route, video widgets and sticky chrome
    // in place while making the background inert and trapping keyboard focus.
    dialog.showModal();
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();
    return () => {
      if (dialog.open) dialog.close();
      if (document.body.style.overflow === 'hidden') document.body.style.overflow = previousOverflow;
      if (previousFocus?.isConnected && previousFocus !== document.body && !previousFocus.closest('[hidden]')) {
        previousFocus.focus?.({ preventScroll: true });
      } else if (mobile) {
        document.querySelector('.bes-mobile-topbar__menu')?.focus?.({ preventScroll: true });
      }
    };
  }, [mobile]);

  return createPortal(
    <dialog
      ref={dialogRef}
      id={DIALOG_ID}
      className="pek-timetable-modal"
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
        title={vi ? 'Đóng' : 'Close'} onClick={onClose}>
        <X size={20} aria-hidden="true" />
      </button>
      <AppErrorBoundary compact scope="global-timetable" label={vi ? 'thời khóa biểu' : 'timetable'}>
        <Suspense fallback={<div className="pek-timetable-modal__loading" role="status">{vi ? 'Đang tải thời khóa biểu…' : 'Loading timetable…'}</div>}>
          <TimetablePage currentUser={currentUser} language={language} embedded />
        </Suspense>
      </AppErrorBoundary>
    </dialog>,
    document.body,
  );
}

function TimetableNavigation({ currentUser, language, route, mobile }) {
  const [host, setHost] = useState(null);
  const [open, setOpen] = useState(false);
  const close = useCallback(() => setOpen(false), []);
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

  useEffect(() => { setOpen(false); }, [route]);
  return <>
    {host && createPortal(
      <button type="button" className="brian-nav__timetable-tab" data-nav-key="timetable"
        aria-haspopup="dialog" aria-expanded={open} aria-controls={open ? DIALOG_ID : undefined}
        aria-label={vi ? 'Thời khóa biểu' : 'Timetable'} title={vi ? 'Thời khóa biểu' : 'Timetable'}
        onClick={() => setOpen(true)}>{vi ? 'TKB' : 'Schedule'}</button>,
      host, 'global-timetable-navigation-tab',
    )}
    {open && <TimetableDialog currentUser={currentUser} language={language} onClose={close} mobile={mobile} />}
  </>;
}

export default function GlobalTimetableNavigationTab({ currentUser, language = 'vi', route = 'home', mobile = false, appVisibility }) {
  // Match the existing Dashboard timetable exposure, not a new access policy.
  if (!currentUser?.id || currentUser.approved !== true || !hasRouteAccess(currentUser, 'dashboard') ||
      isAppHiddenForUser(appVisibility?.snapshot, currentUser, 'route:dashboard')) return null;
  return <TimetableNavigation key={currentUser.id} currentUser={currentUser} language={language} route={route} mobile={mobile} />;
}
