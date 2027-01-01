// Brian OS reserves this chord inside Brian's own document, including editors
// and dialogs. Browser chrome and cross-origin embedded apps remain separate.
export const BRIAN_OS_OPEN_EVENT = 'bes:brian-os-open-space';
export function brianOSShortcutLabel(nav = typeof navigator === 'undefined' ? null : navigator) {
  return /mac|iphone|ipad|ipod/i.test(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || '') ? '⌘ B' : 'Ctrl+B';
}
export function isBrianOSShortcut(event) {
  return Boolean(event && !event.repeat && !event.isComposing && !event.altKey && !event.shiftKey &&
    Boolean(event.ctrlKey) !== Boolean(event.metaKey) && String(event.key).toLowerCase() === 'b');
}
export function requestBrianOSSpace(panel) {
  if (typeof window !== 'undefined') window.dispatchEvent(new CustomEvent(BRIAN_OS_OPEN_EVENT, {detail:{panel}}));
}
export function installBrianOSShortcut(win, toggle) {
  if (!win?.addEventListener) return () => {};
  const handle = event => {
    if (!isBrianOSShortcut(event)) return;
    event.preventDefault();
    event.stopImmediatePropagation?.();
    toggle();
  };
  const frames = new Map();
  // Same-origin embedded Brian pages also receive the shortcut. Never reach
  // into a cross-origin iframe. Reconnect on load if a frame navigates.
  const connect = frame => {
    const old = frames.get(frame);
    if (old) { try { old.removeEventListener('keydown',handle,true); } catch {} frames.delete(frame); }
    try {
      if (frame.contentDocument && frame.contentWindow) {
        frame.contentWindow.addEventListener('keydown',handle,true);
        frames.set(frame,frame.contentWindow);
      }
    } catch {}
  };
  const scan = node => {
    if (node?.tagName === 'IFRAME') connect(node);
    node?.querySelectorAll?.('iframe').forEach(connect);
  };
  const onLoad = event => { if(event.target?.tagName==='IFRAME') connect(event.target); };
  win.addEventListener('keydown',handle,true);
  win.document?.addEventListener?.('load',onLoad,true);
  scan(win.document);
  const observer = win.MutationObserver && win.document?.documentElement ? new win.MutationObserver(records=>{
    for(const record of records) record.addedNodes.forEach(scan);
    for(const [frame,frameWin] of frames) if(!frame.isConnected){
      try{frameWin.removeEventListener('keydown',handle,true)}catch{}frames.delete(frame);
    }
  }) : null;
  observer?.observe(win.document.documentElement,{childList:true,subtree:true});
  return () => {
    win.removeEventListener('keydown',handle,true);
    win.document?.removeEventListener?.('load',onLoad,true);
    observer?.disconnect();
    for(const frameWin of frames.values())try{frameWin.removeEventListener('keydown',handle,true)}catch{}
    frames.clear();
  };
}
