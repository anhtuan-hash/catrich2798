import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {useGlobalDriveMusic} from './GlobalDriveMusic.jsx';
import './ScreenEdgeKoi.css';

const FISH = "M 746.6 629 C 746.89 628.93 746.72 628.29 747 628.19 C 749.11 627.45 752.75 628.05 755 628.05 C 760.32 628.06 765.68 628.06 771 627.87 C 782.06 627.47 793.1 626.26 804 624.49 C 809.09 623.66 813.99 622.02 819 620.85 C 834.27 617.26 849.4 611.42 863 603.63 C 871.82 598.57 880.9 593.78 889 587.52 C 898.62 580.08 907.81 571.89 916 562.88 C 920.42 558.02 924.64 553.12 928.76 548 C 931.34 544.79 934.18 541.59 936.07 538 C 929.32 532.48 922.38 527.1 915 522.5 C 899.54 512.86 881.73 506.24 864 502.28 C 857.41 500.81 850.75 499.19 844 498.51 C 828.29 496.92 812.71 496.94 797 498.49 C 783.58 499.81 770.84 503.83 758 507.37 C 748.32 510.04 739.12 514.04 730 518.23 C 720.82 522.46 711.57 527.07 703 532.52 C 680.68 546.71 659.7 562.78 640 580.49 C 634.93 585.05 630.05 589.85 625 594.43 C 622.44 596.75 619.99 600.59 617 602.29 C 616.7 602.46 616.29 602.31 616 602.49 C 611.41 598.42 606.9 594.21 602 590.48 C 589.45 580.93 573.47 575.33 558 573.25 C 553.68 572.67 548.4 571.34 544 572.32 C 543.62 572.4 543.38 572.84 543 572.9 C 546.98 577.52 551.72 581.76 555.16 587 C 562.75 598.55 567.81 613.09 567.27 627 C 566.49 647.02 556.5 665.66 545.71 682 C 543.11 685.94 540.91 690.13 538.22 694 C 533.07 701.4 527.83 708.73 523 716.35  C 551 675 579 646 625 631.85 C 665 620 705 625 746.6 629 Z M 867 554.18 C 864.11 553.51 861.54 553.09 859.27 551 C 854.26 546.4 853.92 537.66 859 532.98 C 861.59 530.59 864.66 530.04 868 529.64 C 870.55 530.1 872.82 530.44 875 532 C 880.84 536.19 881.06 546.38 875.66 551 C 873.04 553.25 870.32 553.81 867 554.18 Z";

const PALETTE = ['#022F60','#286779','#427f89','#376780','#659b9d','#164d72','#397782','#51898e','#244f6b'];

const MARK='/augustverse-mark.svg', EMPTY_MARK='/augustverse-mark-swimming.svg';
const SCHOOL_SIZE=10;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const wrap=n=>((n%1)+1)%1;
const rand=(a,b)=>a+Math.random()*(b-a);
const PRESENCE_KEY='av-living-koi-presence-v1', MUSIC_OFF_KEY='av-drive-music-off-v1';
const tabId=Math.random().toString(36).slice(2);
const readPresence=()=>{try{return JSON.parse(localStorage.getItem(PRESENCE_KEY)||'null');}catch{return null;}};
const offRequested=()=>{try{return localStorage.getItem(MUSIC_OFF_KEY)==='1';}catch{return false;}};
export const motionContour = (wag, flex, eyelid=0, smile=0) => {
  const w=clamp(wag,-30,30), f=clamp(flex,-1,1);
  const upper=572+w*.75, lower=690+w;
  const eyeH=10.5*(1-clamp(eyelid,0,1));
  const eye=eyelid>.82
    ? ' M 859 543 Q 868 '+(smile?534:548)+' 877 543 L 877 547 Q 868 '+(smile?538:552)+' 859 547 Z'
    : ' M 868 '+(544-eyeH)+' C 881 '+(544-eyeH)+' 881 '+(544+eyeH)+' 868 '+(544+eyeH)+' C 855 '+(544+eyeH)+' 855 '+(544-eyeH)+' 868 '+(544-eyeH)+' Z';
  return 'M 616 603 C 671 551 723 510 794 498 C 851 489 901 510 936 538 C 908 581 864 609 811 621 C 743 638 677 630 616 632 C 588 651 550 '+(lower-12)+' 523 '+lower+' C 548 '+(665+w*.78)+' 566 '+(639+w*.4)+' 566 618 C 565 '+(599+w*.35)+' 550 '+(upper+9)+' 543 '+upper+' C 572 '+(upper-3-f*8)+' 600 '+(588+w*.35)+' 616 603 Z'+eye;
};

