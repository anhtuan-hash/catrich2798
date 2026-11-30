import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';

const project='https://xpkbgqdlfonsinriggmj.supabase.co';
const base=project+'/storage/v1/object/public/brian-global-fonts/';
const sources=[
  {path:'regions/navigation/1787938980034-PlaywriteES-VariableFont_wght.ttf', bytes:337548, md5:'ac8a3f2b3a77b72391dc696f1fb0739b'},
  {path:'regions/newswire/1790043463976-PlaywriteBEWALGuides-Regular.ttf', bytes:126624, md5:'eb9ba45f2351c34b9aba487db9ce5762'},
];
const manifest='src/utils/generatedEgressFonts.js';
const outputs={};
const saveManifest=()=>writeFile(manifest,'// Generated at release build; empty in source checkout.\nexport const optimizedFontAssets = '+JSON.stringify(outputs,null,2)+';\n');
await saveManifest();
if (String(process.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')!==project) {
  console.log('[egress-font] Skip: deployment does not target the primary Supabase project.');
  process.exit(0);
}
const productionHost=String(process.env.VERCEL_PROJECT_PRODUCTION_URL||'');
if (productionHost && !['esl-brian.vercel.app','esl-pek.vercel.app','catrich2798-abc-721c.vercel.app'].includes(productionHost)) {
  console.log('[egress-font] Skip: independent deployment.');
  process.exit(0);
}
const dir=await mkdtemp(join(tmpdir(),'brian-font-'));
const python='python3';
const py=(args,env=process.env,timeout=45000)=>spawnSync(python,args,{env,timeout,stdio:'pipe',encoding:'utf8'});
try {
  let env=process.env;
  let check=py(['-c','import fontTools.ttLib, brotli']);
  if(check.status!==0) {
    const packages=join(dir,'packages');
    const install=py(['-m','pip','install','--disable-pip-version-check','--no-input','--target',packages,'fonttools==4.63.0','brotli==1.1.0'],env,45000);
    if(install.status!==0) {console.log('[egress-font] Converter unavailable; keeping original font URLs.');process.exitCode=0;}
    else env={...process.env,PYTHONPATH:packages};
    check=py(['-c','import fontTools.ttLib, brotli'],env);
  }
  if(check.status===0) {
    await mkdir('public/egress-fonts',{recursive:true});
    for(const item of sources) {
      try {
        const response=await fetch(base+item.path,{signal:AbortSignal.timeout(12000),redirect:'error'});
        if(!response.ok)throw Error('HTTP '+response.status);
        const original=Buffer.from(await response.arrayBuffer());
        if(original.length!==item.bytes || createHash('md5').update(original).digest('hex')!==item.md5)throw Error('Source integrity mismatch');
        const input=join(dir,item.md5+'.ttf'), output=join(dir,item.md5+'.woff2');
        await writeFile(input,original);
        const code=[
          'from fontTools.ttLib import TTFont',
          'import sys',
          'a=TTFont(sys.argv[1], recalcTimestamp=False)',
          'glyphs=a.getGlyphOrder()',
          'cmap=a.getBestCmap()',
          'axes=[(x.axisTag,x.minValue,x.defaultValue,x.maxValue) for x in a["fvar"].axes] if "fvar" in a else []',
          'a.flavor="woff2"',
          'a.save(sys.argv[2])',
          'b=TTFont(sys.argv[2])',
          'assert b.getGlyphOrder()==glyphs and b.getBestCmap()==cmap',
          'assert ([(x.axisTag,x.minValue,x.defaultValue,x.maxValue) for x in b["fvar"].axes] if "fvar" in b else [])==axes',
          'assert a["head"].unitsPerEm==b["head"].unitsPerEm',
        ].join('\n');
        const converted=py(['-c',code,input,output],env);
        if(converted.status!==0)throw Error('Font validation failed');
        const bytes=await readFile(output);
        if(bytes.subarray(0,4).toString()!=='wOF2'||bytes.length>=original.length*.9)throw Error('No worthwhile smaller derivative');
        const name=createHash('sha256').update(bytes).digest('hex')+'.woff2';
        await writeFile('public/egress-fonts/'+name,bytes);
        outputs[item.md5]={url:'/egress-fonts/'+name,originalBytes:original.length,optimizedBytes:bytes.length};
        console.log('[egress-font] VERIFIED '+item.md5+' '+original.length+' -> '+bytes.length+' bytes; output '+name);
      } catch(error) {console.log('[egress-font] Fallback '+item.md5+': '+error.message);}
    }
  }
} finally {await saveManifest();await rm(dir,{recursive:true,force:true});}
console.log('[egress-font] Optimized assets: '+Object.keys(outputs).length+'/'+sources.length);
