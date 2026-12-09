import {build} from 'vite';
import fs from 'node:fs/promises';
import path from 'node:path';
import crypto from 'node:crypto';
import JSZip from 'jszip';
const sourceCommit='abd991d5299446d2ec4b3fb2018f22ed8345924a';
const albumId='e1fc3295-2c5d-4e05-8538-b9a7aeef5a67';
const root=process.cwd(),out=path.join(root,'dist');
const base=String(process.env.VITE_SUPABASE_URL||'').trim().replace(/\/$/,'');
const key=String(process.env.VITE_SUPABASE_ANON_KEY||'').trim();
if(base!=='https://xpkbgqdlfonsinriggmj.supabase.co'||!key)throw Error('Expected published album source is unavailable');
const headers={apikey:key,Authorization:'Bearer '+key};
async function get(p,opts={}){
 const res=await fetch(base+p,{...opts,headers:{...headers,...opts.headers},signal:AbortSignal.timeout(45000)});
 if(!res.ok)throw Error('Archive source rejected '+p.split('?')[0]+' ('+res.status+')');
 return res;
}
async function table(name,fields,filter){
 return (await get('/rest/v1/'+name+'?select='+encodeURIComponent(fields)+'&'+filter)).json();
}
const filter='album_id=eq.'+albumId;
const albums=await table('bes_slideshow_albums','id,slug,title,description,is_published,slide_interval,transition,created_at,updated_at,audience_screen_url','id=eq.'+albumId+'&is_published=eq.true');
const slides=await table('bes_slideshow_slides','id,album_id,image_path,caption,sort_order,created_at',filter+'&order=sort_order.asc,created_at.asc');
const banners=await table('bes_slideshow_event_banners','album_id,banner_path,revision',filter);
const htmlFiles=await table('bes_slideshow_html_files','id,album_id,name,storage_path,file_size,created_at',filter);
const edge=(name,action)=>(get('/functions/v1/'+name,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({albumId,action})}).then(r=>r.json()));
const awards=await edge('photo-awards','status');
const jury=await edge('photo-judging','public:live');
if(albums.length!==1||slides.length!==18||banners.length!==1||htmlFiles.length<1||awards.status!=='published'||awards.rows?.length!==18||!jury.enabled)throw Error('Source data incomplete; no complete archive will be published');
const enc=p=>p.split('/').map(encodeURIComponent).join('/');
const images={},html={},hashes={};
const mimeByExt={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.gif':'image/gif','.svg':'image/svg+xml','.woff2':'font/woff2','.woff':'font/woff','.ttf':'font/ttf'};
const digest=b=>crypto.createHash('sha256').update(b).digest('hex');
const media=[...new Set([...slides.map(x=>x.image_path),...banners.map(x=>x.banner_path)])];
for(const p of media){
 if(!p.startsWith(albumId+'/'))throw Error('Unexpected storage path');
 const response=await get('/storage/v1/object/public/brian-slideshows/'+enc(p));
 const bytes=Buffer.from(await response.arrayBuffer());
 const type=mimeByExt[path.extname(p).toLowerCase()];
 if(!type||!bytes.length)throw Error('Missing original image '+p);
 images[p]='data:'+type+';base64,'+bytes.toString('base64');hashes[p]=digest(bytes);
}
for(const row of htmlFiles){
 if(!row.storage_path.startsWith(albumId+'/'))throw Error('Unexpected activity path');
 const response=await get('/storage/v1/object/authenticated/brian-slideshow-html/'+enc(row.storage_path));
 const bytes=Buffer.from(await response.arrayBuffer());
 if(bytes.length!==Number(row.file_size))throw Error('Interactive HTML byte count mismatch');
 html[row.storage_path]=bytes.toString('utf8');hashes[row.storage_path]=digest(bytes);
}
const imageBySlide=new Map(slides.map(s=>[s.id,images[s.image_path]]));
awards.rows=awards.rows.map(r=>({...r,imageUrl:imageBySlide.get(r.slideId)||''}));
if(awards.rows.some(r=>!r.imageUrl))throw Error('Ranking photo mismatch');
const snapshot={sourceCommit,capturedAt:new Date().toISOString(),albums,slides,banners,htmlFiles,images,html,awards,jury,hashes};
// Use the actual original component tree; replace only the service boundary.
const stub=String.raw`
const s=globalThis.__BRIAN_ARCHIVE__;
export const isSupabaseConfigured=true;
export const supabaseUrl='https://offline.invalid';
export const supabaseAnonKey='offline';
const tables={bes_slideshow_albums:s.albums,bes_slideshow_slides:s.slides,bes_slideshow_event_banners:s.banners,bes_slideshow_html_files:s.htmlFiles};
const ro=()=>Promise.resolve({data:null,error:new Error('Bản lưu trữ chỉ đọc')});
function query(table){
 let rows=[...(tables[table]||[])],single=false,write=false;
 const q={select(){return q},eq(k,v){rows=rows.filter(r=>r[k]===v);return q},order(k,opt){const asc=opt?.ascending!==false;rows.sort((a,b)=>(typeof a[k]==='number'?a[k]-b[k]:String(a[k]??'').localeCompare(String(b[k]??'')))*(asc?1:-1));return q},maybeSingle(){single=true;return q},single(){single=true;return q},insert(){write=true;return q},update(){write=true;return q},delete(){write=true;return q},upsert(){write=true;return q},then(a,b){return (write?ro():Promise.resolve({data:single?(rows[0]||null):rows,error:null})).then(a,b)}};
 return q;
}
export const supabase={from:query,auth:{getSession:async()=>({data:{session:null},error:null}),getUser:async()=>({data:{user:null},error:null})},storage:{from(bucket){return {getPublicUrl(p){return {data:{publicUrl:s.images[p]||''}}},download(p){return s.html[p]!==undefined?Promise.resolve({data:new Blob([s.html[p]],{type:'text/plain'}),error:null}):ro()},upload:ro,remove:ro}}}};
globalThis.fetch=async(input,init={})=>{
 const url=typeof input==='string'?input:input.url;
 const action=JSON.parse(init.body||'{}').action;
 if(url===supabaseUrl+'/functions/v1/photo-awards'&&action==='status')return new Response(JSON.stringify({...s.awards,serverNow:new Date().toISOString()}),{headers:{'Content-Type':'application/json'}});
 if(url===supabaseUrl+'/functions/v1/photo-judging'&&action==='public:live')return new Response(JSON.stringify(s.jury),{headers:{'Content-Type':'application/json'}});
 throw new Error('Offline archive: network disabled');
};
`;
const entry=String.raw`
import React from 'react';
import {createRoot} from 'react-dom/client';
import PhotoSlideshow from './src/pages/PhotoSlideshow.jsx';
import './src/styles/Foundation.css';
const id='halloween-showcase-2026-73bb72';
if(!location.hash.startsWith('#/slideshow'))location.hash='#/slideshow?album='+id+'&view=home';
addEventListener('hashchange',()=>{if(location.hash==='#/home')location.hash='#/slideshow?album='+id+'&view=home';});
createRoot(document.getElementById('root')).render(<div className="app-shell" data-route="slideshow"><main id="bes-main-content"><PhotoSlideshow currentUser={null} language="vi"/></main></div>);
`;
const escapeHtml=v=>String(v).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const audienceDoc='<!doctype html><html lang="vi"><meta charset="utf-8"><style>body{background:#171127;color:#fce6be;font:24px system-ui;margin:36px}h1{font-size:38px}article{display:grid;grid-template-columns:210px 1fr 100px;gap:20px;margin:12px 0;align-items:center}i{height:20px;background:#e5a85b;display:block;border-radius:4px}</style><h1>PHIẾU KHÁN GIẢ · BẢN LƯU TRỮ</h1><p>Kết quả chính thức đã công bố · '+escapeHtml(awards.voteCount)+' phiếu. Không phải màn hình trực tiếp của QRvote.</p>'+[...awards.rows].sort((a,b)=>b.audienceVotes-a.audienceVotes).map(r=>'<article><span>'+escapeHtml(r.label)+'</span><i style="width:'+Math.max(1,Number(r.audienceScore))+'%"></i><b>'+escapeHtml(r.audienceVotes)+'</b></article>').join('')+'</html>';
const entryPath=path.join(root,'halloween-offline-entry.jsx');
const stubPath=path.join(root,'halloween-offline-stub.js');
const result=await build({configFile:false,root,publicDir:false,logLevel:'warn',
 define:{'process.env.NODE_ENV':JSON.stringify('production')},
 plugins:[{name:'halloween-original-offline',enforce:'pre',resolveId(source){
 if(source===entryPath)return entryPath;
 if(source===stubPath||/(?:^|\/)utils\/supabase\.js$/.test(source))return stubPath;
 },load(id){if(id===entryPath)return entry;if(id===stubPath)return stub;},
 transform(code,id){
 if(id.endsWith('/HalloweenShowcaseHome.jsx')){
 const old="publicUrl + (publicUrl.includes('?') ? '&' : '?') + 'v=' + encodeURIComponent(bannerRecord.revision)";
 if(!code.includes(old))throw Error('Banner adapter anchor missing');
 return code.replace(old,'publicUrl');
 }
 if(id.endsWith('/PhotoAudienceLive.jsx')){
 if(!code.includes('src={currentUrl}'))throw Error('Audience adapter anchor missing');
 return code.replace('src={currentUrl}','srcDoc={'+JSON.stringify(audienceDoc)+'}');
 }
 if(id.endsWith('/PhotoSlideshow.jsx'))return code.replace('new URL(window.location.href)','new URL("https://esl-brian.vercel.app/")');
 }}],build:{write:false,target:'es2020',minify:true,cssCodeSplit:false,assetsInlineLimit:100000000,lib:{entry:entryPath,name:'HalloweenOffline',formats:['iife']},rollupOptions:{output:{inlineDynamicImports:true}},chunkSizeWarningLimit:20000}});
const files=(Array.isArray(result)?result[0]:result).output;
const chunks=files.filter(x=>x.type==='chunk');
if(chunks.length!==1||chunks[0].imports?.length)throw Error('Bundle not self-contained');
let script=chunks[0].code;
let css=files.filter(x=>x.type==='asset'&&x.fileName.endsWith('.css')).map(x=>String(x.source)).join('\n');
css=css.replace(/@import\s+(?:url\(\s*)?["']?https:\/\/fonts\.googleapis\.com\/[^"'\s)]+["']?\s*\)?;/g,'');
const assetPaths=new Set([...((script+'\n'+css).matchAll(/["'`(](\/(?:assets|fonts|bes-fonts)\/[^"'` \s()]+)["'`)]/g))].map(m=>m[1]));
assetPaths.add('/assets/slideshow/halloween-cinematic-2026.webp');
for(const asset of assetPaths){
 const type=mimeByExt[path.extname(asset).toLowerCase()];
 if(!type)throw Error('Unresolved static asset '+asset);
 const bytes=await fs.readFile(path.join(root,'public',asset));
 const data='data:'+type+';base64,'+bytes.toString('base64');
 script=script.replaceAll(asset,data);css=css.replaceAll(asset,data);hashes[asset]=digest(bytes);
}
const safeJson=JSON.stringify(snapshot).replace(/</g,'\\u003c').replace(/\u2028/g,'\\u2028').replace(/\u2029/g,'\\u2029');
const page='<!doctype html><html lang="vi" data-theme="light"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \\'none\\'; script-src \\'unsafe-inline\\' blob: data:; style-src \\'unsafe-inline\\'; img-src data: blob:; font-src data: blob:; media-src data: blob:; frame-src data: blob: about:; connect-src \\'none\\'; base-uri \\'none\\'; form-action \\'none\\'"><title>Halloween Showcase 2026 · BRIAN Offline</title><style>'+css.replace(/<\/style/gi,'<\\/style')+'</style></head><body><div id="root"></div><script>globalThis.__BRIAN_ARCHIVE__='+safeJson+';<\/script><script>'+script.replace(/<\/script/gi,'<\\/script')+'<\/script></body></html>';
await fs.mkdir(out,{recursive:true});
await fs.writeFile(path.join(out,'Halloween_Showcase_2026_Original.html'),page);
const manifest={sourceCommit,capturedAt:snapshot.capturedAt,slides:slides.length,banners:banners.length,activities:htmlFiles.length,awards:awards.rows.length,judgeCount:awards.judgeCount,voteCount:awards.voteCount,sha256:digest(Buffer.from(page)),assetHashes:hashes,limitations:['Original React/CSS public view, local read-only adapter','QRvote frame uses published vote snapshot, not live third-party UI','YouTube/Meet/Wayground and online administration require Internet','No screenshot pixel-parity claim']};
await fs.writeFile(path.join(out,'manifest.json'),JSON.stringify(manifest,null,2));
const zip=new JSZip();zip.file('Halloween_Showcase_2026_Original.html',page);zip.file('manifest.json',JSON.stringify(manifest,null,2));
zip.file('README.txt','BRIAN PHOTO STORY — HALLOWEEN SHOWCASE 2026\nMở HTML bằng Chrome/Edge. Không cần đăng nhập. Giao diện component gốc từ '+sourceCommit+'.\nChỉ đọc. QRvote hiển thị kết quả đã công bố. YouTube, Google Meet, Wayground và đồng bộ trực tiếp không hoạt động offline.\nKiểm tra manifest.json để đối chiếu nguồn và tài nguyên.\n');
for(const row of htmlFiles)zip.file('activities/'+path.basename(row.name),html[row.storage_path]);
await fs.writeFile(path.join(out,'Halloween_Showcase_2026_Original.zip'),await zip.generateAsync({type:'nodebuffer',compression:'DEFLATE',compressionOptions:{level:6}}));
await fs.writeFile(path.join(out,'index.html'),'<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width"><title>BRIAN Offline Export</title><body style="font:18px system-ui;background:#151025;color:#ffe4b1;padding:8vw"><h1>Halloween Showcase 2026</h1><p>Original React/CSS · '+sourceCommit.slice(0,7)+' · 18 ảnh gốc · '+htmlFiles.length+' hoạt động · 18 kết quả</p><p><a style="color:#ffd891" href="./Halloween_Showcase_2026_Original.zip" download>Tải bộ ZIP offline</a></p><p><a style="color:#ffd891" href="./Halloween_Showcase_2026_Original.html" download>Tải HTML độc lập</a></p><p><a style="color:#ffd891" href="./manifest.json">Kiểm tra manifest</a></p><p>Bản lưu chỉ đọc. QRvote sử dụng dữ liệu công bố; các dịch vụ trực tuyến không chạy offline.</p></body></html>');
console.log('[halloween-offline] COMPLETE '+JSON.stringify({slides:slides.length,banners:banners.length,activities:htmlFiles.length,awards:awards.rows.length,judgeCount:awards.judgeCount,voteCount:awards.voteCount,bytes:Buffer.byteLength(page)}));
