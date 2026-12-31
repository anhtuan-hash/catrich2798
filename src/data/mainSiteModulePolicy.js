// Only retire the legacy modules on the main site. The museum has its own
// Vercel project but shares this repository, so never use a global kill switch.
export function isMainBrianHost(host = '') {
  const hostname = String(host).trim().toLowerCase().replace(/:\d+$/, '');
  return ['esl-brian.vercel.app', 'esl-pek.vercel.app', 'catrich2798-abc-721c.vercel.app'].includes(hostname)
    || /^catrich2798-[a-z0-9-]+-abc-721c\.vercel\.app$/.test(hostname)
    // Exact branch alias only; preserve the sandbox adapter's existing anchor.
    || hostname === 'catrich2798-git-preview-brian-os-v1-totienganhpek-1590.vercel.app'
    || hostname === 'catrich2798-git-preview-auth-fluid-mo-e6d353-totienganhpek-1590.vercel.app'
    || /^catrich2798-git-preview-koi-garden(?:-[a-z0-9]+)*-totienganhpek-1590\.vercel\.app$/.test(hostname);
}
export const mainSiteModulesDisabled = typeof window !== 'undefined' && isMainBrianHost(window.location.hostname);
export function isMainSiteDisabledPath(path) {
  if (!mainSiteModulesDisabled) return false;
  const normalized = String(path || '').trim().toLowerCase()
    .replace(/^#?\/?/, '').split(/[?&]/)[0].replace(/\/+$/, '')
    .replace(/^(?:route|tool)[/:]/, '');
  return ['attendance', 'immersive-gallery', 'gallery-create', 'museum-lab', 'nguyen-anh-tuan-bai-du-thi-stem-steam-day-hoc-so-2026-2027'].some(key => normalized === key || normalized.startsWith(key + '/'));
}

// Restore the standalone slideshow only. The homepage slideshow remains off;
// slideshow requests outside its own route stay blocked to avoid background egress.
export function isSlideshowRoute(hash='') {
  return /^#\/?slideshow(?:[?&]|$)/i.test(String(hash));
}
export function isLegacyModuleRequestBlocked(path,hash='') {
  const storage=/^\/storage\/v1\/(?:object|render\/image)\/(?:public\/|sign\/|authenticated\/)?(brian-slideshows|brian-slideshow-html|brian-gallery-private|museum-artwork-private)(?:\/|$)/.exec(path);
  if(storage)return ['brian-slideshows','brian-slideshow-html'].includes(storage[1])?!isSlideshowRoute(hash):true;
  if(/^\/rest\/v1\/(?:rpc\/)?bes_slideshow(?:_|$)/.test(path))return !isSlideshowRoute(hash);
  return /^\/rest\/v1\/(?:rpc\/)?(?:bes_|brian_)?(?:museum|gallery)_/.test(path);
}

