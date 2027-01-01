import React,{useEffect,useRef,useState,useImperativeHandle,forwardRef} from 'react';
import {createMotion,advance,command,limits,spriteSample,catSize,attend} from './living-motion.mjs';
const BASE='/meo-ngu-living/';
const atlasUrl=BASE+'cat-atlas.webp',idleUrl=BASE+'cat-idle-atlas.webp';
function loadImage(url){return new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=url})}
const LivingCat=forwardRef(function LivingCat({active,scene,onPet,onStatus,onComplete,language='vi'},ref){
 const canvas=useRef(null),sim=useRef(createMotion()),callbacks=useRef({onPet,onStatus,onComplete}),projection=useRef(null),last=useRef(''),gesture=useRef(null),hover=useRef(0),activeRef=useRef(active),wake=useRef(null),[ready,setReady]=useState(false),[failed,setFailed]=useState(false);
 callbacks.current={onPet,onStatus,onComplete};sim.current.scene=scene;activeRef.current=active;
 useImperativeHandle(ref,()=>({act(type){const p=projection.current;if(!p)return false;command(sim.current,type,limits(p.w,p.h,sim.current.scene));return true}}),[]);
 useEffect(()=>{let alive=true,raf=0,lastTime=0,art=null,idleArt=null,w=1,h=1,dpr=1;const c=canvas.current;if(!c)return;const ctx=c.getContext('2d',{alpha:true});if(!ctx){setFailed(true);return}
  const motion=window.matchMedia('(prefers-reduced-motion: reduce)');
  function resize(){const box=c.getBoundingClientRect();w=Math.max(1,box.width);h=Math.max(1,box.height);dpr=Math.min(devicePixelRatio||1,1.5);c.width=Math.round(w*dpr);c.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(art)draw()}
  const ro=new ResizeObserver(resize);ro.observe(c);resize();
  function ellipse(x,y,rx,ry,color){ctx.fillStyle=color;ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fill()}
  function draw(){
   ctx.clearRect(0,0,w,h);const s=sim.current,sample=spriteSample(s,motion.matches),source=sample.atlas==='idle'&&idleArt?idleArt:art;
   const frame=sample.atlas==='idle'&&!idleArt?(s.idleKind==='stand'?0:8+sample.frame%3):sample.frame;
   const dw=catSize(w,h,s.y),dh=dw,px=s.x*w,py=s.y*h;
   // Contact shadow at the ground plane, not baked into the character.
   const gradient=ctx.createRadialGradient(px,py,1,px,py,dw*.40);gradient.addColorStop(0,'rgba(19,14,10,.36)');gradient.addColorStop(1,'rgba(19,14,10,0)');
   ctx.save();ctx.translate(px,py);ctx.scale(1,.23);ctx.translate(-px,-py);ellipse(px,py,dw*.42,dw*.42,gradient);ctx.restore();
   if(s.prop){const q=s.prop,x=q.x*w,y=q.y*h,r=Math.max(7,dw*.067);
    if(q.type==='feed'){ellipse(x,y+2,r*1.1,r*.33,'rgba(0,0,0,.23)');ellipse(x,y,r,r*.44,'#9c7656');ellipse(x,y-3,r*.86,r*.35,'#ded2b7');ellipse(x,y-3,r*.68,r*.25,'#795035');for(let i=0;i<7;i++)ellipse(x+(i%4-1.5)*r*.3,y-3+(i%2)*2,2.4,1.6,'#b27c41')}
    else {const yy=y-(q.bob||0)*h;ellipse(x,y+2,r*.86,r*.25,'rgba(0,0,0,.25)');const g=ctx.createRadialGradient(x-r*.25,yy-r*.35,1,x,yy,r);g.addColorStop(0,'#edb08b');g.addColorStop(.4,'#b65538');g.addColorStop(1,'#62301d');ellipse(x,yy,r,r,g);ctx.save();ctx.translate(x,yy);ctx.rotate(q.spin||0);ctx.strokeStyle='#e3ae82';ctx.lineWidth=1.2;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.ellipse(0,i*r*.23,r*Math.sqrt(1-(i*.23)**2)*.93,r*.20,0,0,Math.PI*2);ctx.stroke()}ctx.restore()}
   }
   const breathing=motion.matches?1:1+Math.sin(s.phase*2.2)*.009;
   const bob=s.pose==='walk'&&!motion.matches?Math.sin(s.gait*Math.PI*4)*dh*.006:0;
   ctx.save();ctx.translate(px,py+bob);ctx.scale((s.facing===1?-1:1)*(motion.matches?1:1-.17*Math.sin(s.turn*Math.PI)),breathing);
   ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality='high';
   // Warp the isolated upper-right tail continuously while leaving the head, paws and trunk stable.
   function paint(index,alpha=1){
    const cw=source.width/4,ch=source.height/4,sx=(index%4)*cw,sy=Math.floor(index/4)*ch,left=-dw/2,top=-dh*.8625;
    ctx.globalAlpha=alpha;
    const warp=!motion.matches&&((source===art&&index<8)||(source===idleArt));
    if(!warp){ctx.drawImage(source,sx,sy,cw,ch,left,top,dw,dh);return}
    const cut=.42,split=.68;
    ctx.drawImage(source,sx,sy,cw*split,ch,left,top,dw*split,dh);
    ctx.drawImage(source,sx+cw*split,sy+ch*cut,cw*(1-split),ch*(1-cut),left+dw*split,top+dh*cut,dw*(1-split),dh*(1-cut));
    for(let k=0;k<12;k++){
     const a=k*cut/12,b=(k+1)*cut/12,u=1-a/cut;
     const shift=Math.sin(s.tailPhase*2.4-u*1.4)*s.tailPower*dw*.07*u*u;
     ctx.drawImage(source,sx+cw*split,sy+ch*a,cw*(1-split),ch*(b-a),left+dw*split+shift,top+dh*a,dw*(1-split),dh*(b-a)+.25);
    }
   }
   paint(frame);if(sample.mix&&sample.next!==undefined&&!(sample.atlas==='idle'&&!idleArt))paint(sample.next,sample.mix);
   ctx.restore();
   projection.current={w,h,x:px,y:py,dw,dh};c.dataset.catX=s.x.toFixed(4);c.dataset.catY=s.y.toFixed(4);c.dataset.pose=s.pose;c.dataset.frame=String(frame);c.dataset.atlas=source===idleArt?'idle':'walk';c.dataset.tailPhase=s.tailPhase.toFixed(3);c.dataset.ballX=s.prop?.type==='play'?s.prop.x.toFixed(4):'';c.dataset.attention=s.attention.toFixed(2);
   const label=s.order?.stage==='approach'?'walk':s.pose;if(label!==last.current){last.current=label;callbacks.current.onStatus?.(label)}
   if(s.completed){const done=s.completed;s.completed=null;callbacks.current.onComplete?.(done)}
  }
  function frame(t){raf=0;if(!alive||!art||!activeRef.current||document.hidden)return;const dt=lastTime?Math.min((t-lastTime)/1000,.08):0;lastTime=t;advance(sim.current,dt,w,h,{reduced:motion.matches});draw();raf=requestAnimationFrame(frame)}
  function resume(){lastTime=0;if(!document.hidden&&activeRef.current&&art&&!raf)raf=requestAnimationFrame(frame)}
  wake.current=()=>{if(!activeRef.current||document.hidden){cancelAnimationFrame(raf);raf=0;lastTime=0}else resume()};
  document.addEventListener('visibilitychange',wake.current);
  loadImage(atlasUrl).then(i=>{if(!alive)return;art=i;setReady(true);draw();resume()}).catch(()=>alive&&setFailed(true));
  loadImage(idleUrl).then(i=>{if(!alive)return;idleArt=i;if(art&&activeRef.current)draw()}).catch(()=>{});
  return()=>{alive=false;cancelAnimationFrame(raf);ro.disconnect();document.removeEventListener('visibilitychange',wake.current);wake.current=null}
 },[]);
 useEffect(()=>{wake.current?.()},[active]);
 function point(e){const g=gesture.current;gesture.current=null;if(!g||g.id!==e.pointerId||Math.hypot(e.clientX-g.x,e.clientY-g.y)>12)return;const p=projection.current;if(!p)return;const b=e.currentTarget.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
  if(Math.abs(x-p.x)<p.dw*.36&&y<p.y+5&&y>p.y-p.dh*.72){callbacks.current.onPet?.();return}
  const s=sim.current,kind=s.order?.type==='feed'||s.order?.type==='play'?s.order.type:'call';command(s,kind,limits(p.w,p.h,sim.current.scene),{x:x/p.w,y:y/p.h});
 }
 const tr=(a,b)=>language==='en'?b:a;
 return <><canvas className="mn-living-canvas" ref={canvas} tabIndex={0} role="button" aria-label={tr('Chạm mặt sân để gọi mèo, chạm mèo để vuốt ve.','Tap the ground to call the cat, tap the cat to pet it.')} onPointerDown={e=>{gesture.current={id:e.pointerId,x:e.clientX,y:e.clientY}}} onPointerCancel={()=>{gesture.current=null}} onPointerMove={e=>{if(e.pointerType!=='mouse'||e.buttons||performance.now()-hover.current<130)return;const p=projection.current;if(!p)return;const b=e.currentTarget.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;if(Math.abs(x-p.x)<p.dw*.85&&Math.abs(y-p.y)<p.dh){hover.current=performance.now();attend(sim.current,x/p.w)}}} onPointerUp={point} onKeyDown={e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();callbacks.current.onPet?.()}else if(e.key==='ArrowLeft'||e.key==='ArrowRight'){e.preventDefault();const p=projection.current;if(p)command(sim.current,'call',limits(p.w,p.h,sim.current.scene),{x:sim.current.x+(e.key==='ArrowLeft'?-.16:.16),y:sim.current.y})}}}/>
 {!ready&&<span className="mn-living-status" role="status">{failed?tr('Không tải được nhân vật.','Could not load the cat.'):tr('Đang mở khu vườn…','Opening the garden…')}</span>}</>
});
export default LivingCat;
