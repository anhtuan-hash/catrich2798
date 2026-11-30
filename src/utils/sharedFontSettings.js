import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';

const TABLE = 'brian_global_font_settings';
export const SHARED_FONT_COLUMNS = 'font_preset,custom_font_name,custom_font_url,custom_font_path,custom_font_format,custom_font_size,region_fonts,updated_at';
const read = (client, columns) => client.from(TABLE).select(columns).eq('id', true).maybeSingle();

// Same query and representation across all three readers: the SDK fetch
// layer coalesces concurrent reads and caches the response for five seconds.
// Fall back to the exact legacy projection on missing columns or other errors.
export async function readSharedFontSettings(client, legacyColumns, optimized = mainSiteModulesDisabled) {
  if (!optimized) return read(client, legacyColumns);
  try {
    const result = await read(client, SHARED_FONT_COLUMNS);
    if (!result.error) return result;
  } catch { /* preserve legacy fallback */ }
  return read(client, legacyColumns);
}
