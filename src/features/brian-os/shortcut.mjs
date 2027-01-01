// Brian OS uses the conventional platform modifier while leaving text editing,
// IME composition, modal workflows and unauthorized sessions untouched.
const EDITABLE = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="searchbox"], [role="combobox"]';
const MODAL = 'dialog[open], [role="dialog"][aria-modal="true"], [role="alertdialog"][aria-modal="true"]';

export function brianOSShortcutLabel(nav = typeof navigator === 'undefined' ? null : navigator) {
  return /mac|iphone|ipad|ipod/i.test(nav?.userAgentData?.platform || nav?.platform || nav?.userAgent || '') ? '⌘ B' : 'Ctrl+B';
}

export function isBrianOSShortcut(event, doc) {
  if (!event || event.defaultPrevented || event.repeat || event.isComposing || event.altKey || event.shiftKey ||
      Boolean(event.ctrlKey) === Boolean(event.metaKey) || String(event.key).toLowerCase() !== 'b') return false;
  if (doc?.designMode?.toLowerCase() === 'on') return false;
  const path = event.composedPath?.() || [event.target];
  if ([...path, doc?.activeElement].some(node => node?.isContentEditable || node?.closest?.(EDITABLE))) return false;
  // Do not unexpectedly close or navigate away from an active modal/editor.
  if ([...(doc?.querySelectorAll?.(MODAL) || [])].some(node => node.getClientRects().length > 0 && !node.closest('[hidden], [inert], [aria-hidden="true"]'))) return false;
  return true;
}

export function installBrianOSShortcut(win, open) {
  if (!win?.addEventListener) return () => {};
  const handle = event => {
    if (!isBrianOSShortcut(event, win.document)) return;
    event.preventDefault();
    open();
  };
  win.addEventListener('keydown', handle);
  return () => win.removeEventListener('keydown', handle);
}
