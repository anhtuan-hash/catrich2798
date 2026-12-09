import React, { useEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import AuthPage from '../pages/AuthPage.jsx';
import './CinematicAuthDialog.css';

export default function CinematicAuthDialog({mode, language, onModeChange, onClose, onLogin, onBeforeGoogle, onGoogleFailure}) {
  const dialog = useRef(null);
  const previous = useRef(null);
  const [busy, setBusy] = useState(false);
  const vi = language !== 'en';
  useEffect(() => {
    const node = dialog.current;
    if (!node) return;
    previous.current = document.activeElement;
    if (!node.open) node.showModal();
    const oldOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    return () => {
      if (node.open) node.close();
      document.body.style.overflow = oldOverflow;
      if (previous.current?.isConnected) previous.current.focus({preventScroll:true});
    };
  }, []);
  const dismiss = () => { if (!busy) onClose(); };
  return createPortal(<dialog ref={dialog} className="av-auth-dialog" aria-label={mode==='register'?(vi?'Tạo tài khoản':'Create account'):mode==='reset'?(vi?'Quên mật khẩu':'Forgot password'):(vi?'Đăng nhập giáo viên':'Teacher sign in')}
      onCancel={event => {event.preventDefault(); dismiss();}}
      onClick={event => {if(event.target===dialog.current) {const rect=dialog.current.getBoundingClientRect(); if(event.clientX<rect.left||event.clientX>rect.right||event.clientY<rect.top||event.clientY>rect.bottom)dismiss();}}}>
    <button type="button" className="av-auth-dismiss" disabled={busy} onClick={dismiss} aria-label={vi?'Đóng':'Close'}>×</button>
    <AuthPage popup editorial mode={mode} language={language} onLogin={onLogin} onModeChange={onModeChange} onBeforeGoogle={onBeforeGoogle} onGoogleFailure={onGoogleFailure} onBusyChange={setBusy}/>
  </dialog>,document.body);
}
