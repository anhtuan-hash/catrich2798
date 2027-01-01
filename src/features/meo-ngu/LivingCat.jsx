import React,{useEffect,useRef,useState,useImperativeHandle,forwardRef} from 'react';
import {createMotion,advance,command,limits,spriteFrame,clamp} from './living-motion.mjs';
const BASE='/meo-ngu-living/';
const atlasUrl=BASE+'cat-atlas.webp';
function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url})}
const LivingCat=forwardRef(function LivingCat({active,scene,onPet,onStatus,onComplete,language='vi'},ref){
 const canvas=useRef(null),sim=useRef(createMotion()),callbacks=useRef({onPet,onStatus,onComplete}),projection=useRef(null),last=useRef(''),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 callbacks.current={onPet,onStatus,onComplete};
 useImperativeHandle(ref,()=>({act(type){const p=projection.current;if(!p)return false;command(sim.current,type,limits(p.w,p.h));return true}}),[]);
 useEffect(()=>{let alive=true,raf=0,lastTime=0,art=null,visible=active,w=1,h=1,dpr=1;const c=canvas.current;if(!c)return;const ctx=c.getContext('2d',{alpha:true});if(!ctx){setFailed(true);return}
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){const box=c.getBoundingClientRect();w=Math.max(1,box.width);h=Math.max(1,box.height);dpr=Math.min(devicePixelRatio||1,1.5);c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(art)draw()}
  const ro=new ResizeObserver(resize);ro.observe(c);resize();
  function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
  function draw(){
   ctx.clearRect(0,0,w,h);const s=sim.current,frame=spriteFrame(s,motion.matches),cw=art.width/4,ch=art.height/4;
   const mobile=w/h<1.6,scale=Math.min(h*(mobile?.61:.77),w*(mobile?.82:.32))/ch;
   const dw=cw*scale,dh=ch*scale,px=s.x*w,py=s.y*h;
   // Contact shadow at the ground plane, not baked into the character.
   const gradient=ctx.createRadialGradient(px,py,1,px,py,dw*.40);gradient.addColorStop(0,'rgba(19,14,10,.36)');gradient.addColorStop(1,'rgba(19,14,10,0)');
   ctx.save();ctx.translate(px,py);ctx.scale(1,.23);ctx.translate(-px,-py);ellipse(px,py,dw*.42,dw*.42,gradient);ctx.restore();
   if(s.prop){const q=s.prop,x=q.x*w,y=q.y*h,r=Math.max(7,dw*.067);
    if(q.type==='feed'){ellipse(x,y+2,r*1.1,r*.33,'rgba(0,0,0,.23)');ellipse(x,y,r,r*.44,'#9c7656');ellipse(x,y-3,r*.86,r*.35,'#ded2b7');ellipse(x,y-3,r*.68,r*.25,'#795035');for(let i=0;i<7;i++)ellipse(x+(i%4-1.5)*r*.3,y-3+(i%2)*2,2.4,1.6,'#b27c41')}
    else {const yy=y-(q.bob||0)*h;ellipse(x,y+2,r*.86,r*.25,'rgba(0,0,0,.25)');const g=ctx.createRadialGradient(x-r*.25,yy-r*.35,1,x,yy,r);g.addColorStop(0,'#edb08b');g.addColorStop(.4,'#b65538');g.addColorStop(1,'#62301d');ellipse(x,yy,r,r,g);ctx.save();ctx.translate(x,yy);ctx.rotate(q.spin||0);ctx.strokeStyle='#e3ae82';ctx.lineWidth=1.2;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.ellipse(0,i*r*.23,r*Math.sqrt(1-(i*.23)**2)*.93,r*.20,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}
   }
   const breathing=motion.matches?1:1+Math.sin(s.phase*2.2)*.009;
   const bob=s.pose==='walk'&&!motion.matches?Math.sin(s.phase*12)*1.25:0;
   ctx.save();ctx.translate(px,py+bob);ctx.scale(s.facing===1?-1:1,breathing);ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';ctx.drawImage(art,(frame%4)*cw,Math.floor(frame/4)*ch,cw,ch,-dw/2,-dh*.8625,dw,dh);ctx.restore();
   projection.current={w,h,x:px,y:py,dw,dh};c.dataset.catX=s.x.toFixed(4);c.dataset.catY=s.y.toFixed(4);c.dataset.pose=s.pose;c.dataset.frame=String(frame);
   const label=s.order?.stage==='approach'?'walk':s.pose;if(label!==last.current){last.current=label;callbacks.current.onStatus?.(label)}
   if(s.completed){const done=s.completed;s.completed=null;callbacks.current.onComplete?.(done)}
  }
  function frame(t){raf=0;if(!alive||!art||!visible||document.hidden)return;const dt=lastTime?Math.min((t-lastTime)/1000,.08):0;lastTime=t;advance(sim.current,dt,w,h,{reduced:motion.matches});draw();raf=requestAnimationFrame(frame)}
  function resume(){lastTime=0;if(!document.hidden&&visible&&art&&!raf)raf=requestAnimationFrame(frame)}
  document.addEventListener('visibilitychange',resume);
  loadImage(atlasUrl).then(i=>{if(!alive)return;art=i;setReady(true);draw();resume()}).catch(()=>alive&&setFailed(true));
  return()=>{alive=false;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('visibilitychange',resume)}
 },[active]);
 function point(e){const p=projection.current;if(!p)return;const b=e.currentTarget.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
  if(Math.abs(x-p.x)<p.dw*.36&&y<p.y+5&&y>p.y-p.dh*.72){callbacks.current.onPet?.();return}
  const s=sim.current,kind=s.order?.type==='feed'||s.order?.type==='play'?s.order.type:'call';command(s,kind,limits(p.w,p.h),{x:x/p.w,y:y/p.h});
 }
 const tr=(a,b)=>language==='en'?b:a;
 return <><canvas className="mn-living-canvas" ref={canvas} tabIndex={0} role="button" aria-label={tr('Chạm mặt sân để gọi mèo, chạm mèo để vuốt ve.','Tap the ground to call the cat, tap the cat to pet it.')} onPointerUp={point} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();callbacks.current.onPet?.()}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const p=projection.current;if(p)command(sim.current,'call',limits(p.w,p.h),{x:sim.current.x+(e.key==='ArrowLeft'?-.16:.16),y:sim.current.y})}}}/>
 {!ready&&<span className="mn-living-status" role="status">{failed?tr('Không tải được nhân vật.','Could not load the cat.'):tr('Đang mở khu vườn…','Opening the garden…')}</span>}</>
});
export default LivingCat;
