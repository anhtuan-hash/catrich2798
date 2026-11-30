// Cross-tab messages carry only table names, never rows, tokens or user IDs.
export const PRESENTATION_INVALIDATION_TABLES = new Set([
  'brian_global_font_settings', 'brian_global_motion_settings',
  'brian_global_display_settings', 'bes_navigation_theme_settings',
  'lesson_check_hero_public', 'weekly_practice_items',
]);
export function invalidationMessage(table) {
  return PRESENTATION_INVALIDATION_TABLES.has(table) ? { type:'invalidate', table } : null;
}
export function receiveInvalidation(message, invalidate) {
  if (message?.type !== 'invalidate' || !PRESENTATION_INVALIDATION_TABLES.has(message.table)) return false;
  invalidate(message.table);
  return true;
}
export function publicWeeklyReadTtl(url) {
  try {
    const u = new URL(url);
    return u.pathname === '/rest/v1/weekly_practice_items'
      && u.searchParams.get('status') === 'eq.published'
      && !u.searchParams.has('or') && !u.searchParams.has('and')
      ? 2000 : 0;
  } catch { return 0; }
}
export function newerChromeSnapshot(current, next) {
  const newer = Date.parse(next?.updatedAt || '');
  const older = Date.parse(current?.updatedAt || '');
  return Number.isFinite(newer) && (!Number.isFinite(older) || newer >= older)
    && typeof next?.showActionDock === 'boolean' && typeof next?.showNewswire === 'boolean';
}
