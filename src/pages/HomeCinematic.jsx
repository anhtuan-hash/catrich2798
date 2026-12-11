import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useImperialHomepage } from './useImperialHomepage.js';
import './ImperialHomepageV4.css';
import ImperialGradeFan from '../components/ImperialGradeFan.jsx';
import { ArrowRight, CalendarDays, Compass, Search, X, BarChart3, Settings2 } from 'lucide-react';
import { motionContour } from '../components/NavigationMusicalKoi.jsx';
import { Volume2, VolumeX } from 'lucide-react';
import { APP_VERSION } from '../config/version.js';
import { useHueAmbient } from '../features/hue-motion/useHueAmbient.js';
import { useGlobalDriveMusic } from '../components/GlobalDriveMusic.jsx';

const GRADES=[10,11,12];
// Living World V2: own paint clock, independent of legacy CSS animation rules.
const PETALS=Array.from({length:13},(_,i)=>({
  x:.66+(i* .173)% .32,y:.025+(i*.071)% .20,
  duration:10+(i*3.17)%10,offset:(i*.618)%1,size:5+(i*2.7)%6
}));
const SHINES=Array.from({length:15},(_,i)=>({x:.04+(i*.193)% .92,y:.70+(i*.073)% .25,phase:i*.71,width:.035+(i*.019)% .075}));
const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
const lerp=(a,b,t)=>a+(b-a)*t;
const smooth=t=>{t=cap(t,0,1);return t*t*(3-2*t);};
const localClock=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',minute:'2-digit',hourCycle:'h23'});
function sceneConditions(){
  const [hour,minute]=localClock.format(new Date()).split(':').map(Number),h=hour+minute/60;
  const hub=document.querySelector('.av-dynamic-hub[data-weather-code]');
  const at=Number(hub?.dataset.weatherAt), code=Number(hub?.dataset.weatherCode);
  return {hour:h,code:at&&Date.now()-at<7200000&&Number.isFinite(code)?code:null,
    night:Math.max(smooth((h-18)/1.3)*(h>=18?1:0),h<6?1-smooth((h-4.8)/1.2):0),
    dawn:Math.max(0,1-Math.abs(h-6.2)/1.7), dusk:Math.max(0,1-Math.abs(h-17.4)/1.9)};
}
function motionAllowed(){return document.documentElement.dataset.avMusicPlaying==='true'&&!window.matchMedia('(prefers-reduced-motion: reduce)').matches&&document.documentElement.dataset.motionEnabled!=='false';}
const FLOCK=Array.from({length:5},(_,i)=>({x:i*.024,y:Math.sin(i*1.6)*.023,phase:i*.8}));

