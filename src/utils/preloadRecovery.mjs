// Fail closed if sessionStorage cannot persist the retry marker. The original
// Vite error must propagate to React rather than become an undefined module.
export const PRELOAD_RECOVERY_KEY = 'bes-vite-preload-recovery-v1086';
export function claimPreloadRecovery(storage, now = Date.now(), cooldown = 60_000) {
  try {
    if (!Number.isFinite(now) || now < 0) return false;
    const raw = storage.getItem(PRELOAD_RECOVERY_KEY);
    if (raw !== null) {
      const previous = Number(raw);
      if (!Number.isFinite(previous) || now - previous < cooldown) return false;
    }
    storage.setItem(PRELOAD_RECOVERY_KEY, String(now));
    return true;
  } catch { return false; }
}
