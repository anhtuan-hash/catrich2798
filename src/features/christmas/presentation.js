import { createContext, useContext, useSyncExternalStore } from 'react';
import { isMainBrianHost } from '../../data/mainSiteModulePolicy.js';
import { useNovemberHomeTheme } from '../../utils/novemberHomeTheme.js';
import { CHRISTMAS_PREVIEW, decemberWindow, resolveChristmasDisplay } from './calendar.js';

export const ChristmasDisplay = createContext('off');
export const isChristmasSite = typeof window !== 'undefined' &&
  (isMainBrianHost(window.location.hostname) || import.meta.env.DEV);
const standalone = new Set(['login', 'homeroom-portal', 'classroom-join', 'board-live', 'quest-join', 'slideshow', 'gallery-create', 'qb-practice']);
const idle = () => () => {};
const off = () => 'off';

function calendarState() {
  if (window.location.hash === CHRISTMAS_PREVIEW) return 'preview';
  return decemberWindow().inDecember ? 'december' : 'off';
}

function subscribeCalendar(notify) {
  let timer;
  function sync() {
    clearTimeout(timer);
    notify();
    const now = Date.now();
    timer = window.setTimeout(sync, Math.min(decemberWindow(now).nextChange - now, 2e9));
  }
  sync();
  window.addEventListener('hashchange', sync);
  window.addEventListener('pageshow', sync);
  document.addEventListener('visibilitychange', sync);
  return () => {
    clearTimeout(timer);
    window.removeEventListener('hashchange', sync);
    window.removeEventListener('pageshow', sync);
    document.removeEventListener('visibilitychange', sync);
  };
}

export function useChristmasDisplay(route, tool) {
  const eligible = isChristmasSite && !standalone.has(route) && tool !== 'immersive-gallery';
  const settings = useNovemberHomeTheme(eligible);
  const season = useSyncExternalStore(eligible ? subscribeCalendar : idle, eligible ? calendarState : off, off);
  return eligible ? resolveChristmasDisplay(settings.christmasMode, season === 'december', season === 'preview' && route === 'home') : 'off';
}

// Preserve the saved autumn themes so they can resume when Christmas ends.
export function usePresentedNovemberTheme() {
  const saved = useNovemberHomeTheme();
  const christmas = useContext(ChristmasDisplay);
  return { ...saved, enabled: saved.enabled && christmas === 'off', christmasActive: christmas !== 'off' };
}
