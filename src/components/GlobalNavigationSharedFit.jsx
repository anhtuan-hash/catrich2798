import { useEffect } from 'react';

// Scale only inter-tab whitespace to fit the real available width.
// A fixed media-query padding cannot account for long custom fonts, late
// portal-mounted buttons or the live clock/weather/account island.
const DENSITIES = [
  { key: 'comfortable', itemPad: 8, tabGap: 3, chromeGap: 10, brandPad: 12 },
  { key: 'balanced', itemPad: 6, tabGap: 2, chromeGap: 8, brandPad: 10 },
  { key: 'compact', itemPad: 4, tabGap: 1, chromeGap: 6, brandPad: 8 },
  { key: 'minimum', itemPad: 2, tabGap: 0, chromeGap: 4, brandPad: 6 },
];

function applyDensity(nav, rail, density) {
  nav.style.setProperty('--av-nav-chrome-gap', `${density.chromeGap}px`);
  nav.style.setProperty('--av-nav-brand-pad', `${density.brandPad}px`);
  rail.style.setProperty('--av-nav-gap', `${density.tabGap}px`);
  rail.style.setProperty('--av-nav-item-pad', `${density.itemPad}px`);
  rail.dataset.avNavDensity = density.key;
}

function naturalWidth(rail) {
  const style = window.getComputedStyle(rail);
  const children = Array.from(rail.children).filter((element) => {
    const computed = window.getComputedStyle(element);
    return computed.display !== 'none' && computed.position !== 'absolute' && element.offsetWidth > 0;
  });
  const gap = Number.parseFloat(style.columnGap || style.gap) || 0;
  const left = Number.parseFloat(style.paddingLeft) || 0;
  const right = Number.parseFloat(style.paddingRight) || 0;
  // Portal wrappers may still have a historical fixed width smaller than
  // their visible child label. Measure whichever actually needs more space.
  const itemWidths = children.map((element) => {
    const button = element.matches('.brian-nav__utility-slot')
      ? element.querySelector(':scope > button') : null;
    return Math.max(element.offsetWidth, button?.offsetWidth || 0);
  });
  return itemWidths.reduce((sum, width) => sum + width, left + right)
    + Math.max(0, children.length - 1) * gap;
}

function revealActiveTab(rail) {
  const active = rail.querySelector(
    ':scope > .is-active, :scope > [aria-current="page"], ' +
    ':scope > .brian-nav__utility-slot > .is-active, ' +
    ':scope > .brian-nav__utility-slot > [aria-current="page"]',
  );
  if (!active) return;
  const visible = rail.getBoundingClientRect();
  const target = active.getBoundingClientRect();
  if (target.right > visible.right - 4) {
    rail.scrollLeft += target.right - visible.right + 8;
  } else if (target.left < visible.left + 4) {
    rail.scrollLeft -= visible.left + 8 - target.left;
  }
}

export default function GlobalNavigationSharedFit({ route, mobile = false }) {
  useEffect(() => {
    if (mobile || typeof window === 'undefined') return undefined;

    let disposed = false;
    let frame = 0;
    let retry = 0;
    let nav = null;
    let rail = null;
    let mutationObserver = null;
    let resizeObserver = null;
    let rootObserver = null;
    let lastFitSignature = "";

    const fit = () => {
      if (!nav?.isConnected || !rail?.isConnected || rail.clientWidth === 0) return;
      const signature=[nav.clientWidth,rail.clientWidth,nav.querySelector('.brian-nav__actions')?.offsetWidth,rail.textContent,
        rail.querySelector('.is-active,[aria-current="page"]')?.textContent].join('|');
      if(signature===lastFitSignature)return;
      let fits = false;
      for (const density of DENSITIES) {
        applyDensity(nav, rail, density);
        // Read layout only after the currently chosen spacing has applied.
        if (naturalWidth(rail) <= rail.clientWidth - 1) {
          fits = true;
          break;
        }
      }
      rail.dataset.avNavOverflow = fits ? 'false' : 'true';
      lastFitSignature=[nav.clientWidth,rail.clientWidth,nav.querySelector('.brian-nav__actions')?.offsetWidth,rail.textContent,rail.querySelector('.is-active,[aria-current="page"]')?.textContent].join('|');
      if (fits) {
        // Drop residual scroll offsets from the previously selected route.
        if (rail.scrollLeft !== 0) rail.scrollLeft = 0;
      } else {
        // Only a genuinely narrow screen scrolls, and its active link stays reachable.
        revealActiveTab(rail);
      }
    };

    const schedule = () => {
      if (disposed || frame) return;
      frame = window.requestAnimationFrame(() => {
        frame = 0;
        if (!rail?.isConnected) attach();
        else fit();
      });
    };

    const attach = () => {
      if (disposed) return;
      const nextNav = document.querySelector('.app-shell[data-route] .bes-top-chrome .brian-nav');
      const nextRail = nextNav?.querySelector(':scope > .brian-nav__primary');
      if (!nextNav || !nextRail) {
        if (retry++ < 90) frame = window.requestAnimationFrame(() => { frame = 0; attach(); });
        return;
      }
      if (nav === nextNav && rail === nextRail) {
        schedule();
        return;
      }
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      nav = nextNav;
      rail = nextRail;
      lastFitSignature="";
      mutationObserver = new MutationObserver(schedule);
      mutationObserver.observe(rail, {
        childList: true,
        subtree: true,
        attributes: true,
        attributeFilter: ['class', 'data-nav-key'],
      });
      if (typeof ResizeObserver !== 'undefined') {
        resizeObserver = new ResizeObserver(schedule);
        [nav, rail, nav.querySelector('.brian-nav__brand'),
          nav.querySelector('.brian-nav__actions')].filter(Boolean)
          .forEach((element) => resizeObserver.observe(element));
      }
      schedule();
    };

    attach();
    rootObserver = new MutationObserver(() => {
      if (!nav?.isConnected || !rail?.isConnected) attach();
    });
    const root = document.getElementById('root');
    if (root) rootObserver.observe(root, { childList: true, subtree: true });

    window.addEventListener('resize', schedule, { passive: true });
    window.addEventListener('hashchange', schedule);
    document.fonts?.addEventListener?.('loadingdone', schedule);
    document.fonts?.ready?.then(schedule).catch(() => {});

    return () => {
      disposed = true;
      if (frame) window.cancelAnimationFrame(frame);
      mutationObserver?.disconnect();
      resizeObserver?.disconnect();
      rootObserver?.disconnect();
      window.removeEventListener('resize', schedule);
      window.removeEventListener('hashchange', schedule);
      document.fonts?.removeEventListener?.('loadingdone', schedule);
    };
  }, [mobile, route]);

  return null;
}

