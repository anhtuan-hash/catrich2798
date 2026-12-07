import { useEffect } from 'react';
import './motion.css';

// Deliberate allowlist. Never animate route containers, hero media, forms,
// tables, overlays, editors, or logos. No application state or I/O.
export const MOTION_TARGETS = Object.freeze({
  home: [
    ['.bha-home--hue-editorial .bha-practice__editorial-copy', 'rise'],
    ['.bha-home--hue-editorial .bha-practice__editorial-rule', 'line'],
    ['.bha-home--hue-editorial .bha-folio-grade__masthead', 'rise', 75],
    ['.bha-home--hue-editorial .bha-folio-grade__art', 'mask'],
    ['.bha-home--hue-editorial .bha-tools > header h2', 'rise'],
    ['.bha-home--hue-editorial .bha-tool-icon', 'fade', 75],
    ['.bes-mobile-home__premium-practice-head h2', 'rise'],
  ],
  dashboard: [['.gd-hue-editorial .bwp-heading', 'rise'], ['.gd-hue-editorial .bwp-stat', 'fade', 75], ['.gd-hue-editorial .dnh-title', 'rise']],
  apps: [['.apps-directory--hue .apps-directory-group-heading', 'rise'], ['.apps-directory--hue .editorial-app-card-icon', 'fade', 75]],
  'assessment-core': [['.qb-shell .qb-section-head', 'fade'], ['.qb-shell .qb-card-meta', 'fade', 75]],
  settings: [['.settings-google-section-heading', 'fade']],
  login: [['.hue-page .hue-title', 'fade']],
  register: [['.auth-google-form-header', 'fade']],
  tool: [['.qb-shell .qb-section-head', 'fade'], ['.qb-shell .qb-card-meta', 'fade', 75], ['.thpt-library-heading h2', 'rise'], ['.thpt-card-icon', 'fade', 75], ['.gbmac-roster-heading h2', 'fade'], ['.lcs-arcade-titlecopy', 'fade']],
});
const EXCLUDED = '[role="dialog"],[aria-modal="true"],[hidden], [inert], .is-editing,.is-launcher-editing,.hero-cms,.hero-cms--editor-preview,.launcher-admin-panel,.settings-launcher-drawer';
const FOOTER_ROUTES = new Set(['home','dashboard','apps','assessment-core','settings','login','register','homeroom','tool','news','library','resource-library']);
export function installHueMotion({route, reduced, doc = document, win = window}) {
  if (reduced || !win.IntersectionObserver || !win.MutationObserver ||
      doc.documentElement.dataset.performance === 'low' ||
      win.matchMedia?.('(prefers-reduced-motion: reduce)').matches) return () => {};
  const main = doc.getElementById('bes-main-content');
  const shell = main?.closest('.app-shell');
  if (!main || !shell || shell.dataset.christmas === 'on') return () => {};
  const specs = MOTION_TARGETS[route] || [];
  const seen = new WeakSet();
  const pending = new Map();
  const running = new Set();
  const motionAllowed = () => doc.documentElement.dataset.performance !== 'low' &&
    !win.matchMedia?.('(prefers-reduced-motion: reduce)').matches &&
    shell.dataset.christmas !== 'on';
  function clear(node) {
    node.removeAttribute('data-him-motion');
    node.style.removeProperty('--him-delay');
    node.removeEventListener('animationend', end);
    node.removeEventListener('animationcancel', end);
    running.delete(node);
  }
  function end(event) {
    if (event.animationName?.startsWith('him-')) clear(event.currentTarget);
  }
  const observer = new win.IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!entry.isIntersecting) continue;
      const node = entry.target;
      const spec = pending.get(node);
      observer.unobserve(node);
      pending.delete(node);
      if (!spec || !node.isConnected || !motionAllowed() || node.closest(EXCLUDED)) continue;
      const [kind, delay] = spec;
      node.style.setProperty('--him-delay', delay + 'ms');
      node.addEventListener('animationend', end);
      node.addEventListener('animationcancel', end);
      running.add(node);
      node.setAttribute('data-him-motion', kind);
    }
  }, { threshold: 0.12 });
  function add(node, kind, delay = 0) {
    if (seen.has(node) || node.closest(EXCLUDED)) return;
    seen.add(node);
    pending.set(node, [kind, delay]);
    observer.observe(node);
  }
  function scan(root) {
    if (root.nodeType !== 1) return;
    for (const [selector, kind, stagger = 0] of specs) {
      if (root.matches(selector)) add(root, kind);
      root.querySelectorAll(selector).forEach((node, index) => add(node, kind, Math.min(index, 4) * stagger));
    }
  }
  scan(main);
  // The route may be lazy-mounted; inspect only newly inserted subtrees.
  const mutation = new win.MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) scan(node);
    for (const node of pending.keys()) if (!node.isConnected) {
      observer.unobserve(node); pending.delete(node);
    }
    for (const node of running) if (!node.isConnected) clear(node);
  });
  mutation.observe(main, { childList: true, subtree: true });
  if (FOOTER_ROUTES.has(route)) {
    const footerRule = shell.querySelector('.hue-footer-grid');
    if (footerRule) add(footerRule, 'footer');
  }
  return () => {
    mutation.disconnect(); observer.disconnect(); pending.clear();
    for (const node of running) clear(node);
  };
}
export default function useHueMotion(route, enabled, performance, routeKey) {
  useEffect(() => {
    if (!enabled) return;
    return installHueMotion({route, reduced: performance === 'low'});
  }, [route, enabled, performance, routeKey]);
}
