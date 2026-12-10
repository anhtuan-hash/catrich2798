import React, { useEffect, useRef } from 'react';
import { useGlobalDriveMusic } from './GlobalDriveMusic.jsx';

// The original Augustverse mark draws its fish in negative space. The
// outline below follows that exact contour; the open belly closes along
// the adjoining wave. The eye is cut out from the travelling silhouette.
const FISH = "M 746.6 629 C 746.89 628.93 746.72 628.29 747 628.19 C 749.11 627.45 752.75 628.05 755 628.05 C 760.32 628.06 765.68 628.06 771 627.87 C 782.06 627.47 793.1 626.26 804 624.49 C 809.09 623.66 813.99 622.02 819 620.85 C 834.27 617.26 849.4 611.42 863 603.63 C 871.82 598.57 880.9 593.78 889 587.52 C 898.62 580.08 907.81 571.89 916 562.88 C 920.42 558.02 924.64 553.12 928.76 548 C 931.34 544.79 934.18 541.59 936.07 538 C 929.32 532.48 922.38 527.1 915 522.5 C 899.54 512.86 881.73 506.24 864 502.28 C 857.41 500.81 850.75 499.19 844 498.51 C 828.29 496.92 812.71 496.94 797 498.49 C 783.58 499.81 770.84 503.83 758 507.37 C 748.32 510.04 739.12 514.04 730 518.23 C 720.82 522.46 711.57 527.07 703 532.52 C 680.68 546.71 659.7 562.78 640 580.49 C 634.93 585.05 630.05 589.85 625 594.43 C 622.44 596.75 619.99 600.59 617 602.29 C 616.7 602.46 616.29 602.31 616 602.49 C 611.41 598.42 606.9 594.21 602 590.48 C 589.45 580.93 573.47 575.33 558 573.25 C 553.68 572.67 548.4 571.34 544 572.32 C 543.62 572.4 543.38 572.84 543 572.9 C 546.98 577.52 551.72 581.76 555.16 587 C 562.75 598.55 567.81 613.09 567.27 627 C 566.49 647.02 556.5 665.66 545.71 682 C 543.11 685.94 540.91 690.13 538.22 694 C 533.07 701.4 527.83 708.73 523 716.35  C 551 675 579 646 625 631.85 C 665 620 705 625 746.6 629 Z M 867 554.18 C 864.11 553.51 861.54 553.09 859.27 551 C 854.26 546.4 853.92 537.66 859 532.98 C 861.59 530.59 864.66 530.04 868 529.64 C 870.55 530.1 872.82 530.44 875 532 C 880.84 536.19 881.06 546.38 875.66 551 C 873.04 553.25 870.32 553.81 867 554.18 Z";
const MARK = '/augustverse-mark.svg';
const EMPTY_MARK = '/augustverse-mark-swimming.svg';
const ease = t => t*t*(3-2*t);
const clamp = (n,lo,hi) => Math.max(lo,Math.min(hi,n));
const mix = (a,b,t) => a+(b-a)*t;
// Leisurely movement: ~30 seconds per journey, with small playful rests.
const JOURNEY_MS = 30600;
const swimEase = t => t-Math.sin(t*2*Math.PI)/(2*Math.PI)*.16;
const bend = (d, amount) => d.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g, (_,sx,sy) => {
  const x=Number(sx), y=Number(sy);
  const tail=clamp((710-x)/187,0,1);
  return sx+' '+(y+amount*tail*tail).toFixed(2);
});

