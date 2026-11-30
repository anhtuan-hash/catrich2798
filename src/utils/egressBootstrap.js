import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';

// Keep the standalone museum's original schedule. On the main site, run a
// single bootstrap at a time, retrying only when it fails or returns no row.
export function scheduleEgressBootstrap(run, timers, {
  optimized = mainSiteModulesDisabled,
  schedule = (fn, delay) => window.setTimeout(fn, delay),
  delays = [0, 900, 2800, 8000],
} = {}) {
  if (!optimized) {
    delays.forEach(delay => timers.push(schedule(run, delay)));
    return;
  }
  const attempt = index => {
    if (index >= delays.length) return;
    const delay = index ? delays[index] - delays[index - 1] : delays[index];
    timers.push(schedule(async () => {
      let successful = false;
      try { successful = (await run()) === true; } catch { /* retry */ }
      if (!successful) attempt(index + 1);
    }, delay));
  };
  attempt(0);
}
