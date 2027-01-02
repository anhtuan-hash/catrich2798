import {BRIAN_OS_LIQUID_PREVIEW_HOST,BRIAN_OS_V2_PREVIEW_HOST,BRIAN_OS_V3_PREVIEW_HOST} from '../brian-os/access.mjs';

// No changes to existing permission maps or server data. Only an approved,
// authenticated administrator can open this personal, browser-local module.
export function isKoiGardenHost(host=''){
 const h=String(host).toLowerCase().replace(/:\d+$/,'');
 return h==='catrich2798-git-preview-brian-os-v1-totienganhpek-1590.vercel.app'||h==='esl-brian.vercel.app'||h===BRIAN_OS_LIQUID_PREVIEW_HOST||h===BRIAN_OS_V2_PREVIEW_HOST||h===BRIAN_OS_V3_PREVIEW_HOST||h==='localhost'||h==='127.0.0.1'||/^catrich2798-[a-z0-9]{9}-totienganhpek-1590\.vercel\.app$/.test(h)||/^catrich2798-git-preview-koi-garden(?:-[a-z0-9]+)*-totienganhpek-1590\.vercel\.app$/.test(h);
}
export function canUseKoiGarden(user,host=typeof window!=='undefined'?window.location.hostname:''){
 return Boolean(user?.id&&user?.provider==='supabase'&&user.approved!==false&&['admin','administrator'].includes(String(user.role||'').toLowerCase())&&isKoiGardenHost(host));
}
