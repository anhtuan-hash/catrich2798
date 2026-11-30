import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';

// Verified from the old project's Storage metadata: each group has matching
// ETag and byte length. Do not deduplicate by display name or extension alone.
const BASE = 'https://xpkbgqdlfonsinriggmj.supabase.co/storage/v1/object/public/brian-global-fonts/';
const groups = [
  ['regions/navigation/1787938980034-PlaywriteES-VariableFont_wght.ttf',
   'regions/pageTitle/1788059691905-PlaywriteES-VariableFont_wght.ttf'],
  ['regions/newswire/1790043463976-PlaywriteBEWALGuides-Regular.ttf',
   'regions/sectionHeading/1790043444526-PlaywriteVN-VariableFont_wght.ttf'],
];
const byUrl = new Map(groups.flatMap((group, index) => group.map(path => [BASE + path, index])));

// Only reuse another currently configured font. Preserve the original URL
// as a CSS fallback in case the other asset is removed or unavailable.
export function regionalFontSources(config, activeConfigs, optimized = mainSiteModulesDisabled) {
  const url = String(config?.url || '');
  if (!optimized || !byUrl.has(url)) return [url];
  const group = byUrl.get(url);
  const available = new Set((activeConfigs || []).map(item => String(item?.url || '')));
  const primary = groups[group].map(path => BASE + path).find(candidate => available.has(candidate));
  return primary && primary !== url ? [primary, url] : [url];
}
