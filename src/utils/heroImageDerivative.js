// Public, versioned Assessment hero images only. Do not process proofs,
// private files, animated media or images from arbitrary external origins.
const HOST='xpkbgqdlfonsinriggmj.supabase.co';
const PREFIX='/storage/v1/object/public/lesson-check-hero-media/';
export function isOptimizableHeroUrl(value) {
  try {
    const url=new URL(value);
    return url.protocol==='https:' && url.hostname===HOST && url.pathname.startsWith(PREFIX)
      && !url.search && !url.hash && /\.(png|jpe?g)$/i.test(url.pathname);
  } catch { return false; }
}
export function isStaticPng(buffer) {
  const bytes=new Uint8Array(buffer);
  const signature=[137,80,78,71,13,10,26,10];
  if (!signature.every((b,i)=>bytes[i]===b)) return false;
  const view=new DataView(buffer);
  let cursor=8;
  while(cursor+12<=bytes.length) {
    const length=view.getUint32(cursor);
    const type=String.fromCharCode(...bytes.subarray(cursor+4,cursor+8));
    if(length>bytes.length-cursor-12 || type==='acTL') return false;
    if(type==='IEND') return length===0;
    cursor+=length+12;
  }
  return false;
}
export function worthwhileImage(originalBytes, candidateBytes) {
  return Number.isFinite(originalBytes) && Number.isFinite(candidateBytes)
    && candidateBytes>0 && candidateBytes<=originalBytes*.8;
}
export async function makeHeroWebp(blob) {
  if(!['image/png','image/jpeg'].includes(blob.type)) return null;
  if(blob.type==='image/png' && !isStaticPng(await blob.arrayBuffer())) return null;
  if(typeof createImageBitmap!=='function' || typeof document==='undefined') return null;
  let image,canvas;
  try {
    image=await createImageBitmap(blob);
    if(!image.width || !image.height || image.width*image.height>24000000) return null;
    canvas=document.createElement('canvas');canvas.width=image.width;canvas.height=image.height;
    const ctx=canvas.getContext('2d',{alpha:true});
    if(!ctx)return null;
    ctx.drawImage(image,0,0);
    const candidate=await new Promise(resolve=>canvas.toBlob(resolve,'image/webp',.95));
    if(candidate?.type!=='image/webp'||!worthwhileImage(blob.size,candidate.size))return null;
    return {blob:candidate,width:image.width,height:image.height,originalBytes:blob.size,outputBytes:candidate.size};
  } catch { return null; }
  finally { image?.close?.(); if(canvas){canvas.width=0;canvas.height=0;} }
}
