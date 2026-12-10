import fs from 'node:fs';
import path from 'node:path';
import {spawnSync} from 'node:child_process';
import {pathToFileURL} from 'node:url';

// Display migration at build time, after legacy source-contract tests and before
// Vite hashes assets. Same script runs in the exact-release isolated checkout.
// Technical identifiers, paths, account addresses and persisted keys stay stable.
export const DISPLAY_HANDLE='@augustophile';
export const DISPLAY_NAME='AUGUSTOPHILE';
export function renameBrand(input){
 const protectedParts=/((?:https?:\/\/|wss?:\/\/|www\.)[^\s<>"'`]+|[\w.+-]+@[\w.-]+\.[A-Za-z]{2,})/gi;
 return String(input).split(protectedParts).map((part,index)=>{
  if(index%2)return part;
  return part
   .replace(/(?<![\w.+@/-])@augustverse(?![\w/-]|\.[\w])/gi,DISPLAY_HANDLE)
   .replace(/(?<![\w./@-])(?:AUGUSTVERSE|Augustverse)(?![\w/-]|\.[\w])/g,value=>value==='AUGUSTVERSE'?DISPLAY_NAME:'Augustophile');
 }).join('');
}
export function rebrandStackedLogo(svg){
 const original=String(svg);
 const paths=[...original.matchAll(/<path\b[^>]*\/>/g)].map(m=>m[0]);
 if(paths.length!==4||!original.includes('viewBox="180 85 1176 882"'))throw Error('Unrecognized approved stacked logo; do not overwrite');
 // Keep the two original emblem paths exactly. Replace the old outlined word
 // with a vector text label; preserve the dark blue/cyan palette.
 return '<svg xmlns="http://www.w3.org/2000/svg" viewBox="180 85 1176 882" width="1176" height="882" role="img" aria-label="@augustophile"><title>@augustophile</title>'+paths.slice(0,2).join('')+'<text x="768" y="861" text-anchor="middle" textLength="1010" lengthAdjust="spacingAndGlyphs" font-family="Georgia,serif" font-style="italic" font-size="118" fill="#022F60">@augustophile</text></svg>';
}
const stacked=new Set(['public/augustverse-logo.svg']);
const supported=/\.(?:jsx?|tsx?|mjs|cjs|css|html|svg|json|webmanifest|xml)$/i;
function eligible(file){
 if(file==='index.html')return true;
 if(!/^(?:src|public)\//.test(file)||!supported.test(file))return false;
 if(file==='src/sandbox/isolation.mjs'||file==='public/assets/assessment/01_Primary_Stacked.svg')return false;
 if(/(?:^|\/)(?:node_modules|vendor|fixtures|__tests__|tests|third-party)(?:\/|$)/i.test(file))return false;
 if(/^public\/assets\//.test(file))return stacked.has(file)||/\.svg$/i.test(file);
 return true;
}
export function applyBrand(root=process.cwd()){
 const git=spawnSync('git',['ls-files','-z','--','index.html','src','public'],{cwd:root,encoding:'utf8',maxBuffer:32*1024*1024});
 // Vercel may strip .git before invoking the build. Restrict the fallback
 // to the same website roots and regular files; never follow symlinks.
 function walk(relative){
  const folder=path.join(root,relative);
  if(!fs.existsSync(folder))return [];
  return fs.readdirSync(folder,{withFileTypes:true}).flatMap(e=>{
   if(e.isSymbolicLink()||['node_modules','.git','vendor','third-party','fixtures','__tests__','tests'].includes(e.name))return [];
   const name=relative+'/'+e.name;
   return e.isDirectory()?walk(name):e.isFile()?[name]:[];
  });
 }
 const files=git.status===0&&git.stdout?.length?git.stdout.split('\0').filter(Boolean):['index.html',...walk('src'),...walk('public')];
 let changed=0,scanned=0;
 for(const file of files.filter(eligible)){
  const absolute=path.join(root,file);if(!fs.existsSync(absolute))continue;
  const stat=fs.lstatSync(absolute);if(!stat.isFile())continue;
  const original=fs.readFileSync(absolute,'utf8');scanned++;
  let next=stacked.has(file)?rebrandStackedLogo(original):renameBrand(original);
  if(file==='src/components/GlobalLegacyI18nBridge.jsx'){
   // Keep its existing data exclusions and incremental observer. Legacy
   // labels from saved UI settings may still contain the old display name.
   const from="if (typeof value !== 'string' || !/brian/i.test(value)) return value;";
   const to="if (typeof value !== 'string' || !/brian|augustverse/i.test(value)) return value;";
   if(!next.includes(from))throw Error('Legacy display bridge contract changed');
   next=next.replace(from,to).replace("let next = part.replace(/@brian",String.raw`let next = part.replace(/(?<![\w.+@/-])@augustverse(?![\w/-]|\.[\w])/gi, '@augustophile').replace(/(?<![\w./@-])(?:AUGUSTVERSE|Augustverse)(?![\w/-]|\.[\w])/g, 'AUGUSTOPHILE').replace(/@brian`);
  }
  if(next!==original){fs.writeFileSync(absolute,next);changed++;}
 }
 // Release fails if the principal public identity wasn't actually migrated.
 for(const file of ['index.html','src/components/GlobalCompactNavigation.jsx','src/components/Footer.jsx']){
  if(!fs.readFileSync(path.join(root,file),'utf8').includes(DISPLAY_HANDLE))throw Error('Missing new brand in '+file);
 }
 console.log('[brand-presentation] '+changed+' changed / '+scanned+' scanned; public handle '+DISPLAY_HANDLE);
 return {changed,scanned};
}
if(process.argv[1]&&import.meta.url===pathToFileURL(path.resolve(process.argv[1])).href)applyBrand();
