import {build} from 'vite';
import {parseAst} from 'rolldown/parseAst';
import fs from 'node:fs/promises';
import path from 'node:path';
import {execFileSync} from 'node:child_process';
import {SNAPSHOT_FORMAT,COMPACT_PAYLOAD_VERSION} from '../src/features/immersive-gallery/v3/offline/snapshot.js';

// Validate executable syntax, not text inside strings, comments, or object methods.
export function assertOfflineScriptIsSelfContained(script){
 const ast=parseAst(script);
 const stack=[ast];
 while(stack.length){
  const node=stack.pop();
  if(!node||typeof node!=='object')continue;
  if(node.type==='ImportExpression'||(node.type==='CallExpression'&&node.callee?.type==='Import')||node.type==='ImportDeclaration'||((node.type==='ExportNamedDeclaration'||node.type==='ExportAllDeclaration')&&node.source)){
   const source=node.source?.value??node.arguments?.[0]?.value;
   throw new Error('Offline build still contains dynamic imports or external module references: '+(typeof source==='string'?source:'non-literal module specifier')+' at offset '+(node.start??'unknown'));
  }
  for(const value of Object.values(node)){
   if(Array.isArray(value)){for(const child of value)if(child&&typeof child==='object')stack.push(child);}
   else if(value&&typeof value==='object')stack.push(value);
  }
 }
}

export async function buildMuseumOffline(outDir='dist'){
 const root=process.cwd(),folder=path.join(root,'src/features/immersive-gallery/v3/offline');
 const standalone=path.resolve(outDir)===path.resolve(root,'apps/museum-lab/dist');
 const result=await build({configFile:false,root,publicDir:false,logLevel:'warn',
  define:{'process.env.NODE_ENV':JSON.stringify('production'),'import.meta.env.MUSEUM_LAB_STANDALONE':JSON.stringify(standalone)},
  plugins:[{name:'museum-offline-cloud-boundary',enforce:'pre',resolveId(source){
   if(/(?:^|\/)utils\/supabase\.js$/.test(source))return path.join(folder,'cloudStub.js');
   if(source.endsWith('/MuseumOfflineExport.jsx'))return path.join(folder,'exportStub.jsx');
   if(source.endsWith('/MuseumFileDialog.jsx'))return path.join(folder,'fileDialogStub.jsx');
  }}],
  build:{write:false,target:'es2020',minify:true,cssCodeSplit:false,assetsInlineLimit:100000000,
   lib:{entry:path.join(folder,'entry.jsx'),name:'BrianMuseumOffline',formats:['iife']},
   rollupOptions:{output:{inlineDynamicImports:true}},chunkSizeWarningLimit:15000}});
 const output=(Array.isArray(result)?result[0]:result).output;
 let script=output.filter(x=>x.type==='chunk').map(x=>x.code).join('\n');
 let css=output.filter(x=>x.type==='asset'&&x.fileName.endsWith('.css')).map(x=>String(x.source)).join('\n');
 // Keep exported lessons self-contained. The CSS font stack supplies local fallbacks.
 css=css.replace(/@import\s+(?:url\(\s*)?["']?https:\/\/fonts\.googleapis\.com\/[^"'\s)]+["']?\s*\)?;/g,'');
 const mime={'.png':'image/png','.jpg':'image/jpeg','.jpeg':'image/jpeg','.webp':'image/webp','.avif':'image/avif','.svg':'image/svg+xml','.ttf':'font/ttf','.woff2':'font/woff2','.html':'text/html','.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
 const assetPaths=new Set([...((script+'\n'+css).matchAll(/["'`(](\/(?:assets|museum)\/[^"'`()\s]+)["'`)]/g))].map(m=>m[1]));
 assetPaths.add('/museum-lesson-guide.html');
 assetPaths.add('/museum-lesson-worksheet.html');
 const worksheetAsset='/museum-lesson-worksheet.html';
 const legacyNotice=Buffer.from('<!doctype html><html lang="en"><meta charset="utf-8"><title>Museum Lab</title><p>This historical Climate Museum teaching resource is not part of the ASEAN in Three Frames contest archive.</p></html>');
 const worksheetBytes=standalone?legacyNotice:await fs.readFile(path.join(root,'public',worksheetAsset));
 const worksheetData='data:text/html;base64,'+worksheetBytes.toString('base64');
 for(const asset of assetPaths){
  const absolute=standalone&&asset.startsWith('/museum/asean/')?path.join(root,outDir,asset):path.join(root,'public',asset);
  let bytes=asset===worksheetAsset?worksheetBytes:standalone&&asset==='/museum-lesson-guide.html'?legacyNotice:await fs.readFile(absolute);
  if(asset==='/museum-lesson-guide.html'&&!standalone){
   const heroAsset='/museum/branding/lesson-guide-editorial.webp';
   const heroBytes=await fs.readFile(path.join(root,'public',heroAsset));
   bytes=Buffer.from(bytes.toString('utf8')
    .replace('href="'+worksheetAsset+'"','href="'+worksheetData+'"')
    .replace('src="'+heroAsset+'"','src="data:image/webp;base64,'+heroBytes.toString('base64')+'"'));
  }
  const type=mime[path.extname(absolute)];if(!type)throw new Error('Unsupported offline asset: '+asset);
  const data='data:'+type+';base64,'+bytes.toString('base64');
  script=script.replaceAll(asset,data);css=css.replaceAll(asset,data);
 }
 // All scripts are inline; an offline reader must never fetch a code chunk.
 const chunks=output.filter(x=>x.type==='chunk');
 // Rolldown can retain internal import metadata for inlined modules. Validate the emitted JS, not stale metadata.
 if(chunks.length!==1)throw new Error('Offline build emitted '+chunks.length+' JS chunks: '+chunks.map(c=>c.fileName).join(', '));
 const externalImports=chunks.flatMap(chunk=>(chunk.imports||[]).filter(id=>id!==chunk.fileName));
 if(externalImports.length)throw new Error('Offline build contains external static imports: '+externalImports.join(', '));
 console.log('[museum-offline] JS output: '+chunks.map(c=>c.fileName+'; dynamic metadata='+JSON.stringify(c.dynamicImports||[])).join(', '));
 assertOfflineScriptIsSelfContained(script);
 let revision=process.env.VERCEL_GIT_COMMIT_SHA||process.env.GITHUB_SHA||'';
 if(!revision)try{revision=execFileSync('git',['rev-parse','HEAD'],{encoding:'utf8'}).trim();}catch{revision='local';}
 const artifact={format:SNAPSHOT_FORMAT,compactPayloadVersion:COMPACT_PAYLOAD_VERSION,mobileWorkshopVersion:1,singleFileVersion:1,build:revision,script,css,embeddedStaticAssets:[...assetPaths]};
 await fs.mkdir(outDir,{recursive:true});await fs.writeFile(path.join(outDir,'museum-offline-runtime.json'),JSON.stringify(artifact));
 console.log('[museum-offline] Self-contained runtime built; '+assetPaths.size+' static assets embedded.');
 return artifact;
}
if(process.argv[1]&&path.resolve(process.argv[1])===path.resolve('scripts/build-museum-offline.mjs'))await buildMuseumOffline(process.argv[2]||'dist');
