import { createHash } from 'node:crypto';
import { mkdir, writeFile, readFile, mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { spawnSync } from 'node:child_process';
const project='https://xpkbgqdlfonsinriggmj.supabase.co';
const url=project+'/storage/v1/object/public/lesson-check-hero-media/35085699-8cc0-4e2e-a24a-2d65c8fc2413/1792771819818-my68xv2.png';
const md5='46855dccdaffcf98e67417c39f701b04', size=1762027;
const assets={};
const manifest=()=>writeFile('src/utils/generatedEgressMedia.js','// Generated at release build.\nexport const optimizedMediaAssets = '+JSON.stringify(assets,null,2)+';\n');
await manifest();
const host=String(process.env.VERCEL_PROJECT_PRODUCTION_URL||'');
if(String(process.env.VITE_SUPABASE_URL||'').replace(/\/$/,'')!==project || (host && !['esl-brian.vercel.app','esl-pek.vercel.app','catrich2798-abc-721c.vercel.app'].includes(host))) {
  console.log('[egress-media] Skip: independent deployment.');process.exit(0);
}
const dir=await mkdtemp(join(tmpdir(),'brian-media-'));
const run=(args,env=process.env)=>spawnSync('python3',args,{env,timeout:45000,stdio:'pipe',encoding:'utf8'});
try {
  let env=process.env;
  if(run(['-c','from PIL import Image']).status!==0){
    const packages=join(dir,'packages');
    if(run(['-m','pip','install','--disable-pip-version-check','--no-input','--target',packages,'Pillow==11.3.0']).status!==0)throw Error('Pillow unavailable');
    env={...env,PYTHONPATH:packages};
  }
  const response=await fetch(url,{redirect:'error',signal:AbortSignal.timeout(12000)});
  if(!response.ok)throw Error('HTTP '+response.status);
  const bytes=Buffer.from(await response.arrayBuffer());
  if(bytes.length!==size || createHash('md5').update(bytes).digest('hex')!==md5)throw Error('Source integrity mismatch');
  const input=join(dir,'source.png'),output=join(dir,'output.webp');
  await writeFile(input,bytes);
  const code=[
    'from PIL import Image',
    'import sys',
    'a=Image.open(sys.argv[1])',
    'assert a.format=="PNG" and getattr(a,"n_frames",1)==1 and a.width*a.height<=24000000',
    'assert not a.info.get("icc_profile") and not a.info.get("exif")',
    'rgba=a.convert("RGBA")',
    'rgba.save(sys.argv[2],format="WEBP",lossless=True,quality=100,method=6,exact=True)',
    'b=Image.open(sys.argv[2]).convert("RGBA")',
    'assert b.size==rgba.size and b.tobytes()==rgba.tobytes()',
  ].join('\n');
  if(run(['-c',code,input,output],env).status!==0)throw Error('Pixel verification failed or unsupported source metadata');
  const out=await readFile(output);
  if(out.length>=bytes.length*.8)throw Error('Lossless candidate saves less than 20%');
  await mkdir('public/egress-media',{recursive:true});
  const file=createHash('sha256').update(out).digest('hex')+'.webp';await writeFile('public/egress-media/'+file,out);
  assets[url]={url:'/egress-media/'+file,originalBytes:bytes.length,optimizedBytes:out.length};
  console.log('[egress-media] VERIFIED pixel-identical '+bytes.length+' -> '+out.length+' bytes; output '+file);
} catch(e){console.log('[egress-media] Fallback: '+e.message);}
finally{await manifest();await rm(dir,{recursive:true,force:true});}
console.log('[egress-media] Optimized assets: '+Object.keys(assets).length+'/1');
