export const BRIAN_OS_PREVIEW_HOST = 'catrich2798-git-preview-brian-os-v1-totienganhpek-1590.vercel.app';
export function canUseBrianOS(user, host = typeof window !== 'undefined' ? window.location.hostname : '') {
  const hostname = String(host).toLowerCase().replace(/:\d+$/, '');
  return Boolean(user?.id && user.provider === 'supabase' && user.approved === true &&
    ['admin', 'administrator'].includes(String(user.role).toLowerCase()) &&
    ['esl-brian.vercel.app', BRIAN_OS_PREVIEW_HOST, 'localhost', '127.0.0.1'].includes(hostname));
}
