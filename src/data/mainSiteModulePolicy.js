// Only retire the legacy modules on the main site. The museum has its own
// Vercel project but shares this repository, so never use a global kill switch.
export function isMainBrianHost(host = '') {
  const hostname = String(host).trim().toLowerCase().replace(/:\d+$/, '');
  return ['esl-brian.vercel.app', 'esl-pek.vercel.app', 'catrich2798-abc-721c.vercel.app'].includes(hostname)
    || /^catrich2798-[a-z0-9-]+-abc-721c\.vercel\.app$/.test(hostname);
}
export const mainSiteModulesDisabled = typeof window !== 'undefined' && isMainBrianHost(window.location.hostname);
export function isMainSiteDisabledPath(path) {
  if (!mainSiteModulesDisabled) return false;
  const normalized = String(path || '').trim().toLowerCase()
    .replace(/^#?\/?/, '').split(/[?&]/)[0].replace(/\/+$/, '')
    .replace(/^(?:route|tool)[/:]/, '');
  return ['attendance', 'slideshow', 'photo-slideshow', 'immersive-gallery', 'gallery-create', 'museum-lab', 'nguyen-anh-tuan-bai-du-thi-stem-steam-day-hoc-so-2026-2027'].some(key => normalized === key || normalized.startsWith(key + '/'));
}
