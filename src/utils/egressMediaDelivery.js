import { optimizedMediaAssets } from './generatedEgressMedia.js';
import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';
export function heroDisplaySource(config, enabled=mainSiteModulesDisabled, assets=optimizedMediaAssets) {
  const url=config?.backgroundUrl||'';
  const candidate=assets[url]?.url;
  return enabled && config?.backgroundType==='image' && typeof candidate==='string' && /^\/egress-media\/[a-f0-9]{32}\.webp$/.test(candidate) ? candidate : url;
}
