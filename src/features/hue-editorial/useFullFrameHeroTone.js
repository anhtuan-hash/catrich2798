import { useEffect } from 'react';
const HERO = '.editorial-hero.has-dashboard-custom-hero,.hr-campus-hero.has-custom-background,.gbmac-hero-command.has-custom-media,.lch-hero.has-custom-media,.hero-cms:not([data-halloween-hero-season="true"])';
const ART = '.db-hero-media > img,.hr-campus-hero__custom-media > img,.gbmac-hero-media > img,.lch-hero-media > img,.hero-cms__background > img.hero-cms__media';
export function relativeLuminance(r,g,b) {
  const linear=v=>{v=v/255;return v<=.04045?v/12.92:((v+.055)/1.055)**2.4;};
  return .2126*linear(r)+.7152*linear(g)+.0722*linear(b);
}
export function artworkTone(pixels) {
  let sum=0,n=0;
  for(let i=0;i<pixels.length;i+=4){if(pixels[i+3]<180)continue;sum+=relativeLuminance(pixels[i],pixels[i+1],pixels[i+2]);n++;}
  return n&&sum/n<.26?'dark':'light';
}
// Only sample pixels of images the browser has already loaded. No new URL
// requests, no crossOrigin changes, no DB writes. On tainted canvas use cream/navy.
export default function useFullFrameHeroTone() {
  useEffect(()=>{
    const seen=new WeakMap();
    function update(image){
      if(!(image instanceof HTMLImageElement)||!image.matches(ART))return;
      const hero=image.closest(HERO);
      if(!hero||!image.complete||!image.naturalWidth)return;
      const src=image.currentSrc||image.src;
      if(seen.get(image)===src)return;
      seen.set(image,src);
      let tone='light';
      try{
        const canvas=document.createElement('canvas');canvas.width=16;canvas.height=16;
        const context=canvas.getContext('2d',{willReadFrequently:true});
        if(context){context.drawImage(image,0,0,16,16);tone=artworkTone(context.getImageData(0,0,16,16).data);}
      }catch{/* cross-origin image: safe opaque cream surface with navy text */}
      hero.dataset.avArtTone=tone;
    }
    function scan(node){if(!(node instanceof Element))return;if(node.matches(ART))update(node);node.querySelectorAll(ART).forEach(update);}
    function onLoad(e){update(e.target);}
    document.addEventListener('load',onLoad,true);
    scan(document.documentElement);
    const observer=new MutationObserver(records=>{for(const record of records){if(record.type==='attributes'){update(record.target);continue;}for(const node of record.addedNodes)scan(node);}});
    observer.observe(document.body,{childList:true,subtree:true,attributes:true,attributeFilter:['src','srcset']});
    return()=>{observer.disconnect();document.removeEventListener('load',onLoad,true);};
  },[]);
}