function LivingScene({paused}){
  const canvas=useRef(null),riverFish=useRef(null),clockRef=useRef(0),nextTrip=useRef(12);
  useEffect(()=>{
    const el=canvas.current,stage=el?.parentElement,ctx=el?.getContext('2d');
    const guest=riverFish.current,guestPath=guest?.querySelector('path');
    if(!el||!stage||!ctx||!guest||!guestPath)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,last=0,elapsed=clockRef.current,w=0,h=0,scale=1,hover=null,hoverAlpha=0,hoverBox=null;
    let condition=sceneConditions(),nextCondition=0,trip=null,guestReturn=null,guestPosition=null;
    let px=0,py=0,dx=0,dy=0;
    const move=e=>{if(e.pointerType==='touch')return;const r=stage.getBoundingClientRect();px=cap((e.clientX-r.left)/Math.max(1,r.width)*2-1,-1,1);py=cap((e.clientY-r.top)/Math.max(1,r.height)*2-1,-1,1);};
    const reset=()=>{px=0;py=0;};
    const boat=document.createElement('canvas'),boatCtx=boat.getContext('2d');
    const maskCanvas=document.createElement('canvas'),maskCtx=maskCanvas.getContext('2d');
    let boatKey='';
    const release=()=>{if(trip?.node)trip.node.removeAttribute('data-av-river-guest');guest.setAttribute('opacity','0');trip=null;guestReturn=null;guestPosition=null;};
    let disposed=false;
    const clear=()=>ctx.clearRect(0,0,w,h);
    const canPaint=()=>!paused&&!document.hidden&&!reduced.matches&&document.documentElement.dataset.motionEnabled!=='false'&&Boolean(stage.querySelector('.av-cinematic-master-hero'));
    const enabled=()=>canPaint()&&document.documentElement.dataset.avMusicPlaying==='true';
    const resetDepth=()=>{dx=dy=px=py=0;stage.style.removeProperty('--av-depth-x');stage.style.removeProperty('--av-depth-y');};
    const returnGuest=now=>{
      if(!canPaint()||!trip?.node?.isConnected||!guestPosition){release();return false;}
      guestReturn??={at:now,...guestPosition};const q=cap((now-guestReturn.at)/2700,0,1),s=smooth(q),r=trip.node.getBoundingClientRect();
      const x=lerp(guestReturn.x,r.left+r.width/2,s),y=lerp(guestReturn.y,r.top+r.height/2,s);
      const face=r.left+r.width/2<guestReturn.x?-1:1;
      guest.setAttribute('transform','translate('+x+' '+y+') rotate('+(-face*45*Math.sin(q*Math.PI))+') scale('+(trip.size*face)+' '+trip.size+') translate(-730 -606)');
      guestPath.setAttribute('d',motionContour(Math.sin(now/100)*17,0));
      if(q>=1){release();return false;}return true;
    };
    const resize=()=>{
      const r=stage.getBoundingClientRect();w=r.width;h=r.height;
      scale=Math.min(window.devicePixelRatio||1,1.5);
      el.width=Math.max(1,Math.round(w*scale));el.height=Math.max(1,Math.round(h*scale));
      ctx.setTransform(scale,0,0,scale,0,0);
    };
    const getGate=node=>node?.closest?.('.av-grade-portal');
    const onOver=e=>{const gate=getGate(e.target);if(gate&&stage.contains(gate))hover=gate;};
    const onOut=e=>{const gate=getGate(e.target);if(gate&&getGate(e.relatedTarget)!==gate&&hover===gate)hover=null;};
    const draw=now=>{
      frame=0;if(disposed)return;
      if(!enabled()){clear();resetDepth();last=0;if(returnGuest(now))frame=requestAnimationFrame(draw);return;}
      if(guestReturn){if(returnGuest(now)){frame=requestAnimationFrame(draw);return;}}
      if(last&&now-last<32){frame=requestAnimationFrame(draw);return;}
      const dt=last?Math.min(.08,(now-last)/1000):0;last=now;elapsed+=dt;clockRef.current=elapsed;clear();
      const follow=1-Math.exp(-dt*5);dx=lerp(dx,px,follow);dy=lerp(dy,py,follow);
      stage.style.setProperty('--av-depth-x',(dx*8).toFixed(2)+'px');stage.style.setProperty('--av-depth-y',(dy*4).toFixed(2)+'px');
      // Follow the actual art plane, including very wide windows.
      const art=stage.querySelector('.av-master-scene-image');
      const sr=stage.getBoundingClientRect(),ar=art?.getBoundingClientRect();
      const aw=ar?.width||w,ah=ar?.height||h,ax=ar?ar.left-sr.left:0,ay=ar?ar.top-sr.top:0;
      if(elapsed>=nextCondition){condition=sceneConditions();nextCondition=elapsed+2;}
      const {night,dawn,dusk,code}=condition;
      // Feather the entire elliptical light field, never clip a nonzero
      // gradient at a rectangular boundary (the old 39% seam).
      ctx.save();ctx.translate(ax+aw*.75,ay+ah*.055);ctx.scale(Math.max(1,aw*.46),Math.max(1,ah*.66));
      const sky=ctx.createRadialGradient(0,0,0,0,0,1);
      const tone=night>.05?'35,57,109':'255,157,79';
      const strength=night>.05?.26*night:.16*Math.max(dawn,dusk);
      sky.addColorStop(0,'rgba('+tone+','+strength+')');
      sky.addColorStop(.55,'rgba('+tone+','+(strength*.55)+')');
      sky.addColorStop(1,'rgba('+tone+',0)');
      ctx.fillStyle=sky;ctx.fillRect(-1,-1,2,2);ctx.restore();
      if(night>.02){
        ctx.save();ctx.globalAlpha=night*.88;ctx.fillStyle='#fff1c7';
        // Keep the painted sun in the original panorama; no added moon disk.
        for(let i=0;i<16;i++){ctx.globalAlpha=night*(.25+.5*(.5+.5*Math.sin(elapsed*.6+i)));ctx.beginPath();ctx.arc(ax+aw*(.43+(i*.137)% .53),ay+ah*(.025+(i*.053)% .16),.8+i%3*.38,0,Math.PI*2);ctx.fill();}
        ctx.restore();
      }
      // Rock the original painted boat and its reflection as a feathered local
      // image region. The underlying panorama is never replaced or downloaded again.
      if(boatCtx&&art?.complete&&art.naturalWidth&&aw>800){
        const bx=ax+aw*.138,by=ay+ah*.767,bw=aw*.238,bh=ah*.255;
        const pw=Math.max(1,Math.ceil(bw)),ph=Math.max(1,Math.ceil(bh)),key=pw+'x'+ph;
        if(boatKey!==key){
          boat.width=pw;boat.height=ph;maskCanvas.width=pw;maskCanvas.height=ph;boatKey=key;
          if(maskCtx){maskCtx.setTransform(1,0,0,1,0,0);maskCtx.translate(pw/2,ph/2);maskCtx.scale(pw/2,ph/2);const mask=maskCtx.createRadialGradient(0,0,0,0,0,1);mask.addColorStop(0,'#fff');mask.addColorStop(.79,'#fff');mask.addColorStop(1,'#ffffff00');maskCtx.fillStyle=mask;maskCtx.fillRect(-1,-1,2,2);}
        }
        const sx=(bx-bw/2-ax)/aw*art.naturalWidth,sy=(by-bh/2-ay)/ah*art.naturalHeight;
        const sw=bw/aw*art.naturalWidth,sh=bh/ah*art.naturalHeight;
        boatCtx.setTransform(1,0,0,1,0,0);boatCtx.clearRect(0,0,pw,ph);
        boatCtx.save();boatCtx.translate(pw/2,ph/2);boatCtx.rotate(Math.sin(elapsed*.54)*.018);boatCtx.translate(Math.sin(elapsed*.42)*5,Math.sin(elapsed*.68)*2.5);
        // Overscan at the same scale, not a zoomed duplicate of the boat.
        const mx=12*sw/pw,my=9*sh/ph;
        boatCtx.drawImage(art,sx-mx,sy-my,sw+2*mx,sh+2*my,-pw/2-12,-ph/2-9,pw+24,ph+18);boatCtx.restore();
        if(maskCtx){boatCtx.globalCompositeOperation='destination-in';boatCtx.drawImage(maskCanvas,0,0);boatCtx.globalCompositeOperation='source-over';}
        ctx.drawImage(boat,bx-bw/2,by-bh/2,bw,bh);
      }
      // A flock crosses the mountain horizon only occasionally, with individual wing beats.
      const birdTime=(elapsed+7)%43;
      if(birdTime<15){
        const t=birdTime/15,alpha=Math.sin(t*Math.PI)*.72;
        ctx.save();ctx.strokeStyle=night>.5?'#c1c8d5':'#304c58';ctx.lineWidth=1.5;ctx.lineCap='round';ctx.globalAlpha=alpha;
        FLOCK.forEach((b,i)=>{const x=ax+aw*(.39+t*.53+b.x)+dx*2,y=ay+ah*(.13+b.y+Math.sin(t*3+i)*.009)+dy*2,wing=(5+i%3*1.4)*cap(aw/1250,.7,1.2),flap=Math.sin(elapsed*4+b.phase)*wing*.65;ctx.beginPath();ctx.moveTo(x-wing,y-flap);ctx.quadraticCurveTo(x-wing*.4,y-3,x,y);ctx.quadraticCurveTo(x+wing*.4,y-3,x+wing,y-flap);ctx.stroke();});
        ctx.restore();
      }
      // Reuse the selected city's current weather. Unknown/stale data stays neutral.
      if(code!==null){
        if(code>=51&&code<=99){
          ctx.save();ctx.strokeStyle='#e1eef4';ctx.lineWidth=1;ctx.globalAlpha=.28;
          for(let i=0;i<42;i++){const x=ax+aw*(.40+(i*.137)% .60),y=ay+ah*((elapsed*(.17+i%4*.04)+i*.083)%1);ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x-5,y+14+i%4*3);ctx.stroke();}ctx.restore();
        }else if(code>=1&&code<=48){
          for(let i=0;i<3;i++){const x=ax+aw*(.49+((elapsed*.009+i*.19)% .51)),y=ay+ah*(.055+i*.037);ctx.save();ctx.translate(x,y);ctx.scale(aw*.105,ah*.035);const mist=ctx.createRadialGradient(0,0,0,0,0,1);mist.addColorStop(0,'#fffdf23d');mist.addColorStop(1,'#fffdf200');ctx.fillStyle=mist;ctx.fillRect(-1,-1,2,2);ctx.restore();}
        }else if(code===0&&night<.2){const sun=ctx.createRadialGradient(ax+aw*.59,ay+ah*.21,0,ax+aw*.59,ay+ah*.21,ah*.27);sun.addColorStop(0,'rgba(255,231,156,'+(.09+.035*Math.sin(elapsed*.5))+')');sun.addColorStop(1,'#fff1ba00');ctx.fillStyle=sun;ctx.fillRect(ax,ay,aw,ah);}
      }
      // Distinct falling red blossom petals: curved vector silhouette, no image fetch.
      for(const [i,p] of PETALS.entries()){
        const t=(elapsed/p.duration+p.offset)%1;
        const fade=Math.min(1,t*12,(1-t)*9);
        const x=ax+aw*(p.x-.16*t+.018*Math.sin(t*9+i))+dx*(14+i%3*4);
        const y=ay+ah*(p.y+t*.58)+dy*10;
        const size=p.size*cap(aw/1100,.7,1.25),turn=t*7+i*1.17;
        ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.scale(.68+.32*Math.abs(Math.cos(turn)),1);
        ctx.globalAlpha=.80*fade;
        ctx.fillStyle=i%3===0?'#e65e4b':i%3===1?'#bd292b':'#da3b36';
        ctx.beginPath();ctx.moveTo(-size*.8,0);ctx.bezierCurveTo(-size*.35,-size*.8,size*.45,-size*.75,size*.8,-size*.2);ctx.bezierCurveTo(size*.48,size*.55,-size*.28,size*.72,-size*.8,0);ctx.fill();
        ctx.restore();
      }
      // Water reflection bands slide and breathe, confined to the river.
      for(const [i,p] of SHINES.entries()){
        const a=.18+.23*(.5+.5*Math.sin(elapsed*.85+p.phase));
        const x=ax+aw*(p.x+.014*Math.sin(elapsed*.4+p.phase))+dx*5;
        const y=ay+ah*(p.y+.004*Math.sin(elapsed*.63+p.phase));
        const half=aw*p.width*(.76+.24*Math.sin(elapsed*.63+p.phase));
        const gradient=ctx.createLinearGradient(x-half,y,x+half,y);
        gradient.addColorStop(0,'#fff3cb00');gradient.addColorStop(.5,i%3===0?'#fff3cf':'#fffdf1');gradient.addColorStop(1,'#fff3cb00');
        ctx.save();ctx.globalAlpha=a;ctx.strokeStyle=gradient;ctx.lineWidth=1.2+(i%3)*.45;ctx.beginPath();ctx.moveTo(x-half,y);ctx.quadraticCurveTo(x,y+1.9*Math.sin(elapsed+i),x+half,y);ctx.stroke();ctx.restore();
      }
      // Borrow an actual member of the navigation school; its itinerary keeps
      // running underneath, so the same fish returns to its current position.
      if(!trip&&elapsed>=nextTrip.current){
        const candidates=[...document.querySelectorAll('.av-navigation-musical-koi [data-koi]')].filter(n=>{
          const r=n.getBoundingClientRect();return !n.hasAttribute('data-av-river-guest')&&!n.hasAttribute('data-av-footer-tour')&&Number(n.getAttribute('opacity'))>.9&&r.width>10&&r.left>sr.left+w*.36&&r.right<sr.right-w*.09;
        });
        const node=candidates[Math.floor(Math.random()*candidates.length)];
        if(node){const r=node.getBoundingClientRect();trip={node,start:elapsed,x:r.left+r.width/2-sr.left,y:r.top+r.height/2-sr.top,size:cap(r.width/413,.034,.10),color:node.querySelector('[data-motion-body]')?.getAttribute('fill')||'#022f60'};node.setAttribute('data-av-river-guest','true');guestPath.setAttribute('fill',trip.color);}
        nextTrip.current=elapsed+(node?35+Math.random()*16:3);
      }
      if(trip){
        const t=elapsed-trip.start,r=trip.node.getBoundingClientRect(),live=trip.node.isConnected&&Number(trip.node.getAttribute('opacity'))>.12;
        if(!live||t>=19){release();}else{
          const tx=ax+aw*.77,ty=ay+ah*.87;let x,y,angle,face=1;
          if(t<5){const q=smooth(t/5);x=lerp(trip.x,tx,q)+Math.sin(q*Math.PI)*aw*.075;y=lerp(trip.y,ty,q);angle=65*Math.sin(Math.PI*q);}
          else if(t<14){const q=(t-5)/9; x=tx+Math.sin(q*Math.PI*2)*aw*.13;y=ty+Math.sin(q*Math.PI*4)*ah*.023;const heading=Math.cos(q*Math.PI*2);face=cap(heading*4,-1,1);angle=Math.sin(q*Math.PI*4)*8;}
          else{const q=smooth((t-14)/5);x=lerp(tx,r.left+r.width/2-sr.left,q);y=lerp(ty,r.top+r.height/2-sr.top,q);angle=-65*Math.sin(q*Math.PI);}
          if(t>=5&&t<14){ctx.save();ctx.strokeStyle='#fff7d5';ctx.globalAlpha=.42;ctx.lineWidth=1.2;ctx.beginPath();ctx.ellipse(x,y+4,15+Math.sin(elapsed*1.7)*4,4,0,0,Math.PI*2);ctx.stroke();ctx.restore();}
          // Fixed viewport SVG spans the header and hero without the hero's overflow clipping.
          guest.setAttribute('transform','translate('+(x+sr.left).toFixed(2)+' '+(y+sr.top).toFixed(2)+') rotate('+angle.toFixed(2)+') scale('+(trip.size*face).toFixed(4)+' '+trip.size.toFixed(4)+') translate(-730 -606)');
          guestPath.setAttribute('d',motionContour(Math.sin(elapsed*5)*17,Math.sin(elapsed*2.8),0,0));guest.setAttribute('opacity','1');guestPosition={x:x+sr.left,y:y+sr.top};
        }
      }
      if(hover?.isConnected){const r=hover.getBoundingClientRect();hoverBox={x:r.left-sr.left+r.width/2,y:r.bottom-sr.top-1,width:r.width};}
      hoverAlpha=cap(hoverAlpha+(hover?1:-1)*dt*3,0,1);
      if(hoverBox&&hoverAlpha>0){
        for(let i=0;i<3;i++){
          const t=(elapsed*.64+i/3)%1;
          ctx.save();ctx.globalAlpha=hoverAlpha*Math.sin(t*Math.PI)*.85;ctx.strokeStyle='#fff3c6';ctx.lineWidth=2;
          ctx.beginPath();ctx.ellipse(hoverBox.x,hoverBox.y+6,hoverBox.width*(.24+.46*t),5+13*t,0,0,Math.PI*2);ctx.stroke();ctx.restore();
        }
      }
      frame=requestAnimationFrame(draw);
    };
    const sync=()=>{if(enabled()&&!frame){last=0;frame=requestAnimationFrame(draw);}else if(!enabled()){cancelAnimationFrame(frame);frame=0;last=0;clear();resetDepth();if(canPaint()&&trip&&guestPosition)frame=requestAnimationFrame(draw);else release();}};
    const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
    ro?.observe(stage);resize();
    stage.addEventListener('pointerover',onOver);stage.addEventListener('pointerout',onOut);
    stage.addEventListener('pointermove',move,{passive:true});stage.addEventListener('pointerleave',reset);
    stage.addEventListener('focusin',onOver);stage.addEventListener('focusout',onOut);
    document.addEventListener('visibilitychange',sync);reduced.addEventListener?.('change',sync);
    const motionObserver=new MutationObserver(sync);motionObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-enabled','data-av-music-playing']});
    sync();
    return()=>{disposed=true;release();cancelAnimationFrame(frame);ro?.disconnect();motionObserver.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener?.('change',sync);stage.removeEventListener('pointerover',onOver);stage.removeEventListener('pointerout',onOut);stage.removeEventListener('focusin',onOver);stage.removeEventListener('focusout',onOut);stage.removeEventListener('pointermove',move);stage.removeEventListener('pointerleave',reset);stage.style.removeProperty('--av-depth-x');stage.style.removeProperty('--av-depth-y');clear();};
  },[paused]);
  return <><canvas ref={canvas} className="av-living-canvas" aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',zIndex:4,pointerEvents:'none',display:'block'}}/>{createPortal(<svg aria-hidden="true" focusable="false" className="av-river-guest-layer" style={{position:'fixed',inset:0,width:'100%',height:'100%',zIndex:1000,pointerEvents:'none',overflow:'hidden'}}><g ref={riverFish} opacity="0"><path fillRule="evenodd" d={motionContour(0,0)}/></g></svg>,document.body)}</>;
}
function lockPortalNumber(node) {
  if (!node) return;
  node.style.setProperty('font-family', '"Times New Roman", Georgia, serif', 'important');
  node.style.setProperty('font-weight', '600', 'important');
  node.style.setProperty('font-style', 'normal', 'important');
}