// A travelling body wave grows toward the tail; the head stays nearly steady.
// All contour commands use absolute paired coordinates, including the eye.
export function swimContour(phase,bite=false){
  const body=motionContour(Math.sin(phase)*13,Math.cos(phase));
  const mouth=bite?body.replace('936 538 C 908 581','936 538 L 902 551 L 927 553 C 908 581'):body;
  return mouth.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g,(_,sx,sy)=>{
    const x=Number(sx),y=Number(sy),k=clamp((910-x)/387,0,1);
    const wave=Math.sin(phase-k*2.6)*Math.pow(k,1.55)*57;
    return sx+' '+(y+wave).toFixed(2);
  });
}
export function swimVelocity(current,cruise,phase,dt,braking=false){
  const thrust=.70+.56*Math.pow(Math.sin(phase),2);
  const target=braking?0:Math.max(0,cruise)*thrust;
  return mix(Math.max(0,current),target,1-Math.exp(-Math.max(0,dt)*(braking?9:5)));
}

// Horizontal lanes within the navigation's own clipped canvas. A reverse turn
// compresses the silhouette horizontally rather than flipping it upside down.
export function headerLane(h,size,lane){
 const bottom=Math.max(size*.28+3,h-size*.35-3);
 return clamp(bottom-lane*Math.min(5,h*.075),size*.30+3,Math.max(size*.30+3,h-size*.35-3));
}
const makeFish=i=>({i,x:0,face:1,heading:1,velocity:0,speed:rand(17,42),lane:i%3,drift:rand(0,6.28),size:i<3?rand(26,32):rand(16,25),stroke:rand(0,6.28),frequency:rand(1.6,2.5),change:rand(6,18),delay:i*.42+rand(0,.5),age:0,alpha:0,food:null,bite:0,returnDelay:0,returnAge:0,dock:null});
export default function NavigationMusicalKoi({navRef,suspended=false}){
 const music=useGlobalDriveMusic(),playing=Boolean(music?.playing);
 const activeRef=useRef(playing),wake=useRef(null),canvasRef=useRef(null),glowRef=useRef(null);
 useEffect(()=>{
  if(suspended)return;
  const canvas=canvasRef.current,glow=glowRef.current,nav=navRef.current,ctx=canvas?.getContext('2d');
  if(!ctx||!glow||!nav)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const markImage=new Image();markImage.src=EMPTY_MARK;
  const paths=Array.from({length:32},(_,k)=>Array.from({length:2},(_,bite)=>new Path2D(swimContour(k*Math.PI/16,Boolean(bite)))));
  const dockPath=new Path2D(FISH);
  let w=1,h=1,dpr=1,frame=0,last=0,elapsed=0,school=[],mark=null,logo={x:20,y:24},left=36,right=300,remote=false,localWas=false,returning=false,disposed=false,nextSync=0;
  const motion=()=>!reduced.matches&&document.documentElement.dataset.motionEnabled!=='false';
  const overlay=()=>document.documentElement.dataset.avAuthOverlay==='true';
  const active=()=>!offRequested()&&(activeRef.current||remote);
  const syncPresence=()=>{
   const local=activeRef.current&&!offRequested(),prev=readPresence();
   try{if(local){localStorage.setItem(PRESENCE_KEY,JSON.stringify({owner:tabId,at:Date.now()}));localWas=true;}else if(localWas&&prev?.owner===tabId){localStorage.removeItem(PRESENCE_KEY);localWas=false;}}catch{}
   const p=readPresence();remote=Boolean(p&&p.owner!==tabId&&Date.now()-p.at<90000&&!offRequested());nextSync=Date.now()+2500;
  };
  const measure=()=>{
   const box=canvas.getBoundingClientRect(),vw=box.width,vh=box.height;
   if(vw<80||vh<22)return false;
   if(vw!==w||vh!==h){const oldW=w;w=vw;h=vh;dpr=Math.min(window.devicePixelRatio||1,2);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);if(oldW>1)school.forEach(f=>{f.x*=w/oldW;f.food=null;});}
   const r=nav.querySelector('.brian-nav__brand img')?.getBoundingClientRect();
   if(r?.width&&r?.height)logo={x:r.left-box.left+r.width*.55,y:r.top-box.top+r.height*.70};
   const hub=nav.querySelector('.av-dynamic-hub')?.getBoundingClientRect();
   left=clamp(logo.x+22,24,Math.max(24,w-80));
   right=Math.max(left+24,Math.min(w-20,hub?.width&&hub.left>box.left+left+100?hub.left-box.left-18:w-20));
   right=Math.min(w-15,right);
   return true;
  };
  const markAway=away=>{
   if(away){const img=nav.querySelector('.brian-nav__brand img');if(mark&&mark!==img&&mark.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);mark=img;if(mark?.getAttribute('src')===MARK&&markImage.complete&&markImage.naturalWidth)mark.setAttribute('src',EMPTY_MARK);}
   else{if(mark?.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);mark=null;}
  };
  const clear=()=>ctx.clearRect(0,0,w,h);
  const reset=()=>{school=[];returning=false;clear();markAway(false);};
  const launch=()=>{school=Array.from({length:SCHOOL_SIZE},(_,i)=>({...makeFish(i),x:left}));returning=false;elapsed=0;};
  const yOf=f=>headerLane(h,f.size,f.lane)+Math.sin(elapsed*.9+f.drift)*1.1;
  const startReturn=()=>{returning=true;school.forEach((f,i)=>{f.food=null;f.returnAge=0;f.returnDelay=i*.10+rand(0,.4);f.dock=null;});};
  const paint=(f,x,y,alpha,docking=false)=>{
   if(alpha<=.005)return;
   const scale=Math.min(f.size/413,(h-8)/300),k=Math.floor(wrap(f.stroke/(Math.PI*2))*32);
   ctx.save();ctx.globalAlpha=alpha;ctx.translate(x,y);ctx.scale((f.face<0?-1:1)*Math.max(.10,Math.abs(f.face)),1);ctx.rotate(.22+Math.sin(f.stroke)*.035);ctx.scale(scale,scale);ctx.translate(-730,-606);
   ctx.fillStyle=PALETTE[f.i%PALETTE.length];ctx.fill(docking?dockPath:paths[k][f.bite>0?1:0],'evenodd');ctx.restore();
  };
  const turnAndSwim=(f,dt,speed)=>{
   f.face=mix(f.face,f.heading,1-Math.exp(-dt*6));
   const aligned=Math.abs(f.face-f.heading)<.40;
   f.velocity=swimVelocity(f.velocity,speed,f.stroke,dt,!aligned);
   return aligned?f.heading*f.velocity*dt:0;
  };
  const tick=now=>{
   frame=0;if(disposed||document.hidden||overlay()){last=0;return;}
   if(!motion()){reset();glow.dataset.active='false';return;}
   if(last&&now-last<32){frame=requestAnimationFrame(tick);return;}
   const dt=last?Math.min(.08,(now-last)/1000):0;last=now;elapsed+=dt;
   if(Date.now()>=nextSync){syncPresence();measure();}
   const on=active();
   // The decorative koi are independent of music. Only the edge glow follows playback.
   const keep=motion();
   glow.dataset.active=String(on);
   if(keep&&!school.length)launch();
   if(!keep&&school.length&&!returning)startReturn();
   if(keep&&returning)launch();
   clear();
   for(const f of school){
    f.age+=dt;f.bite=Math.max(0,f.bite-dt);f.stroke=wrap((f.stroke+dt*Math.PI*2*f.frequency*(f.bite>0?.55:1))/(Math.PI*2))*Math.PI*2;
    if(f.age<f.delay)continue;
    const y=yOf(f);
    if(returning){
     if(f.alpha<.005)continue;
     f.returnAge+=dt;
     if(f.returnAge>f.returnDelay){
      if(!f.dock){f.heading=-1;f.x=Math.max(left,f.x+turnAndSwim(f,dt,Math.max(65,(right-left)/12)));if(f.x<=left+.4)f.dock={age:0,y};}
      if(f.dock){f.dock.age+=dt;const q=clamp(f.dock.age/1.1,0,1),t=ease(q);f.face=mix(-1,1,ease(clamp((q-.75)/.25,0,1)));f.alpha=1-t;paint(f,mix(left,logo.x,t),mix(f.dock.y,logo.y,t),f.alpha,q>.8);continue;}
     }
     paint(f,f.x,y,f.alpha);continue;
    }
    const depart=clamp((f.age-f.delay)/1.25,0,1);f.alpha=ease(depart);
    if(depart<1){paint(f,mix(logo.x,left,f.alpha),mix(logo.y,y,f.alpha),f.alpha,depart<.15);continue;}
    f.change-=dt;
    if(f.change<=0){f.change=rand(6,19);f.speed=rand(17,42);if(Math.random()<.27&&f.x>left+45&&f.x<right-45)f.heading*=-1;
     if(!f.food&&Math.random()<.48){const x=clamp(f.x+f.heading*rand(40,105),left+8,right-8);if(Math.abs(x-f.x)>25)f.food={x,kind:Math.random()<.55?'bubble':'food',life:8};}}
    if(f.food){f.food.life-=dt;if(f.food.life<=0)f.food=null;else{
      const gap=f.food.x-f.x;f.heading=Math.sign(gap)||f.heading;
      if(Math.abs(gap)<f.size*.42+3&&Math.abs(f.face-f.heading)<.4){f.bite=.42;f.food=null;f.change=rand(3,10);}
      else{ctx.save();ctx.globalAlpha=.7;if(f.food.kind==='bubble'){ctx.strokeStyle='#62aeba';ctx.lineWidth=.9;ctx.beginPath();ctx.arc(f.food.x,y,2.5,0,Math.PI*2);ctx.stroke();}else{ctx.fillStyle='#c8944b';ctx.beginPath();ctx.arc(f.food.x,y,1.7,0,Math.PI*2);ctx.fill();}ctx.restore();}
    }}
    if(f.x>=right-1&&f.heading>0){f.heading=-1;f.food=null;}
    if(f.x<=left+1&&f.heading<0){f.heading=1;f.food=null;}
    f.x=clamp(f.x+turnAndSwim(f,dt,f.speed*(f.bite>0?.12:1)),left,right);
    paint(f,f.x,y,f.alpha);
   }
   markAway(school.some(f=>f.alpha>.12));
   if(returning&&school.every(f=>f.alpha<=.005)){reset();if(!keep)return;}
   if(keep||school.length)frame=requestAnimationFrame(tick);
  };
  const refresh=()=>{syncPresence();if(overlay()){cancelAnimationFrame(frame);frame=0;last=0;return;}const valid=measure();glow.dataset.active=String(active()&&motion()&&!document.hidden);if(valid&&!document.hidden&&motion()&&!frame){last=0;frame=requestAnimationFrame(tick);}};
  const visibility=()=>{if(overlay()){cancelAnimationFrame(frame);frame=0;last=0;return;}if(document.hidden||!motion()){cancelAnimationFrame(frame);frame=0;last=0;glow.dataset.active='false';if(!motion())reset();}else refresh();};
  const observer=new MutationObserver(visibility);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-enabled','data-av-auth-overlay']});
  const ro=typeof ResizeObserver==='function'?new ResizeObserver(refresh):null;ro?.observe(nav);
  const pulse=window.setInterval(refresh,2500);
  wake.current=refresh;window.addEventListener('resize',refresh);window.addEventListener('storage',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',visibility);reduced.addEventListener?.('change',visibility);refresh();
  return()=>{disposed=true;cancelAnimationFrame(frame);clearInterval(pulse);observer.disconnect();ro?.disconnect();reset();wake.current=null;window.removeEventListener('resize',refresh);window.removeEventListener('storage',refresh);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener?.('change',visibility);};
 },[navRef,suspended]);
 useEffect(()=>{activeRef.current=playing;wake.current?.();},[playing]);
 return typeof document==='undefined'?null:<><canvas ref={canvasRef} className="av-header-koi" aria-hidden="true"/>{createPortal(<div ref={glowRef} className="av-siri-edge-glow" data-active="false" aria-hidden="true"><span data-edge="top"/><span data-edge="right"/><span data-edge="bottom"/><span data-edge="left"/></div>,document.body)}</>;
}

