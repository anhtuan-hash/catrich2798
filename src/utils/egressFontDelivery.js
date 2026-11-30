import { optimizedFontAssets } from './generatedEgressFonts.js';
import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';
import { regionalFontSources } from './egressFontSources.js';
const base='https://xpkbgqdlfonsinriggmj.supabase.co/storage/v1/object/public/brian-global-fonts/';
const ids=new Map([
  ['regions/navigation/1787938980034-PlaywriteES-VariableFont_wght.ttf','ac8a3f2b3a77b72391dc696f1fb0739b'],
  ['regions/pageTitle/1788059691905-PlaywriteES-VariableFont_wght.ttf','ac8a3f2b3a77b72391dc696f1fb0739b'],
  ['regions/newswire/1790043463976-PlaywriteBEWALGuides-Regular.ttf','eb9ba45f2351c34b9aba487db9ce5762'],
  ['regions/sectionHeading/1790043444526-PlaywriteVN-VariableFont_wght.ttf','eb9ba45f2351c34b9aba487db9ce5762'],
].map(([path,id])=>[base+path,id]));
export function regionalFontDelivery(config, activeConfigs, format, optimized=mainSiteModulesDisabled, assets=optimizedFontAssets) {
  const original=regionalFontSources(config,activeConfigs,optimized).map(url=>({url,format}));
  if(!optimized || format!=='truetype')return original;
  const id=ids.get(config?.url), asset=assets[id];
  return id && typeof asset?.url==='string' && /^\/egress-fonts\/[a-f0-9]{64}\.woff2$/.test(asset.url)
    ? [{url:asset.url,format:'woff2'},...original] : original;
}
