import {Readable} from 'node:stream';
const LIVE='https://esl-brian.vercel.app';
const CSP="default-src 'self'; script-src 'self' 'unsafe-inline' 'unsafe-eval' blob:; style-src 'self' 'unsafe-inline' https://fonts.googleapis.com; img-src 'self' data: blob: https://xpkbgqdlfonsinriggmj.supabase.co/storage/v1/object/public/lesson-check-thumbnails/; font-src 'self' data: blob: https://fonts.gstatic.com https://xpkbgqdlfonsinriggmj.supabase.co/storage/v1/object/public/brian-global-fonts/; media-src 'self' data: blob:; connect-src 'self'; frame-src 'self' blob: data: https://babadum.com https://arcade.padlet.com/game/; worker-src 'self' blob:; object-src 'none'; form-action 'none'; base-uri 'none'; frame-ancestors https://esl-brian.vercel.app https://esl-pek.vercel.app";
const types={html:/^text\/html\b/i,js:/^(?:text|application)\/(?:javascript|x-javascript)\b/i,mjs:/^(?:text|application)\/(?:javascript|x-javascript)\b/i,css:/^text\/css\b/i,json:/^application\/json\b/i,webmanifest:/^application\/(?:manifest\+json|json)\b/i,svg:/^image\/svg\+xml\b/i,webp:/^image\/webp\b/i,png:/^image\/png\b/i,jpg:/^image\/jpeg\b/i,jpeg:/^image\/jpeg\b/i,gif:/^image\/gif\b/i,ico:/^(?:image\/|application\/octet-stream)/i,woff:/^(?:font\/|application\/)/i,woff2:/^(?:font\/|application\/)/i,ttf:/^(?:font\/|application\/)/i,otf:/^(?:font\/|application\/)/i,mp3:/^audio\//i,wav:/^audio\//i,ogg:/^(?:audio|application)\//i,mp4:/^video\//i,webm:/^video\//i,pdf:/^application\/pdf\b/i,wasm:/^application\/wasm\b/i,txt:/^text\/plain\b/i,xml:/^(?:text|application)\/xml\b/i,zip:/^application\/(?:zip|octet-stream)\b/i};
export function assetPath(value){
 if(typeof value!=='string'||value.length>1024)return null;
 const raw=value.replace(/^\//,'')||'index.html';
 // Never proxy arbitrary URLs, encoded separators, dot segments, API paths, or private files.
 const parts=raw.split('/');
 if(parts.some(p=>!p||p==='.'||p==='..'||p.startsWith('.')||!/^[a-zA-Z0-9_+@. -]+$/.test(p)))return null;
 if(/^(?:api|rest|auth|storage|functions|realtime|__av_sandbox)$/i.test(parts[0]))return null;
 const ext=raw.split('.').pop().toLowerCase();
 if(!Object.hasOwn(types,ext))return null;
 // Only the intended sandbox entry may be served as HTML.
 if(ext==='html'&&raw!=='index.html')return null;
 return {raw,ext,url:LIVE+'/__av_sandbox/'+parts.map(encodeURIComponent).join('/')};
}
export default async function handler(req,res){
 res.setHeader('Content-Security-Policy',CSP);
 res.setHeader('X-Content-Type-Options','nosniff');
 res.setHeader('Referrer-Policy','no-referrer');
 res.setHeader('X-Robots-Tag','noindex, nofollow');
 res.setHeader('Permissions-Policy','camera=(), microphone=(), geolocation=(), payment=(), usb=()');
 res.setHeader('Cache-Control','no-store');
 if(!['GET','HEAD'].includes(req.method)){res.status(405).end();return;}
 const asset=assetPath(req.query?.asset??'');
 if(!asset){res.status(404).end();return;}
 try{
   if(asset.raw==='index.html'){
     const manifest=await fetch(LIVE+'/av-live-release.json',{redirect:'error',signal:AbortSignal.timeout(8000),headers:{accept:'application/json','cache-control':'no-cache'}});
     if(!manifest.ok||!/^application\/json\b/i.test(manifest.headers.get('content-type')||'')){res.status(503).end('Sandbox release unavailable');return;}
     const release=await manifest.json();
     if(release.sandboxReady!==true||release.protocol!==2||!(/^[a-f0-9]{40}$/).test(release.sourceCommit)){res.status(503).end('Sandbox release unavailable');return;}
   }
   const response=await fetch(asset.url,{method:req.method,redirect:'error',signal:AbortSignal.timeout(20000),headers:{accept:'*/*','cache-control':'no-cache'}});
   if(!response.ok||!types[asset.ext].test(response.headers.get('content-type')||'')){res.status(404).end();return;}
   res.setHeader('Content-Type',response.headers.get('content-type'));
   if(asset.raw.startsWith('assets/')&&/[-.][A-Za-z0-9_-]{8,}\./.test(asset.raw))res.setHeader('Cache-Control','public,max-age=31536000,immutable');
   res.status(200);
   if(req.method==='HEAD'||!response.body){res.end();return;}
   Readable.fromWeb(response.body).on('error',()=>res.destroy()).pipe(res);
 }catch{if(!res.headersSent)res.status(502).end();else res.destroy();}
}
