import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AuthPage from '../pages/AuthPage.jsx';
import './CinematicAuthDialog.css';
import { readMotionDuration } from '../utils/globalMotionSystem.js';

const prefersReducedMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;

function measureFlight(node, source) {
  // Layout is independent of CSS transforms, so the destination remains
  // correct while the popup is moving, or after changing form mode.
  const width = node.offsetWidth;
  const height = node.offsetHeight;
  const targetX = (window.innerWidth - width) / 2 + width / 2;
  const targetY = (window.innerHeight - height) / 2 + height / 2;
  const anchor = source?.isConnected ? source.getBoundingClientRect() : null;
  const x = anchor?.width ? anchor.left + anchor.width / 2 : window.innerWidth + 30;
  const y = anchor?.height ? anchor.top + anchor.height / 2 : -50;
  node.style.setProperty('--av-auth-flight-x', (x - targetX) + 'px');
  node.style.setProperty('--av-auth-flight-y', (y - targetY) + 'px');
}

export default function CinematicAuthDialog({mode, language, onModeChange, onClose, onLogin, onBeforeGoogle, onGoogleFailure}) {
  const dialog = useRef(null);
  const previous = useRef(null);
  const source = useRef(null);
  const closing = useRef(false);
  const closeTimer = useRef(0);
  const [busy, setBusy] = useState(false);
  const vi = language !== 'en';
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    previous.current = document.activeElement;
    source.current = previous.current?.closest?.('.av-hub-guest-login, .brian-nav__login, [data-guest-destination]')
      || document.querySelector('.av-hub-guest-login, .brian-nav__login');
    node.dataset.flight = 'prepare';
    if (!node.open) node.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closing.current = false;
    measureFlight(node, source.current);
    // Force the resting layout to be calculated before starting the flight.
    void node.offsetHeight;
    node.dataset.flight = prefersReducedMotion() || !readMotionDuration('modal','enter') ? 'rest' : 'enter';
    return () => {
      window.clearTimeout(closeTimer.current);
      if (node.open) node.close();
      document.body.style.overflow = oldOverflow;
      if (previous.current?.isConnected) previous.current.focus({preventScroll:true});
    };
  }, []);
  const finishClose = () => {
    if (!closing.current) return;
    closing.current = false;
    window.clearTimeout(closeTimer.current);
    onClose();
  };
  const dismiss = () => {
    const node = dialog.current;
    if (busy || closing.current || !node) return;
    if (prefersReducedMotion() || !readMotionDuration('modal','exit')) {onClose(); return;}
    closing.current = true;
    // Capture the current interpolated transform so an interrupted entry
    // can reverse smoothly rather than jumping to the final position.
    const current = getComputedStyle(node);
    node.style.setProperty('--av-auth-exit-from', current.transform === 'none' ? 'translate(0px,0px) scale(1)' : current.transform);
    node.style.setProperty('--av-auth-exit-opacity', current.opacity);
    measureFlight(node, source.current);
    node.dataset.flight = 'exit';
    closeTimer.current = window.setTimeout(finishClose, 580);
  };
  return createPortal(<dialog ref={dialog} className="av-auth-dialog" data-motion-managed="" aria-label={mode==='register'?(vi?'Tạo tài khoản':'Create account'):mode==='reset'?(vi?'Quên mật khẩu':'Forgot password'):(vi?'Đăng nhập giáo viên':'Teacher sign in')}
      onAnimationEnd={event => {
        if(event.target !== dialog.current || !dialog.current) return;
        if(event.animationName === 'av-auth-fly-out' || event.animationName === 'av-auth-sheet-out') finishClose();
        else if(!closing.current && (event.animationName === 'av-auth-fly-in' || event.animationName === 'av-auth-sheet-in')) dialog.current.dataset.flight = 'rest';
      }}
      onCancel={event => {event.preventDefault(); dismiss();}}
      onClick={event => {if(event.target===dialog.current) {const rect=dialog.current.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dismiss();}}}>
    <button type="button" className="av-auth-dismiss" disabled={busy} onClick={dismiss} aria-label={vi?'Đóng':'Close'}>×</button>
    <AuthPage popup editorial mode={mode} language={language} onLogin={onLogin} onModeChange={onModeChange} onBeforeGoogle={onBeforeGoogle} onGoogleFailure={onGoogleFailure} onBusyChange={setBusy}/>
  </dialog>,document.body);
}
