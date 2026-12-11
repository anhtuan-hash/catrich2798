import React,{useEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import {useGlobalDriveMusic} from './GlobalDriveMusic.jsx';
import './ScreenEdgeKoi.css';

const FISH = "M 746.6 629 C 746.89 628.93 746.72 628.29 747 628.19 C 749.11 627.45 752.75 628.05 755 628.05 C 760.32 628.06 765.68 628.06 771 627.87 C 782.06 627.47 793.1 626.26 804 624.49 C 809.09 623.66 813.99 622.02 819 620.85 C 834.27 617.26 849.4 611.42 863 603.63 C 871.82 598.57 880.9 593.78 889 587.52 C 898.62 580.08 907.81 571.89 916 562.88 C 920.42 558.02 924.64 553.12 928.76 548 C 931.34 544.79 934.18 541.59 936.07 538 C 929.32 532.48 922.38 527.1 915 522.5 C 899.54 512.86 881.73 506.24 864 502.28 C 857.41 500.81 850.75 499.19 844 498.51 C 828.29 496.92 812.71 496.94 797 498.49 C 783.58 499.81 770.84 503.83 758 507.37 C 748.32 510.04 739.12 514.04 730 518.23 C 720.82 522.46 711.57 527.07 703 532.52 C 680.68 546.71 659.7 562.78 640 580.49 C 634.93 585.05 630.05 589.85 625 594.43 C 622.44 596.75 619.99 600.59 617 602.29 C 616.7 602.46 616.29 602.31 616 602.49 C 611.41 598.42 606.9 594.21 602 590.48 C 589.45 580.93 573.47 575.33 558 573.25 C 553.68 572.67 548.4 571.34 544 572.32 C 543.62 572.4 543.38 572.84 543 572.9 C 546.98 577.52 551.72 581.76 555.16 587 C 562.75 598.55 567.81 613.09 567.27 627 C 566.49 647.02 556.5 665.66 545.71 682 C 543.11 685.94 540.91 690.13 538.22 694 C 533.07 701.4 527.83 708.73 523 716.35  C 551 675 579 646 625 631.85 C 665 620 705 625 746.6 629 Z M 867 554.18 C 864.11 553.51 861.54 553.09 859.27 551 C 854.26 546.4 853.92 537.66 859 532.98 C 861.59 530.59 864.66 530.04 868 529.64 C 870.55 530.1 872.82 530.44 875 532 C 880.84 536.19 881.06 546.38 875.66 551 C 873.04 553.25 870.32 553.81 867 554.18 Z";

const PALETTE = ['#022F60','#286779','#427f89','#376780','#659b9d','#164d72','#397782','#51898e','#244f6b'];

const MARK='/augustverse-mark.svg', EMPTY_MARK='/augustverse-mark-swimming.svg';
const SCHOOL_SIZE=45;
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const mix=(a,b,t)=>a+(b-a)*t;
const ease=t=>t*t*(3-2*t);
const wrap=n=>((n%1)+1)%1;
const rand=(a,b)=>a+Math.random()*(b-a);
const delta=(a,b)=>wrap(b-a+.5)-.5;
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

// Rounded rectangle perimeter, clockwise, starting at top-left tangent.
export function edgePoint(f,w,h,inset=20){
  const m=Math.max(3,Math.min(inset,w/5,h/5)),x=m,y=m,W=Math.max(1,w-2*m),H=Math.max(1,h-2*m);
  const r=Math.min(28,W/4,H/4),a=W-2*r,b=H-2*r,c=Math.PI*r/2;
  const lengths=[a,c,b,c,a,c,b,c],total=lengths.reduce((s,v)=>s+v,0);
  let d=wrap(f)*total,k=0;
  while(k<7&&d>=lengths[k]){d-=lengths[k];k++;}
  const u=d/Math.max(.0001,lengths[k]),q=u*Math.PI/2;
  if(k===0)return {x:x+r+d,y,angle:0,total};
  if(k===1)return {x:x+W-r+r*Math.sin(q),y:y+r-r*Math.cos(q),angle:q,total};
  if(k===2)return {x:x+W,y:y+r+d,angle:Math.PI/2,total};
  if(k===3)return {x:x+W-r+r*Math.cos(q),y:y+H-r+r*Math.sin(q),angle:Math.PI/2+q,total};
  if(k===4)return {x:x+W-r-d,y:y+H,angle:Math.PI,total};
  if(k===5)return {x:x+r-r*Math.sin(q),y:y+H-r+r*Math.cos(q),angle:Math.PI+q,total};
  if(k===6)return {x,y:y+H-r-d,angle:Math.PI*1.5,total};
  return {x:x+r-r*Math.cos(q),y:y+r-r*Math.sin(q),angle:Math.PI*1.5+q,total};
}
export function nearestEdgeFraction(x,y,w,h,inset){
  let best=0,error=Infinity;
  for(let j=0;j<160;j++){const t=j/160,p=edgePoint(t,w,h,inset),d=(p.x-x)**2+(p.y-y)**2;if(d<error){error=d;best=t;}}
  return best;
}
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
const angleDelta=(from,to)=>Math.atan2(Math.sin(to-from),Math.cos(to-from));
const makeFish=i=>({i,s:0,dir:Math.random()<.5?-1:1,speed:rand(20,52),lane:rand(17,38),size:i<5?rand(25,32):rand(13,25),phase:rand(0,6.28),stroke:rand(0,6.28),frequency:rand(1.6,2.6),velocity:0,change:rand(3,13),delay:i*.11+rand(0,.32),age:0,alpha:0,food:null,bite:0,turn:0,angle:null,from:null,returnAge:0});
export default function NavigationMusicalKoi({navRef}){
 const music=useGlobalDriveMusic(),playing=Boolean(music?.playing);
 const activeRef=useRef(playing),wake=useRef(null),canvasRef=useRef(null),glowRef=useRef(null);
 useEffect(()=>{
  const canvas=canvasRef.current,glow=glowRef.current,nav=navRef.current,ctx=canvas?.getContext('2d');
  if(!ctx||!glow||!nav)return;
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
  const markImage=new Image();markImage.src=EMPTY_MARK;
  const paths=Array.from({length:24},(_,k)=>Array.from({length:2},(_,bite)=>{
    return new Path2D(swimContour(k*Math.PI/12,Boolean(bite)));
  }));
  const dockPath=new Path2D(FISH);
  let w=1,h=1,dpr=1,frame=0,last=0,elapsed=0,school=[],mark=null,logo={x:20,y:24},homeS=0,remote=false,localWas=false,returning=false,disposed=false,nextSync=0,wasActive=false,activeAt=0;
  const motion=()=>!reduced.matches&&document.documentElement.dataset.motionEnabled!=='false';
  const active=()=>!offRequested()&&(activeRef.current||remote);
  const syncPresence=()=>{
    const local=activeRef.current&&!offRequested(),prev=readPresence();
    try{if(local){localStorage.setItem(PRESENCE_KEY,JSON.stringify({owner:tabId,at:Date.now()}));localWas=true;}else if(localWas&&prev?.owner===tabId){localStorage.removeItem(PRESENCE_KEY);localWas=false;}}catch{}
    const p=readPresence();remote=Boolean(p&&p.owner!==tabId&&Date.now()-p.at<90000&&!offRequested());
    nextSync=Date.now()+2500;
  };
  const measure=()=>{
    const vw=document.documentElement.clientWidth,vh=window.innerHeight;
    if(vw!==w||vh!==h){w=Math.max(1,vw);h=Math.max(1,vh);dpr=Math.min(window.devicePixelRatio||1,1.5);canvas.width=Math.round(w*dpr);canvas.height=Math.round(h*dpr);ctx.setTransform(dpr,0,0,dpr,0,0);}
    const img=nav.querySelector('.brian-nav__brand img'),r=img?.getBoundingClientRect();
    if(r?.width&&r?.height){logo={x:r.left+r.width*.55,y:r.top+r.height*.70};homeS=nearestEdgeFraction(logo.x,logo.y,w,h,23);}
  };
  const markAway=away=>{
    if(away){const img=nav.querySelector('.brian-nav__brand img');if(mark&&mark!==img&&mark.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);mark=img;if(mark?.getAttribute('src')===MARK&&markImage.complete&&markImage.naturalWidth)mark.setAttribute('src',EMPTY_MARK);}
    else{if(mark?.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);mark=null;}
  };
  const clear=()=>ctx.clearRect(0,0,w,h);
  const reset=()=>{school=[];returning=false;clear();markAway(false);};
  const launch=()=>{school=Array.from({length:SCHOOL_SIZE},(_,i)=>({...makeFish(i),s:homeS}));returning=false;elapsed=0;};
  const position=f=>{const p=edgePoint(f.s,w,h,f.lane+Math.sin(f.stroke)*.9);return p;};
  const startReturn=()=>{returning=true;school.forEach((f,i)=>{f.food=null;f.returnAge=0;f.returnDelay=i*.045+rand(0,.35);f.from=null;});};
  const paint=(f,p,angle,alpha,docking=false)=>{
    if(alpha<=.005)return;
    const scale=f.size/413;
    const k=Math.floor(wrap(f.stroke/(Math.PI*2))*24);
    ctx.save();ctx.globalAlpha=alpha;ctx.translate(p.x,p.y);ctx.rotate(angle+.22+Math.sin(f.stroke)*.055);ctx.scale(scale,scale);ctx.translate(-730,-606);
    ctx.fillStyle=PALETTE[f.i%PALETTE.length];ctx.fill(docking?dockPath:paths[k][f.bite>0?1:0],'evenodd');
    ctx.restore();
  };
  const tick=now=>{
    frame=0;if(disposed||document.hidden)return;
    if(!motion()){reset();glow.dataset.active='false';return;}
    if(last&&now-last<32){frame=requestAnimationFrame(tick);return;}
    const dt=last?Math.min(.08,(now-last)/1000):0;last=now;elapsed+=dt;
    if(Date.now()>=nextSync){syncPresence();measure();}
    const on=active();if(on)activeAt=Date.now();
    const keep=on||(!offRequested()&&Date.now()-activeAt<1100);
    glow.dataset.active=String(on);
    if(keep&&!school.length)launch();
    if(!keep&&school.length&&!returning)startReturn();
    if(keep&&returning)launch();
    clear();
    const total=edgePoint(0,w,h,23).total;
    for(const f of school){
      f.age+=dt;f.bite=Math.max(0,f.bite-dt);f.stroke=wrap((f.stroke+dt*Math.PI*2*f.frequency*(f.bite>0?.55:1))/(Math.PI*2))*Math.PI*2;
      if(f.age<f.delay)continue;
      let p=position(f),angle=p.angle+(f.dir<0?Math.PI:0);
      if(returning){
        if(f.alpha<.005)continue;
        f.returnAge+=dt;
        if(f.returnAge>f.returnDelay){
          if(!f.from){
            const d=delta(f.s,homeS);
            f.dir=Math.sign(d)||f.dir;
            const target=p.angle+(f.dir<0?Math.PI:0);
            f.angle=f.angle??target;
            const err=angleDelta(f.angle,target);f.angle+=err*Math.min(1,dt*6);
            f.velocity=swimVelocity(f.velocity,Math.max(90,total/24),f.stroke,dt,Math.abs(err)>.55);
            const step=Math.min(Math.abs(d),f.velocity*dt/total);
            f.s=wrap(f.s+f.dir*step);p=position(f);angle=f.angle;
            if(Math.abs(d)<=step+.0002){f.from={x:p.x,y:p.y};f.dockAge=0;}
          }
          if(f.from){f.dockAge+=dt;const q=clamp(f.dockAge/.9,0,1);p={x:mix(f.from.x,logo.x,ease(q)),y:mix(f.from.y,logo.y,ease(q))};angle=Math.atan2(logo.y-f.from.y,logo.x-f.from.x);f.alpha=1-ease(q);}
        }
        paint(f,p,angle,f.alpha,Boolean(f.from)&&f.dockAge>.75);continue;
      }
      const age=f.age-f.delay,depart=clamp(age/1.25,0,1);f.alpha=ease(depart);
      if(depart<1){p={x:mix(logo.x,p.x,ease(depart)),y:mix(logo.y,p.y,ease(depart))};paint(f,p,Math.atan2(p.y-logo.y,p.x-logo.x),f.alpha,depart<.15);continue;}
      f.change-=dt;
      if(f.change<=0){
        f.change=rand(4,15);f.speed=rand(18,55);
        if(Math.random()<.37)f.dir*=-1;
        if(!f.food&&Math.random()<.66){const distance=rand(45,125)/total;f.food={s:wrap(f.s+f.dir*distance),kind:Math.random()<.52?'bubble':'food',life:9};}
      }
      if(f.food){
        f.food.life-=dt;
        if(f.food.life<=0)f.food=null;
        else{const gap=delta(f.s,f.food.s);f.dir=Math.sign(gap)||f.dir;const target=edgePoint(f.food.s,w,h,f.lane);
          if(Math.abs(gap)*total<f.size*.46+3){f.bite=.38;f.food=null;f.change=rand(2,8);}
          else{ctx.save();ctx.globalAlpha=.72;if(f.food.kind==='bubble'){ctx.strokeStyle='#62aeba';ctx.lineWidth=.9;ctx.beginPath();ctx.arc(target.x,target.y,2.5,0,Math.PI*2);ctx.stroke();}else{ctx.fillStyle='#c8944b';ctx.beginPath();ctx.arc(target.x,target.y,1.7,0,Math.PI*2);ctx.fill();}ctx.restore();}
        }
      }
      const target=p.angle+(f.dir<0?Math.PI:0);
      f.angle=f.angle??target;
      const error=angleDelta(f.angle,target);
      // Brake first, bend and turn head-first, then resume tail-driven propulsion.
      f.angle+=error*Math.min(1,dt*5.5);
      f.velocity=swimVelocity(f.velocity,f.speed*(f.bite>0?.12:1),f.stroke,dt,Math.abs(error)>.48);
      if(Math.abs(error)<.65)f.s=wrap(f.s+f.dir*f.velocity*dt/total);
      p=position(f);
      paint(f,p,f.angle,f.alpha);
    }
    markAway(school.some(f=>f.alpha>.12));
    if(returning&&school.every(f=>f.alpha<=.005)){reset();if(!keep)return;}
    if(keep||school.length)frame=requestAnimationFrame(tick);
  };
  const refresh=()=>{syncPresence();measure();glow.dataset.active=String(active()&&motion()&&!document.hidden);if(!document.hidden&&motion()&&(active()||school.length)&&!frame){last=0;frame=requestAnimationFrame(tick);}};
  const visibility=()=>{if(document.hidden||!motion()){cancelAnimationFrame(frame);frame=0;last=0;glow.dataset.active='false';if(!motion())reset();}else refresh();};
  const observer=new MutationObserver(visibility);observer.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-enabled']});
  const pulse=window.setInterval(refresh,2500);
  wake.current=refresh;window.addEventListener('resize',refresh);window.addEventListener('storage',refresh);window.addEventListener('pageshow',refresh);document.addEventListener('visibilitychange',visibility);reduced.addEventListener?.('change',visibility);refresh();
  return()=>{disposed=true;cancelAnimationFrame(frame);clearInterval(pulse);observer.disconnect();reset();wake.current=null;window.removeEventListener('resize',refresh);window.removeEventListener('storage',refresh);window.removeEventListener('pageshow',refresh);document.removeEventListener('visibilitychange',visibility);reduced.removeEventListener?.('change',visibility);};
 },[navRef]);
 useEffect(()=>{activeRef.current=playing;wake.current?.();},[playing]);
 return typeof document==='undefined'?null:createPortal(<><div ref={glowRef} className="av-siri-edge-glow" data-active="false" aria-hidden="true"><i/><b/></div><canvas ref={canvasRef} className="av-screen-edge-koi" aria-hidden="true"/></>,document.body);
}
