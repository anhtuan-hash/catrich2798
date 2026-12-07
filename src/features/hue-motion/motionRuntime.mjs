// Huế in Motion — DOM-only, no React state, no remote I/O.
export const MOTION_TARGETS = Object.freeze({
  home: [
    ['.we-wrap .we-masthead', 'block'],
    ['.we-wrap .we-copy', 'block'],
    ['.we-wrap .we-picture > img', 'mask'],
    ['.bhs-home .bhs-home__header', 'block'],
    ['.bhs-home .bhs-home__story-panel', 'block'],
    ['.bha-home--editorial-v3 .bha-practice__editorial-header', 'block'],
    ['.bha-home--editorial-v3 .bha-practice__editorial-rule i', 'line'],
    ['.bha-home--editorial-v3 .bha-grades--folio > .bha-folio-grade', 'block', 100],
    ['.bha-home--editorial-v3 .bha-tools > header', 'block'],
    ['.bha-home--editorial-v3 .bha-tool', 'block', 70],
    ['.bes-mobile-home.is-premium .bes-mobile-home__premium-practice-head', 'block'],
    ['.bes-mobile-home.is-premium .bes-mobile-home__grade-card', 'block', 85],
    ['.bes-mobile-home.is-premium .bes-mobile-home__practice-card', 'block', 60],
  ],
  dashboard: [['.gd-page .bwp-top', 'block'], ['.gd-page .bwp-stat', 'block', 85], ['.gd-page .bwp-next', 'block'], ['.gd-page .dnh-head', 'block'], ['.gd-page .dnh-featured-copy', 'block'], ['.gd-page .dnh-story-copy', 'rise', 70]],
  apps: [['.apps-directory-native .apps-directory-group-heading', 'block'], ['.apps-directory-native .editorial-app-card', 'block', 75], ['.apps-directory-native .flat-app-window-card', 'block', 75]],
  homeroom: [['.hr4-command-heading__copy h2', 'fade'], ['.hr4-panel-header h3', 'fade']],
  'assessment-core': [['.qb-shell .qb-section-head h2', 'fade'], ['.qb-shell .qb-card-meta', 'fade', 75]],
  settings: [['.settings-google-section-heading h2', 'fade'], ['.settings-m3-card-head h3', 'fade']],
  login: [['.hue-page .hue-title', 'fade']],
  register: [['.auth-google-form-header h1', 'fade']],
  tool: [['.qb-shell .qb-section-head h2', 'fade'], ['.qb-shell .qb-card-meta', 'fade', 75], ['.thpt-library-heading h2', 'rise'], ['.thpt-card-icon', 'fade', 75], ['.gbmac-roster-heading h2', 'fade'], ['.lcs-arcade-titlecopy', 'fade'], ['.bt-page-head h2', 'fade']],
});
const EXCLUDED = '[role="dialog"],[aria-modal="true"],[hidden],[inert],.is-editing,.is-launcher-editing,.is-launcher-edit-mode,.hero-cms,.hero-cms--editor-preview,.launcher-admin-panel,.settings-launcher-drawer';
export function installHueMotion({route, reduced, doc = document, win = window}) {
  const noop = () => {};
  if (reduced || !win.IntersectionObserver || !win.MutationObserver) return noop;
  const main = doc.getElementById('bes-main-content');
  const shell = main?.closest('.app-shell');
  if (!main || !shell) return noop;
  const root = doc.documentElement;
  const media = win.matchMedia?.('(prefers-reduced-motion: reduce)');
  const allowed = () => !media?.matches && root.dataset.performance !== 'low' &&
    root.dataset.motionEnabled !== 'false';
  const nativeScrub = !!win.CSS?.supports?.('animation-timeline: view()') && !!win.CSS?.supports?.('view-timeline-name: --him-world');
  const specs = [...(MOTION_TARGETS[route] || [])];
  if (route === 'home' && !nativeScrub) specs.push(['.we-wrap .we-featured .we-picture', 'block']);
  const seen = new WeakSet();
  const pending = new Map();
  const running = new Map();
  let active = false;
  const isRepeat = kind => kind === 'block';
  function clear(node) {
    const timer = running.get(node);
    if (timer !== undefined) win.clearTimeout(timer);
    node.removeAttribute('data-him-motion');
    node.style.removeProperty('--him-delay');
    node.removeEventListener('animationend', end);
    node.removeEventListener('animationcancel', end);
    node.removeEventListener('focusin', focus);
    running.delete(node);
  }
  function focus(event) { clear(event.currentTarget); }
  function end(event) {
    if (event.target === event.currentTarget && event.animationName?.startsWith('him-')) clear(event.currentTarget);
  }
  const observer = new win.IntersectionObserver(entries => {
    for (const entry of entries) {
      if (!active) continue;
      const node = entry.target;
      const spec = pending.get(node);
      if (!spec) continue;
      if (!node.isConnected || node.closest(EXCLUDED)) {
        observer.unobserve(node); pending.delete(node); continue;
      }
      // Ignore geometry changes caused by our own temporary transform.
      // Otherwise an entering card can repeatedly trigger its own observer.
      if (running.has(node)) continue;
      // Native observer intersection also respects nested scrolling and clipping.
      // Initially visible content stays still until it leaves and re-enters.
      const visible = entry.isIntersecting && entry.intersectionRatio >= 0.12;
      if (!visible) {
        if (!spec.repeat || !entry.isIntersecting) {
          spec.armed = true;
        }
        continue;
      }
      if (!spec.armed || !allowed()) continue;
      const { kind, delay } = spec;
      // Do not initiate an image load. Reconsider only on a later viewport entry.
      if (kind === 'mask' && node.tagName === 'IMG' && (!node.complete || !node.naturalWidth)) continue;
      if (node.contains(doc.activeElement)) continue;
      if (spec.repeat) {
        spec.armed = false;
      } else {
        observer.unobserve(node);
        pending.delete(node);
        seen.add(node);
      }
      node.style.setProperty('--him-delay', delay + 'ms');
      node.addEventListener('animationend', end);
      node.addEventListener('animationcancel', end);
      node.addEventListener('focusin', focus);
      running.set(node, win.setTimeout(() => clear(node), 1500 + delay));
      node.setAttribute('data-him-motion', kind);
    }
  }, { threshold: [0, 0.12] });
  function add(node, kind, delay = 0) {
    if (seen.has(node) || pending.has(node) || node.closest(EXCLUDED)) return;
    pending.set(node, {kind, delay, repeat: isRepeat(kind), armed: route === 'login' || route === 'register'});
    observer.observe(node);
  }
  function scan(target) {
    if (!active || target.nodeType !== 1) return;
    for (const [selector, kind, stagger = 0] of specs) {
      if (target.matches(selector)) add(target, kind);
      target.querySelectorAll(selector).forEach((node, index) => add(node, kind, Math.min(index, 3) * stagger));
    }
  }
  const mutation = new win.MutationObserver(records => {
    for (const record of records) for (const node of record.addedNodes) if (node.nodeType === 1) scan(node);
    for (const node of pending.keys()) if (!node.isConnected) {
      observer.unobserve(node); pending.delete(node);
    }
    for (const node of running.keys()) if (!node.isConnected) clear(node);
  });
  function stop() {
    active = false;
    mutation.disconnect(); observer.disconnect();
    pending.clear();
    for (const node of running.keys()) clear(node);
    shell.removeAttribute('data-him-active');
  }
  function sync() {
    if (!allowed()) { stop(); return; }
    if (active) return;
    active = true;
    shell.setAttribute('data-him-active', 'true');
    scan(main);
    const footerRule = shell.querySelector('.hue-footer-grid');
    if (footerRule) {
      add(footerRule, 'footer');
      footerRule.querySelectorAll('.hue-profile h2,.hue-qualifications h2').forEach((node, index) => add(node, 'block', index * 90));
    }
    mutation.observe(main, { childList: true, subtree: true });
  }
  media?.addEventListener?.('change', sync);
  win.addEventListener('bes-global-motion-updated', sync);
  sync();
  return () => {
    media?.removeEventListener?.('change', sync);
    win.removeEventListener('bes-global-motion-updated', sync);
    stop();
  };
}