export default function NavigationMusicalKoi({navRef}) {
  const music=useGlobalDriveMusic();
  const playing=Boolean(music?.playing);
  const playingRef=useRef(playing), wake=useRef(null);
  const overlay=useRef(null), swimmer=useRef(null), shape=useRef(null), trail=useRef(null), bubbles=useRef(null);
  useEffect(()=>{
    const svg=overlay.current, group=swimmer.current, path=shape.current, wakePath=trail.current;
    const nav=navRef.current, bubbleGroup=bubbles.current;
    if(!svg||!group||!path||!wakePath||!nav||!bubbleGroup)return;
    const bubbleNodes=Array.from(bubbleGroup.children);
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const preload=new Image(); preload.src=EMPTY_MARK;
    let frame=0, lastTime=0, elapsed=0, away=false, returning=null, last=null, disposed=false;
    let mark=null;
    const setAway=value=>{
      if(value===away)return;
      away=value;
      if(value){
        mark=nav.querySelector('.brian-nav__brand img');
        if(mark?.getAttribute('src')===MARK&&preload.complete&&preload.naturalWidth)mark.setAttribute('src',EMPTY_MARK);
      }else{
        if(mark?.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);
        mark=null;
      }
    };
    const dock=()=>{
      setAway(false);group.setAttribute('opacity','0');wakePath.setAttribute('opacity','0');bubbleGroup.setAttribute('opacity','0');
      elapsed=0;returning=null;last=null;lastTime=0;
    };
    const geometry=()=>{
      const rect=svg.getBoundingClientRect(), img=nav.querySelector('.brian-nav__brand img')?.getBoundingClientRect();
      if(!img||rect.width<120||rect.height<24||!img.width||!img.height)return null;
      const unit=Math.min(img.width/720,img.height/610);
      const x=img.left-rect.left+(img.width-720*unit)/2+(730-420)*unit;
      const y=img.top-rect.top+(img.height-610*unit)/2+(606-138)*unit;
      return {x,y,right:Math.max(x+34,rect.width-25),lane:rect.height-12,unit};
    };
    const draw=(p,g)=>{
      group.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+') rotate('+p.angle.toFixed(2)+') scale('+(p.scale*p.face).toFixed(4)+' '+(p.scale*(p.stretch||1)).toFixed(4)+') translate(-730 -606)');
      group.setAttribute('opacity',String(p.alpha));
      path.setAttribute('d',bend(FISH,p.bend));
      const length=28*p.alpha;
      const x=p.x-p.face*14, y=p.y+3;
      wakePath.setAttribute('d','M '+x+' '+y+' q '+(-p.face*length*.45)+' 4 '+(-p.face*length)+' 0');
      wakePath.setAttribute('opacity',String(.27*p.alpha*(p.moving?1:0)));
      const bubbleAlpha=(p.bubble||0)*p.alpha;
      bubbleGroup.setAttribute('opacity',String(bubbleAlpha));
      if(bubbleAlpha>0){
        bubbleNodes.forEach((node,i)=>{
          const age=((elapsed/1700+i*.31)%1+1)%1;
          node.setAttribute('cx',String(p.x+p.face*(10+age*7)+Math.sin(age*6+i)*2));
          node.setAttribute('cy',String(p.y-3-age*13));
          node.setAttribute('r',String((1.2+i*.45)*(0.65+age*.6)));
          node.setAttribute('opacity',String(Math.sin(age*Math.PI)*.65));
        });
      }
      setAway(p.alpha>.12);
      last=p;
    };
    const tick=now=>{
      frame=0;if(disposed)return;
      if(reduced.matches||document.hidden){dock();return;}
      const g=geometry();if(!g){dock();return;}
      const dt=lastTime?Math.min(50,now-lastTime):0;lastTime=now;
      const active=playingRef.current;
      if(!active&&!last){dock();return;}
      if(!active||returning){
        if(!returning)returning={from:{...last},time:0};
        returning.time+=dt;
        const f=returning.from, duration=Math.max(1300,Math.abs(f.x-g.x)*8.5);
        const t=clamp(returning.time/duration,0,1),s=swimEase(t),turn=ease(clamp(returning.time/700,0,1)),settle=ease(clamp((t-.86)/.14,0,1));
        draw({x:mix(f.x,g.x,s),y:mix(f.y,g.y,settle)+Math.sin(t*Math.PI)*2,scale:mix(f.scale,g.unit,settle),face:mix(mix(f.face,-1,turn),1,settle),angle:mix(f.angle,0,turn)+Math.sin(t*Math.PI*4)*3,bubble:0,alpha:f.alpha*(1-settle),bend:Math.sin(now/240)*17*(1-t),moving:true},g);
        if(t>=1){dock();if(playingRef.current)frame=requestAnimationFrame(tick);return;}
      }else{
        elapsed=(elapsed+dt)%JOURNEY_MS;
        const t=elapsed;
        const left=g.x+Math.min(30,(g.right-g.x)*.2), mid=mix(left,g.right,.47);
        const cruiseScale=clamp(g.unit*1.25,.046,.083);
        const wag=Math.sin(t/240)*24, bob=Math.sin(t/680)*1.7;
        if(t<2300){
          setAway(false);group.setAttribute('opacity','0');wakePath.setAttribute('opacity','0');bubbleGroup.setAttribute('opacity','0');last=null;
        }else{
          const p={x:left,y:g.lane+bob,scale:cruiseScale,face:1,angle:Math.cos(t/680)*3,alpha:1,bend:wag,moving:true,bubble:0};
          if(t<3600){
            // A gentle peek, then a spring into the water.
            const u=ease((t-2300)/1300);
            p.x=mix(g.x,left,u);p.y=mix(g.y,g.lane,u)-Math.sin(u*Math.PI)*6;
            p.scale=mix(g.unit,cruiseScale,u);p.alpha=ease(clamp(u*3,0,1));p.angle=-10*Math.sin(u*Math.PI);p.stretch=1+.10*Math.sin(u*Math.PI);
          }else if(t<8300){
            const u=swimEase((t-3600)/4700);p.x=mix(left,mid,u);
            p.y=g.lane+bob*Math.sin(u*Math.PI);p.angle=Math.cos(u*Math.PI*2)*3*Math.sin(u*Math.PI);
          }else if(t<10100){
            // Hover, nod and blow a few tiny bubbles.
            const u=(t-8300)/1800, envelope=Math.sin(u*Math.PI);
            p.x=mid+Math.sin(u*Math.PI*2)*3;p.y=g.lane-5*envelope;p.angle=-13*Math.sin(u*Math.PI*2)*envelope;p.bend=wag*1.55;p.bubble=envelope;p.moving=false;
          }else if(t<15400){
            const u=swimEase((t-10100)/5300);p.x=mix(mid,g.right,u);p.y=g.lane+bob*Math.sin(u*Math.PI);p.angle=Math.cos(u*Math.PI*2)*3*Math.sin(u*Math.PI);
          }else if(t<17400){
            // A leisurely U-turn with a little tail wiggle.
            const u=ease((t-15400)/2000);p.x=g.right-6*Math.sin(u*Math.PI);p.y=g.lane-7*Math.sin(u*Math.PI);p.face=Math.cos(u*Math.PI);p.angle=-14*Math.sin(u*Math.PI);p.stretch=1+.12*Math.sin(u*Math.PI);p.bubble=Math.sin(u*Math.PI)*.75;p.moving=false;
          }else if(t<22700){
            const u=swimEase((t-17400)/5300);p.x=mix(g.right,mid,u);p.y=g.lane+bob*Math.sin(u*Math.PI);p.face=-1;p.angle=-Math.cos(u*Math.PI*2)*3*Math.sin(u*Math.PI);
          }else if(t<24300){
            // A friendly double nod before heading home.
            const u=(t-22700)/1600,e=Math.sin(u*Math.PI);p.x=mid-Math.sin(u*Math.PI*2)*3;p.y=g.lane-4*e;p.face=-1;p.angle=9*Math.sin(u*Math.PI*4)*e;p.bend=wag*1.3;p.bubble=e;p.moving=false;
          }else if(t<28600){
            const u=swimEase((t-24300)/4300);p.x=mix(mid,left,u);p.y=g.lane+bob*Math.sin(u*Math.PI);p.face=-1;p.angle=-Math.cos(u*Math.PI*2)*3*Math.sin(u*Math.PI);
          }else if(t<29900){
            const u=ease((t-28600)/1300);p.x=mix(left,g.x,u);p.y=mix(g.lane,g.y,u)-Math.sin(u*Math.PI)*4;p.scale=mix(cruiseScale,g.unit,u);p.face=-Math.cos(u*Math.PI);p.angle=8*Math.sin(u*Math.PI);p.alpha=1-ease(clamp((u-.68)/.32,0,1));p.bend=wag*(1-u);
          }else{p.x=g.x;p.y=g.y;p.scale=g.unit;p.alpha=0;p.moving=false;}
          draw(p,g);
        }
      }
      frame=requestAnimationFrame(tick);
    };
    const start=()=>{if(!frame&&!disposed&&(playingRef.current||last)&&!reduced.matches&&!document.hidden){lastTime=0;frame=requestAnimationFrame(tick);}};
    const onVisibility=()=>{if(document.hidden||reduced.matches){cancelAnimationFrame(frame);frame=0;dock();}else start();};
    wake.current=start;
    reduced.addEventListener?.('change',onVisibility);document.addEventListener('visibilitychange',onVisibility);
    start();
    return()=>{disposed=true;cancelAnimationFrame(frame);dock();wake.current=null;reduced.removeEventListener?.('change',onVisibility);document.removeEventListener('visibilitychange',onVisibility);};
  },[navRef]);
  useEffect(()=>{playingRef.current=playing;wake.current?.();},[playing]);
  return <svg ref={overlay} className="av-navigation-musical-koi" aria-hidden="true" focusable="false" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden',borderRadius:'inherit',zIndex:-1,display:'block'}}>
    <path ref={trail} fill="none" stroke="#0c96b8" strokeWidth="1" strokeLinecap="round" opacity="0"/>
    <g ref={bubbles} opacity="0" fill="none" stroke="#4f9eae" strokeWidth=".8"><circle/><circle/><circle/></g>
    <g ref={swimmer} opacity="0"><path ref={shape} d={FISH} fill="#022F60" fillRule="evenodd"/></g>
  </svg>;
}
