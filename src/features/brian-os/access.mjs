export const BRIAN_OS_PREVIEW_HOST = 'catrich2798-git-preview-brian-os-v1-totienganhpek-1590.vercel.app';
export const BRIAN_OS_LIQUID_PREVIEW_HOST = 'catrich2798-git-preview-bos-liquid-totienganhpek-1590.vercel.app';
export const BRIAN_OS_V2_PREVIEW_HOST = 'catrich2798-git-preview-bos-v2-totienganhpek-1590.vercel.app';
export const BRIAN_OS_V3_PREVIEW_HOST = 'catrich2798-git-preview-bos3-native-totienganhpek-1590.vercel.app';
export function canUseBrianOS(user, host = typeof window !== 'undefined' ? window.location.hostname : '') {
  const hostname = String(host).toLowerCase().replace(/:\d+$/, '');
  return Boolean(user?.id && user.provider === 'supabase' && user.approved === true &&
    ['admin', 'administrator'].includes(String(user.role).toLowerCase()) &&
    ['esl-brian.vercel.app', BRIAN_OS_PREVIEW_HOST, BRIAN_OS_LIQUID_PREVIEW_HOST, BRIAN_OS_V2_PREVIEW_HOST, BRIAN_OS_V3_PREVIEW_HOST, 'localhost', '127.0.0.1'].includes(hostname));
}

// Presentation-only QA surface: never enabled on the production hostname.
export function isBrianOS4kCapture(host, search) {
  return String(host).toLowerCase() === BRIAN_OS_PREVIEW_HOST &&
    new URLSearchParams(search || '').get('bos-qa') === '4k';
}
