import React, { useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AuthPage from '../pages/AuthPage.jsx';
import './CinematicAuthDialog.css';
import { readMotionDuration } from '../utils/globalMotionSystem.js';

const motionDisabled = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  || document.documentElement.dataset.motionEnabled === 'false';
const EXIT_FALLBACK_MS = 400;

export default function CinematicAuthDialog({mode, language, onModeChange, onClose, onLogin, onBeforeGoogle, onGoogleFailure}) {
  const dialog = useRef(null);
  const previous = useRef(null);
  const closing = useRef(false);
  const closeTimer = useRef(0);
  const entryFrame = useRef(0);
  const entryPaint = useRef(0);
  const [busy, setBusy] = useState(false);
  const vi = language !== 'en';
  useLayoutEffect(() => {
    const node = dialog.current;
    if (!node) return;
    previous.current = document.activeElement;
    const root = document.documentElement;
    const oldMotionState = root.getAttribute('data-av-auth-overlay');
    root.setAttribute('data-av-auth-overlay', 'true');
    node.dataset.flight = 'prepare';
    if (!node.open) node.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closing.current = false;
    // Establish the initial top-layer styles on a separate frame, without
    // synchronous geometry reads or a forced layout. CSS owns interpolation.
    if (motionDisabled() || !readMotionDuration('modal','enter')) node.dataset.flight = 'rest';
    else entryFrame.current = requestAnimationFrame(() => {
      entryPaint.current = requestAnimationFrame(() => {
        if (!closing.current && node.open) node.dataset.flight = 'enter';
      });
    });
    const reopen = () => {
      if (!closing.current) return;
      closing.current = false;
      window.clearTimeout(closeTimer.current);
      node.dataset.flight = (motionDisabled() || !readMotionDuration('modal','enter')) ? 'rest' : 'enter';
    };
    window.addEventListener('av-open-auth-dialog', reopen);
    return () => {
      window.removeEventListener('av-open-auth-dialog', reopen);
      cancelAnimationFrame(entryFrame.current);
      cancelAnimationFrame(entryPaint.current);
      if (oldMotionState === null) root.removeAttribute('data-av-auth-overlay');
      else root.setAttribute('data-av-auth-overlay', oldMotionState);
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
    if (motionDisabled() || !readMotionDuration('modal','exit')) {onClose(); return;}
    closing.current = true;
    cancelAnimationFrame(entryFrame.current);
    cancelAnimationFrame(entryPaint.current);
    // Transition reversal starts at the current compositor value. No
    // getComputedStyle/offsetWidth/anchor measurements on the close path.
    node.dataset.flight = 'exit';
    closeTimer.current = window.setTimeout(finishClose, EXIT_FALLBACK_MS);
  };
  return createPortal(<dialog ref={dialog} className="av-auth-dialog" data-motion-managed="" aria-label={mode==='register'?(vi?'Tạo tài khoản':'Create account'):mode==='reset'?(vi?'Quên mật khẩu':'Forgot password'):(vi?'Đăng nhập giáo viên':'Teacher sign in')}
      onTransitionEnd={event => {
        if(event.target !== dialog.current || event.nativeEvent?.pseudoElement || event.propertyName !== 'transform' || !dialog.current) return;
        if(closing.current && dialog.current.dataset.flight === 'exit') finishClose();
        else if(!closing.current && dialog.current.dataset.flight === 'enter') dialog.current.dataset.flight = 'rest';
      }}
      onCancel={event => {event.preventDefault(); dismiss();}}
      onClick={event => {if(event.target===dialog.current) {const rect=dialog.current.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dismiss();}}}>
    <button type="button" className="av-auth-dismiss" disabled={busy} onClick={dismiss} aria-label={vi?'Đóng':'Close'}>×</button>
    <AuthPage popup editorial mode={mode} language={language} onLogin={onLogin} onModeChange={onModeChange} onBeforeGoogle={onBeforeGoogle} onGoogleFailure={onGoogleFailure} onBusyChange={setBusy}/>
  </dialog>,document.body);
}
