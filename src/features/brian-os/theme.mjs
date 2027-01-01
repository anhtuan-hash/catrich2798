// Personal appearance preference only: no auth, permissions, network or Supabase writes.
export const BRIAN_OS_THEME_EVENT = 'bes:brian-os-theme-updated';
export const BRIAN_OS_THEMES = Object.freeze(['hue', 'liquid', 'liquid-night']);
export const DEFAULT_BRIAN_OS_THEME = Object.freeze({ theme: 'hue', motion: true });
export const brianOSThemeKey = userId => 'bes:brian-os-theme-v1:' + encodeURIComponent(String(userId));
export function normalizeBrianOSTheme(value) {
  return {
    theme: BRIAN_OS_THEMES.includes(value?.theme) ? value.theme : DEFAULT_BRIAN_OS_THEME.theme,
    motion: typeof value?.motion === 'boolean' ? value.motion : DEFAULT_BRIAN_OS_THEME.motion,
  };
}
export function readBrianOSTheme(userId, storage) {
  if (!userId) return normalizeBrianOSTheme(null);
  try { return normalizeBrianOSTheme(JSON.parse(storage.getItem(brianOSThemeKey(userId)) || 'null')); }
  catch { return normalizeBrianOSTheme(null); }
}
export function writeBrianOSTheme(userId, value, storage) {
  const preference = normalizeBrianOSTheme(value);
  if (!userId) return false;
  try { storage.setItem(brianOSThemeKey(userId), JSON.stringify(preference)); return true; }
  catch { return false; }
}