export default function HomeCinematic({ hero, language, practicesByGrade, practiceLoading, practiceError, onRetry, onOpenPractice, isOpen, canManagePractice, onManage, onStatistics, explorer, slideshow }) {
  const vi=language!=='en';
  const [panel,setPanel]=useState(null);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState('alpha');
  const [pageVisible,setPageVisible]=useState(()=>!document.hidden);
  const [idle,setIdle]=useState(false);
  const ambient=useHueAmbient();
  const music=useGlobalDriveMusic(),musicPlaying=Boolean(music?.playing);
  const stopAmbient=ambient.stop;
  useEffect(()=>{if(!musicPlaying){setIdle(false);stopAmbient();}},[musicPlaying,stopAmbient]);
  useEffect(()=>{const sync=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync);},[]);
  const stage=useRef(null), dialog=useRef(null), previousFocus=useRef(null),journey=useRef(null),closing=useRef(false);
  useImperialHomepage(stage);
  useEffect(()=>{
    let timer=0;
    const wake=()=>{
      clearTimeout(timer);setIdle(false);
      if(panel!==null||document.hidden||!motionAllowed())return;
      timer=window.setTimeout(()=>{
        const shell=stage.current?.closest('.app-shell');
        if(!shell||!stage.current?.querySelector('.av-cinematic-master-hero')||!motionAllowed()||document.hidden||document.querySelector('dialog[open], [role="dialog"][aria-modal="true"], .av-dynamic-hub[data-expanded="true"]')||document.activeElement?.matches('input,textarea,select,[contenteditable="true"]'))return;
        setIdle(true);
      },60000);
    };
    const events=['pointermove','pointerdown','keydown','focusin','wheel','touchstart','visibilitychange'];
    events.forEach(e=>document.addEventListener(e,wake,{passive:true}));wake();
    return()=>{clearTimeout(timer);events.forEach(e=>document.removeEventListener(e,wake));};
  },[panel,musicPlaying]);
  useEffect(()=>{
    const node=stage.current;if(!node)return;
    const seal=e=>{const button=e.target.closest?.('.av-master-seal');if(!button||!node.contains(button))return;previousFocus.current=button;setPanel('about');};
    node.addEventListener('click',seal);return()=>node.removeEventListener('click',seal);
  },[]);
  const finishClose=(restore=true)=>{journey.current?.cancel();journey.current=null;closing.current=false;dialog.current?.close();setPanel(null);if(restore)requestAnimationFrame(()=>previousFocus.current?.isConnected&&previousFocus.current.focus({preventScroll:true}));};
  const portalFrames=()=>{
    const d=dialog.current,g=previousFocus.current;if(!d||!g?.matches('.av-grade-portal'))return null;
    const a=g.getBoundingClientRect(),b=d.getBoundingClientRect();if(!b.width||!b.height)return null;
    const dx=a.left+a.width/2-b.left-b.width/2,dy=a.top+a.height/2-b.top-b.height/2;
    return [{transform:'translate('+dx+'px,'+dy+'px) scale('+cap(a.width/b.width,.1,1)+','+cap(a.height/b.height,.1,1)+')',opacity:.35,borderRadius:'42% 42% 12px 12px',clipPath:'inset(0 38% 0 38% round 22px)'},{transform:'none',opacity:1,borderRadius:'20px',clipPath:'inset(0 0 0 0 round 20px)'}];
  };
  const close=(instant=false)=>{
    if(instant){finishClose(false);return;}
    if(closing.current)return;
    if(!motionAllowed()||!dialog.current?.animate){finishClose();return;}
    closing.current=true;journey.current?.cancel();const frames=portalFrames();if(!frames){finishClose();return;}
    const anim=dialog.current.animate([...frames].reverse(),{duration:420,easing:'cubic-bezier(.45,0,.3,1)',fill:'both'});
    journey.current=anim;anim.onfinish=()=>finishClose();
  };
  const show=(value,event)=>{journey.current?.cancel();closing.current=false;previousFocus.current=event.currentTarget;setQuery('');setPanel(value);};
  useEffect(()=>{
    const d=dialog.current;if(panel===null||!d||d.open)return;
    d.showModal();const frames=portalFrames();
    if(frames&&motionAllowed()&&d.animate){const anim=d.animate(frames,{duration:560,easing:'cubic-bezier(.2,.75,.25,1)',fill:'both'});journey.current=anim;anim.onfinish=()=>{anim.cancel();if(journey.current===anim)journey.current=null;};}
  },[panel]);
  useEffect(()=>()=>journey.current?.cancel(),[]);
  useEffect(()=>{if(!musicPlaying&&journey.current){if(closing.current)finishClose();else{journey.current.cancel();journey.current=null;}}},[musicPlaying]);
  useEffect(()=>{
    if(!motionAllowed())return;
    let timer=0,animations=[];
    const start=()=>{
      const lines=[...stage.current?.querySelectorAll('.av-master-scene-content h1 > span')||[]];if(!lines.length)return false;
      try{if(sessionStorage.getItem('av-living-ink-v3'))return true;sessionStorage.setItem('av-living-ink-v3','1');}catch{}
      animations=lines.map((line,i)=>line.animate?.([{clipPath:'inset(0 100% 0 0)'},{clipPath:'inset(0 0% 0 0)'}],{duration:720,delay:i*210,easing:'cubic-bezier(.3,.55,.25,1)',fill:'backwards'})).filter(Boolean);
      return true;
    };
    if(!start())timer=window.setTimeout(start,350);
    return()=>{clearTimeout(timer);animations.forEach(a=>a.cancel());};
  },[musicPlaying]);
  useLayoutEffect(()=>{
    const node=stage.current;
    if(!node)return;
    const footer=node.closest('.app-shell')?.querySelector('[data-app-shell-footer]');
    let frame=0;
    // One coordinate plane for the 2:1 master image, gates and waterline.
    // Constrain the panorama to a modest aspect-ratio range; never crop its river.
    const measure=()=>{
      frame=0;
      const rect=node.getBoundingClientRect();
      const footerHeight=footer?.getBoundingClientRect().height||0;
      const available=Math.max(300,Math.floor((window.visualViewport?.height||window.innerHeight)-rect.top-footerHeight-4));
      const width=Math.max(1,rect.width);
      const sceneHeight=width<=800?Math.max(600,rect.height):available;
      const artWidth=Math.min(width,sceneHeight*2.2);
      const artHeight=Math.min(sceneHeight,artWidth/1.8);
      node.style.setProperty('--av-scene-height',available+'px');
      node.style.setProperty('--av-art-width',artWidth+'px');
      node.style.setProperty('--av-art-height',artHeight+'px');
      node.dataset.avWide=String(width>800 && width/sceneHeight>2.2);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    if(footer)observer?.observe(footer);
    observer?.observe(node);
    const chrome=node.closest('.app-shell')?.querySelector('.bes-top-chrome');if(chrome)observer?.observe(chrome);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready?.then(schedule);measure();
    return()=>{observer?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};
  },[]);
  const selected=GRADES.includes(panel)?panel:null;
  const items=selected?[...(practicesByGrade[selected]||[])].filter(i=>String(i.title||'').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='alpha'?String(a.title||'').localeCompare(String(b.title||''),vi?'vi':'en',{numeric:true}):new Date(b.opens_at||b.published_at||b.created_at||0)-new Date(a.opens_at||a.published_at||a.created_at||0)):[];
  return <div className="av-cinematic-home" data-living-paused={!pageVisible||panel!==null?'true':'false'} data-av-idle={idle&&musicPlaying?'true':'false'} ref={stage} aria-label={vi?'Trang chủ AUGUSTVERSE':'AUGUSTVERSE home'}>
    <div className="av-scene-hero">{hero}<div className="av-imperial-atmosphere" aria-hidden="true"><i className="av-imperial-paper"/><i className="av-imperial-mist"/><i className="av-imperial-motif"/></div></div>
    <LivingScene paused={!pageVisible||panel!==null}/>
    <div className="av-scene-waterlight" aria-hidden="true">
      <img src="/assets/home/cinematic-v2/05_light_platform.webp" alt="" decoding="async"/>
      <svg className="av-waterlight-ring" viewBox="0 0 1000 145" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id="av-ring-gold" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff3c4"/><stop offset=".47" stopColor="#fffdf3"/><stop offset="1" stopColor="#efb66b" stopOpacity=".6"/></linearGradient><filter id="av-ring-glow" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="#ffda91" strokeWidth="10" opacity=".75" filter="url(#av-ring-glow)"/>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="url(#av-ring-gold)" strokeWidth="1.5" opacity=".87"/>
        <path d="M15 65 C145 123 790 135 985 91" stroke="url(#av-ring-gold)" strokeWidth="1.2" opacity=".64"/>
      </svg>
    </div>
    <section className="av-scene-portals av-imperial-fans" data-guest-allow="public-weekly-practice" aria-label={vi?'Bài tập tiếng Anh theo khối':'English practice by grade'}>
      {GRADES.map(grade=><button key={grade} type="button" className={'av-grade-portal av-fan-gate grade-'+grade} onClick={e=>show(grade,e)} aria-label={(vi?'Mở bài tập Tiếng Anh ':'Open English practice grade ')+grade}>
        <ImperialGradeFan grade={grade}/>
        <strong className="av-portal-number" data-av-editorial-type="grade" ref={lockPortalNumber}>{grade}</strong>
        <span className="av-portal-arrow" aria-hidden="true"><ArrowRight size={20}/></span>
        
      </button>)}
    </section>
    <div className="av-scene-tools" data-guest-allow="public-home-navigation"><button type="button" onClick={e=>show('explore',e)}><Compass size={16}/>{vi?'Khám phá':'Explore'}</button><button type="button" className="av-ambient-toggle" aria-pressed={ambient.active} aria-label={vi?'Âm thanh môi trường':'Ambient sound'} title={vi?'Âm thanh môi trường':'Ambient sound'} onClick={e=>{if(ambient.active){ambient.stop();return;}show('sound',e);}}>{ambient.active?<Volume2 size={16}/>:<VolumeX size={16}/>}</button></div>
    {canManagePractice&&<div className="av-scene-admin"><button type="button" onClick={onStatistics}><BarChart3 size={15}/>{vi?'Thống kê TTCM':'Statistics'}</button><button type="button" onClick={onManage}><Settings2 size={15}/>{vi?'Quản lý bài tuần':'Manage lessons'}</button></div>}
    <dialog ref={dialog} className="av-scene-dialog" data-imperial-grade={selected||undefined} onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}} aria-labelledby="av-scene-dialog-title" data-guest-allow={selected?"public-weekly-practice":"public-home-navigation"}>
      {panel!==null&&<div className="av-scene-dialog-inner"><header><div><small>AUGUSTVERSE / {selected?'WEEKLY ENGLISH PRACTICE':panel==='about'?'LIVING WORLD':panel==='sound'?'AMBIENCE':'DISCOVERY'}</small><h2 id="av-scene-dialog-title">{selected?(vi?'Tiếng Anh ':'English ')+selected:panel==='about'?'AUGUSTVERSE':panel==='sound'?(vi?'Âm thanh môi trường':'Ambient sound'):(vi?'Không gian khám phá':'Discovery')}</h2></div>{selected && !practiceLoading && !practiceError && <span className="av-dialog-lesson-total">{(practicesByGrade[selected]||[]).length}{vi?' bài luyện tập':' lessons'}</span>}<button type="button" className="av-scene-close" onClick={()=>close()} aria-label={vi?'Đóng':'Close'}><X size={21}/></button></header>
      {selected?<><div className="av-practice-search"><label><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={vi?'Tìm bài tập…':'Search lessons…'}/></label><select value={sort} onChange={e=>setSort(e.target.value)} aria-label={vi?'Sắp xếp':'Sort'}><option value="alpha">ABC</option><option value="date">{vi?'Ngày công bố':'Publication date'}</option></select></div>
      <div className="av-practice-list">{practiceLoading?<p role="status">{vi?'Đang tải bài tập…':'Loading lessons…'}</p>:practiceError?<button type="button" onClick={onRetry}>{vi?'Không tải được. Thử lại':'Could not load. Retry'}</button>:items.length===0?<p>{vi?'Không tìm thấy bài tập.':'No lessons found.'}</p>:items.map(item=><button type="button" key={item.id} onClick={()=>{close(true);onOpenPractice(item);}}><span><b>{item.title}</b><small>{isOpen(item)?(vi?'Mở bài luyện tập':'Open practice'):(vi?'Xem lịch công bố':'Publication schedule')}</small></span>{isOpen(item)?<ArrowRight size={18}/>:<CalendarDays size={18}/>}</button>)}</div></>:panel==='about'?<div className="av-spatial-about"><p>{vi?'Hệ thống quản lí dạy học số, kết hợp không gian học tập, kết nối và khám phá với bản sắc Huế.':'A digital learning and teaching workspace inspired by Hue.'}</p><dl><dt>{vi?'Phiên bản ứng dụng':'Application version'}</dt><dd>{APP_VERSION}</dd><dt>Living World</dt><dd>V4 · Spatial Experience</dd><dt>{vi?'Thiết kế và phát triển':'Design & development'}</dt><dd>Nguyễn Anh Tuấn</dd></dl><p>{vi?'Living Logo → Living Hero → Spatial Experience':'Living Logo → Living Hero → Spatial Experience'}</p></div>:panel==='sound'?<div className="av-spatial-sound"><p>{vi?'Âm thanh môi trường chỉ phát khi nhạc đang bật.':'Ambient sound is available while music is playing.'}</p>{[['water','Nước chảy','Water'],['rain','Mưa','Rain'],['birds','Chim hót','Birds'],['bell','Chuông','Bell']].map(([id,label,en])=><button type="button" key={id} aria-pressed={ambient.active&&ambient.mode===id} disabled={!musicPlaying} onClick={()=>{if(musicPlaying)ambient.play(id);}}>{vi?label:en}</button>)}<button type="button" onClick={ambient.stop}>{vi?'Tắt âm thanh':'Stop sound'}</button>{ambient.error&&<p role="status">{vi?'Không thể phát âm thanh trên trình duyệt này.':'Audio unavailable in this browser.'}</p>}<label>{vi?'Âm lượng':'Volume'} <input type="range" min="0" max="100" value={ambient.volume} onChange={e=>ambient.setVolume(Number(e.target.value))}/></label></div>:<div className="av-scene-explorer">{slideshow}{explorer}</div>}</div>}
    </dialog>
  </div>;
}
