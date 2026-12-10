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
const LOGO_BODY = FISH.slice(0,FISH.lastIndexOf(' M '));
const LOGO_EYE = FISH.slice(FISH.lastIndexOf(' M '));
const PALETTE = ['#022F60','#286779','#427f89','#376780','#659b9d'];
const SCHOOL_SIZE=PALETTE.length;
const MEMBERS=Array.from({length:SCHOOL_SIZE},(_,i)=>i);
const SCALES=[1,.82,.70,.64,.58];
const TAIL_PERIOD=[430,310,365,405,340];
const TAIL_AMPLITUDE=[15,20,17,16,19];
// Shared, non-personal animation state. Absolute wall time, not render frames,
// determines the current phase. Same-origin tabs share the same random route.
const TIMELINE_KEY='av-living-koi-school-timeline-v2';
const PRESENCE_KEY='av-living-koi-presence-v1';
const MUSIC_OFF_KEY='av-drive-music-off-v1';
const PRESENCE_TTL=90000;
let memoryTimeline=null;
let memoryPresence=null;
const tabId=Math.random().toString(36).slice(2);
function readShared(key,fallback){
  try{const raw=window.localStorage.getItem(key);return raw?JSON.parse(raw):null;}catch{return fallback;}
}
function writeShared(key,value){
  try{if(value==null)window.localStorage.removeItem(key);else window.localStorage.setItem(key,JSON.stringify(value));}catch{}
}
function readTimeline(){
  const value=readShared(TIMELINE_KEY,memoryTimeline);
  if(!value||!Number.isFinite(value.start)||!Array.isArray(value.phases)||!value.phases.length||value.phases.length>80)return null;
  if(!value.phases.every(p=>p&&Number.isFinite(p.duration)&&p.duration>0&&Array.isArray(p.from)&&Array.isArray(p.to)&&p.from.length===SCHOOL_SIZE&&p.to.length===SCHOOL_SIZE&&[...p.from,...p.to].every(q=>q&&['f','offset','face','alpha','lift'].every(k=>Number.isFinite(q[k])))))return null;
  return value;
}
function saveTimeline(value){memoryTimeline=value;writeShared(TIMELINE_KEY,value);}
function offRequested(){
  try{return window.localStorage.getItem(MUSIC_OFF_KEY)==='1';}catch{return false;}
}
function remotePlaying(){
  const value=readShared(PRESENCE_KEY,memoryPresence);
  return Boolean(value&&value.owner!==tabId&&Date.now()-value.at<PRESENCE_TTL&&!offRequested());
}
function publishPresence(playing){
  const previous=readShared(PRESENCE_KEY,memoryPresence);
  if(playing&&!offRequested()){
    memoryPresence={owner:tabId,at:Date.now()};writeShared(PRESENCE_KEY,memoryPresence);
  }else if(previous?.owner===tabId){
    memoryPresence=null;writeShared(PRESENCE_KEY,null);
  }
}
function resolveTimeline(nav,g,existing){
  const now=Date.now();
  const shared=readTimeline();
  const candidate=shared||existing;
  if(candidate){
    const duration=candidate.phases.reduce((sum,p)=>sum+p.duration,0);
    const elapsed=Math.max(0,now-candidate.start);
    if(elapsed<duration)return candidate;
    // If no tab rendered the boundary, keep the clock moving and start a new
    // random itinerary at the previous cycle boundary, not at page mount.
    const next={start:now-(elapsed%duration),phases:makeJourney(nav,g)};
    const nextDuration=next.phases.reduce((sum,p)=>sum+p.duration,0);
    if(now-next.start>=nextDuration)next.start=now-((now-next.start)%nextDuration);
    saveTimeline(next);return next;
  }
  const value={start:now,phases:makeJourney(nav,g)};
  saveTimeline(value);return value;
}
// V5: restrained, logo-derived curves, an articulated tail and a tiny cut-out eye.
// Tail motion modifies the contour itself, never creates a detached stroke.
const motionContour = (wag, flex, eyelid=0, smile=0) => {
  const w=clamp(wag,-30,30), f=clamp(flex,-1,1);
  const upper=572+w*.75, lower=690+w;
  const eyeH=10.5*(1-clamp(eyelid,0,1));
  const eye=eyelid>.82
    ? ' M 859 543 Q 868 '+(smile?534:548)+' 877 543 L 877 547 Q 868 '+(smile?538:552)+' 859 547 Z'
    : ' M 868 '+(544-eyeH)+' C 881 '+(544-eyeH)+' 881 '+(544+eyeH)+' 868 '+(544+eyeH)+' C 855 '+(544+eyeH)+' 855 '+(544-eyeH)+' 868 '+(544-eyeH)+' Z';
  return 'M 616 603 C 671 551 723 510 794 498 C 851 489 901 510 936 538 C 908 581 864 609 811 621 C 743 638 677 630 616 632 C 588 651 550 '+(lower-12)+' 523 '+lower+' C 548 '+(665+w*.78)+' 566 '+(639+w*.4)+' 566 618 C 565 '+(599+w*.35)+' 550 '+(upper+9)+' 543 '+upper+' C 572 '+(upper-3-f*8)+' 600 '+(588+w*.35)+' 616 603 Z'+eye;
};
// Same cubic outline throughout, with only local deformation toward the tail.
// The original silhouette is shown during docking, then transitions by opacity.
const logoContour = (amount) => LOGO_BODY.replace(/(-?\d+(?:\.\d+)?) (-?\d+(?:\.\d+)?)/g,(_,sx,sy)=>{
  const x=Number(sx),y=Number(sy),k=clamp((710-x)/187,0,1);
  return sx+' '+(y+amount*k*k).toFixed(2);
})+LOGO_EYE;
const softBlink = (t,period) => {
  const phase=((t%period)+period)%period;
  if(phase>200)return 0;
  return Math.sin(Math.PI*phase/200);
};
const rand=(a,b)=>a+Math.random()*(b-a);
const pick=items=>items[Math.floor(Math.random()*items.length)];
const pose=(f,offset=0,face=1,alpha=1,lift=0)=>({f,offset,face,alpha,lift});
const home=()=>MEMBERS.map(()=>pose(0,0,1,0));
const routePose=(f,face=1,formation='stream')=>{
  const offsets=formation==='fan'?[43,12,-15,-39,-64]:formation==='cluster'?[48,17,-15,-43,-67]:[62,22,-13,-43,-70];
  const lifts=formation==='fan'?[0,6,1,5,0]:formation==='cluster'?[0,2,6,1,5]:[0,3,0,4,1];
  return MEMBERS.map(i=>pose(f,offsets[i]*face,face,1,lifts[i]));
};
const meetingPose=(f,face=1)=>[
  pose(f,-25,1),pose(f,25,-1,1,2),
  pose(f,-56,1,1,3),pose(f,54,-1,1,5),pose(f,78,-1,1,1)
];
const clampF=f=>clamp(f,0,1);

// Build each outing from actual, visible navigation targets. No synthetic
// clicks, focus changes, class mutations or event interception are performed.
function visibleStops(nav,g){
  const rect=nav.getBoundingClientRect();
  const nodes=nav.querySelectorAll('.brian-nav__primary [data-nav-key], .brian-nav__primary button, .brian-nav__primary a');
  const result=[];
  for(const node of nodes){
    const box=node.getBoundingClientRect();
    if(box.width<16||box.height<10||getComputedStyle(node).visibility==='hidden')continue;
    const x=box.left+box.width/2-rect.left;
    if(x<g.left+30||x>g.right-30)continue;
    const f=clampF((x-g.left)/(g.right-g.left));
    if(result.some(v=>Math.abs(v-f)<.035))continue;
    result.push(f);
  }
  return result.sort((a,b)=>a-b);
}
function makeJourney(nav,g){
  const phases=[];let previous=home();
  const add=(kind,duration,to,extra={})=>{
    phases.push({kind,duration,from:previous,to,...extra});previous=to;
  };
  const move=(to,kind='swim')=>{
    const px=Math.max(...to.map((p,i)=>Math.abs((p.f-previous[i].f)*(g.right-g.left)+p.offset-previous[i].offset)));
    add(kind,Math.max(2000,px*rand(24,32)),to);
  };
  const all=visibleStops(nav,g);
  // Randomly sample real tabs, but cover the full hub on every round trip.
  const chosen=all.filter(()=>Math.random()<.72);
  const stops=(chosen.length>=2?chosen:all).slice(0,8);
  if(!stops.length)stops.push(.22,.45,.68);
  add('dock',rand(3000,5200),home());
  add('leave',4400,routePose(0));
  let encounter=pick(stops);
  for(const f of stops){
    move(routePose(f));
    const kind=f===encounter?'greet':pick(['peek','bubbles','happy','nap','nod']);
    add(kind,rand(3200,5700),routePose(f),{target:f,lead:pick(MEMBERS)});
    if(Math.random()<.42){add('formation',2400,routePose(f,1,'fan'));add('schoolRest',rand(3200,5100),routePose(f,1,'fan'),{lead:pick(MEMBERS)});add('regroup',2400,routePose(f));}
    if(f===encounter){
      const pair=meetingPose(f);
      add('approach',2200,pair);
      add(pick(['chat','dance','kiss','schoolRest']),rand(3800,5600),pair,{target:f});
      add('regroup',2100,routePose(f));
    }
  }
  move(routePose(1));
  add('turn',4400,routePose(1,-1));
  const back=stops.filter(()=>Math.random()<.72).reverse();
  if(!back.length)back.push(stops[Math.floor(stops.length/2)]);
  const duet=pick(back);
  for(const f of back){
    move(routePose(f,-1));
    if(f===duet){
      const pair=meetingPose(f);
      add('approach',2200,pair);
      add(pick(['chat','dance','kiss','schoolRest']),rand(3800,5400),pair,{target:f});
      add('regroup',2100,routePose(f,-1));
    }else add(pick(['peek','bubbles','happy','nap','nod']),rand(2800,4500),routePose(f,-1),{target:f,lead:pick(MEMBERS)});
  }
  move(routePose(0,-1));
  add('home',4600,home());
  return phases;
}
export default function NavigationMusicalKoi({navRef}) {
  const music=useGlobalDriveMusic(), playing=Boolean(music?.playing);
  const playingRef=useRef(playing), wake=useRef(null), overlay=useRef(null);
  useEffect(()=>{
    const svg=overlay.current,nav=navRef.current;
    if(!svg||!nav)return;
    const fish=[...svg.querySelectorAll('[data-koi]')].map(group=>({group,path:group.querySelector('[data-motion-body]'),logo:group.querySelector('[data-logo-body]'),fin:group.querySelector('[data-fin]'),bubbles:[...svg.querySelectorAll('[data-bubbles="'+group.dataset.koi+'"] circle')]}));
    if(fish.length!==SCHOOL_SIZE||fish.some(f=>!f.path||!f.logo||!f.fin))return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const preload=new Image();preload.src=EMPTY_MARK;
    let frame=0,lastTime=0,clock=0,timeline=readTimeline(),last=null,returning=null,mark=null,disposed=false;
    let activeSince=0,remote=false,nextSync=0,knownOff=offRequested();
    let localWasPlaying=false;
    const syncPresence=()=>{
      knownOff=offRequested();
      const local=playingRef.current&&!knownOff;
      if(local){publishPresence(true);localWasPlaying=true;}
      else if(localWasPlaying){publishPresence(false);localWasPlaying=false;}
      remote=remotePlaying();
      if(knownOff){saveTimeline(null);timeline=null;}
      nextSync=Date.now()+2500;
    };
    const isActive=()=>!knownOff&&(playingRef.current||remote);
    const setAway=value=>{
      if(value){
        const img=nav.querySelector('.brian-nav__brand img');
        if(mark&&mark!==img&&mark.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);
        mark=img;
        if(mark?.getAttribute('src')===MARK&&preload.complete&&preload.naturalWidth)mark.setAttribute('src',EMPTY_MARK);
      }else{
        if(mark?.getAttribute('src')===EMPTY_MARK)mark.setAttribute('src',MARK);
        mark=null;
      }
    };
    const hide=()=>{fish.forEach(f=>{f.group.setAttribute('opacity','0');f.bubbles.forEach(n=>n.setAttribute('opacity','0'));});setAway(false);};
    const dock=()=>{hide();last=null;returning=null;lastTime=0;};
    const geometry=()=>{
      const rect=svg.getBoundingClientRect(),img=nav.querySelector('.brian-nav__brand img')?.getBoundingClientRect();
      if(!img||rect.width<180||rect.height<26||!img.width||!img.height)return null;
      const unit=Math.min(img.width/720,img.height/610);
      const x=img.left-rect.left+(img.width-720*unit)/2+(730-420)*unit;
      const y=img.top-rect.top+(img.height-610*unit)/2+(606-138)*unit;
      const margin=Math.min(82,rect.width*.19);
      const left=Math.min(rect.width-margin-32,x+margin),right=Math.max(left+32,rect.width-margin);
      return {x,y,left,right,lane:rect.height-12,unit,width:rect.width};
    };
    const at=(p,g,i)=>({
      x:clamp(mix(g.left,g.right,p.f)+p.offset*Math.min(1,g.width/650),15,g.width-15),
      y:g.lane-p.lift,face:p.face,alpha:p.alpha,angle:0,stretch:1,
      scale:clamp(g.unit*1.25,.046,.083)*SCALES[i]*Math.min(1,g.width/400),
      bend:Math.sin(clock/TAIL_PERIOD[i]+i*1.9)*TAIL_AMPLITUDE[i],blink:false,bubble:0,brandBlend:0,smile:0
    });
    const homeAt=(g,i)=>({x:g.x,y:g.y,face:1,alpha:0,angle:0,stretch:1,scale:g.unit*SCALES[i],bend:0,blink:false,bubble:0,brandBlend:1,smile:0});
    const interpolate=(a,b,t)=>({
      ...a,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),scale:mix(a.scale,b.scale,t),
      face:a.face===b.face?a.face:mix(a.face,b.face,ease(t)),
      alpha:mix(a.alpha,b.alpha,t),angle:mix(a.angle,b.angle,t),
      stretch:mix(a.stretch,b.stretch,t),bend:mix(a.bend,b.bend,t),blink:false,bubble:0,brandBlend:mix(a.brandBlend,b.brandBlend,t),smile:0
    });
    const render=(poses)=>{
      poses.forEach((p,i)=>{
        const f=fish[i];
        f.group.setAttribute('transform','translate('+p.x.toFixed(2)+' '+p.y.toFixed(2)+') rotate('+p.angle.toFixed(2)+') scale('+(p.scale*p.face).toFixed(4)+' '+(p.scale*p.stretch).toFixed(4)+') translate(-730 -606)');
        f.group.setAttribute('opacity',String(p.alpha));
        const eyelid=p.blink?1:softBlink(clock+800+i*1250,7900-i*410);
        const brand=clamp(p.brandBlend||0,0,1);
        if(brand>.001)f.logo.setAttribute('d',logoContour(p.bend*(1-brand)));
        f.logo.setAttribute('opacity',String(brand));
        if(brand<.999)f.path.setAttribute('d',motionContour(p.bend,Math.sin(clock/(TAIL_PERIOD[i]+30)+i),eyelid,p.smile));
        f.path.setAttribute('opacity',String(1-brand));
        // A discreet, attached pectoral fin: monochrome and local to the body.
        f.fin.setAttribute('d','M 765 599 Q 783 '+(615+p.bend*.24)+' 806 '+(615+p.bend*.18)+' Q 795 603 787 597 Z');
        f.fin.setAttribute('opacity',String((1-brand)*.40));
        f.bubbles.forEach((node,j)=>{
          const age=(clock/1800+j*.32+i*.24)%1;
          node.setAttribute('cx',String(p.x+p.face*(12+age*5)+Math.sin(age*6+j)*2));
          node.setAttribute('cy',String(p.y-3-age*12));
          node.setAttribute('r',String((1.1+j*.35)*(.65+age*.5)));
          node.setAttribute('opacity',String(p.alpha*p.bubble*Math.sin(age*Math.PI)*.65));
        });
      });
      setAway(poses.some(p=>p.alpha>.12));last=poses;
    };
    const tick=now=>{
      frame=0;if(disposed)return;
      if(document.hidden)return;
      if(reduced.matches){hide();return;}
      const g=geometry();if(!g){lastTime=0;frame=requestAnimationFrame(tick);return;}
      const dt=lastTime?Math.min(50,now-lastTime):0;lastTime=now;
      const wall=Date.now();
      if(wall>=nextSync)syncPresence();
      const active=isActive();
      if(active)activeSince=wall;
      // Avoid docking during brief buffering / source changes. Real pauses still
      // return home; cross-tab presence keeps both fish active if music continues.
      const shouldReturn=!active&&(knownOff||wall-activeSince>2500);
      if(shouldReturn&&!last){dock();return;}
      if(shouldReturn||returning){
        if(!returning)returning={from:last,time:0,duration:Math.max(1800,...last.map(p=>Math.abs(p.x-g.x)*18))};
        returning.time+=dt;clock+=dt;
        const u=clamp(returning.time/returning.duration,0,1),s=ease(u);
        render(returning.from.map((a,i)=>{
          const end=homeAt(g,i),p=interpolate(a,{...end,alpha:a.alpha},s),settle=ease(clamp((u-.86)/.14,0,1));
          p.alpha=a.alpha*(1-settle);p.face=mix(mix(a.face,-1,ease(clamp(returning.time/950,0,1))),1,settle);
          p.bend=Math.sin(clock/TAIL_PERIOD[i]+i)*13*(1-u);p.brandBlend=settle;return p;
        }));
        if(u>=1){dock();if(isActive())frame=requestAnimationFrame(tick);return;}
      }else{
        if(!timeline||wall-timeline.start>=timeline.phases.reduce((sum,p)=>sum+p.duration,0))timeline=resolveTimeline(nav,g,timeline);
        clock=Math.max(0,wall-timeline.start);
        let phaseTime=clock,index=0;
        const phases=timeline.phases;
        while(index<phases.length-1&&phaseTime>=phases[index].duration){phaseTime-=phases[index].duration;index++;}
        const phase=phases[index],kind=phase.kind,u=clamp(phaseTime/phase.duration,0,1);
        if(kind==='dock'){hide();last=null;}
        else{
          const poses=fish.map((_,i)=>{
            const delay=kind==='leave'?i*.115:kind==='home'?(SCHOOL_SIZE-1-i)*.085:kind==='turn'?i*.065:0;
            const local=clamp((u-delay)/(1-delay),0,1);
            const s=ease(local),e=Math.sin(local*Math.PI),wave=Math.sin(local*Math.PI*2);
            const from=kind==='leave'?homeAt(g,i):at(phase.from[i],g,i);
            const to=kind==='home'?homeAt(g,i):at(phase.to[i],g,i);
            const p=interpolate(from,to,s);
            p.bend=Math.sin(clock/TAIL_PERIOD[i]+i*1.7)*TAIL_AMPLITUDE[i];
            if(kind==='leave'||kind==='home'){p.y-=5*e;p.angle=(i?5:-6)*e;}
            else if(kind==='swim'){p.y+=Math.sin(local*Math.PI*4+i*.7)*1.6*e;p.angle=p.face*Math.sin(local*Math.PI*4)*3*e;}
            else if(kind==='turn'){p.y-=5*e;p.angle=-8*e;}
            else if(kind==='approach'||kind==='regroup'||kind==='formation'){p.y-=2*e*Math.sin((i+1)*1.2);}
            else if(['chat','dance','kiss'].includes(kind)){
              // The leading pair meets; the other three stay nearby and respond.
              const sign=i===0?1:-1;
              const pair=i<2;
              if(kind==='chat'){p.angle=p.face*8*Math.sin(local*Math.PI*2+i*.65)*e;p.bubble=e*(pair?Math.max(0,sign*wave):.18*Math.max(0,Math.sin(local*Math.PI*2+i)));p.blink=i%2===0?local>.28&&local<.34:local>.61&&local<.67;}
              if(kind==='dance'){p.y-=Math.pow(Math.sin(local*Math.PI*2+i*.8),2)*5*e;p.angle=sign*10*wave*e;p.bend*=1+.35*e;p.smile=1;}
              if(kind==='kiss'){p.x+=pair?sign*6*e:0;p.y-=3*e;p.blink=pair&&local>.42&&local<.58;p.bubble=(pair?.45:.10)*e;p.smile=1;}
            }else{
              // At each real tab the lead fish reacts; its companion answers.
              const lead=i===phase.lead, response=(lead?1:.42)*(i?1.12:.88);
              if(kind==='schoolRest'){p.bend*=.25;p.y+=Math.sin(local*Math.PI*2+i*.4)*1.4*e;p.blink=local>.22+i*.05&&local<.69+i*.04;p.bubble=lead?.35*e:0;}
              p.bend*=.55;
              if(kind==='peek'||kind==='greet'){p.y-=3*e*response;p.angle=-p.face*9*wave*e*response;p.blink=lead?local>.28&&local<.34:local>.59&&local<.66;}
              if(kind==='bubbles'){p.y-=2*e;p.angle=-p.face*5*e;p.bubble=e*(lead?1:i%2===0?.25:0);}
              if(kind==='happy'){p.y-=5*Math.pow(Math.sin(local*Math.PI*2+i*.65),2)*e*response;p.angle=p.face*8*wave*e*response;p.bend*=1+e;p.smile=1;}
              if(kind==='nap'){p.y+=1.2*e;p.bend*=.35;p.blink=lead&&local>.22&&local<.78;p.stretch=1+.04*wave*e;}
              if(kind==='nod'){p.angle=p.face*9*Math.sin(local*Math.PI*4+i*.4)*e*response;p.bubble=.35*e;}
            }
            return p;
          });
          render(poses);
        }
      }
      frame=requestAnimationFrame(tick);
    };
    const start=()=>{if(!frame&&!disposed&&(isActive()||last)&&!reduced.matches&&!document.hidden){lastTime=0;frame=requestAnimationFrame(tick);}};
    const refresh=()=>{syncPresence();const shared=readTimeline();if(shared)timeline=shared;start();};
    const visibility=()=>{
      if(document.hidden||reduced.matches){
        cancelAnimationFrame(frame);frame=0;lastTime=0;
        // Only stop painting, never destroy the shared itinerary.
        if(reduced.matches)hide();
      }else{refresh();}
    };
    const storage=e=>{
      if(e.key===TIMELINE_KEY){const shared=readTimeline();if(shared)timeline=shared;else if(offRequested())timeline=null;}
      if(e.key===PRESENCE_KEY||e.key===MUSIC_OFF_KEY){knownOff=offRequested();remote=remotePlaying();if(knownOff){timeline=null;}start();}
    };
    // Keep the presence fresh even while painting is suspended in a background tab.
    const pulse=window.setInterval(refresh,5000);
    wake.current=refresh;
    window.addEventListener('storage',storage);window.addEventListener('pageshow',refresh);
    reduced.addEventListener?.('change',visibility);document.addEventListener('visibilitychange',visibility);refresh();
    return()=>{disposed=true;cancelAnimationFrame(frame);window.clearInterval(pulse);hide();wake.current=null;window.removeEventListener('storage',storage);window.removeEventListener('pageshow',refresh);reduced.removeEventListener?.('change',visibility);document.removeEventListener('visibilitychange',visibility);};
  },[navRef]);
  useEffect(()=>{playingRef.current=playing;wake.current?.();},[playing]);
  return <svg ref={overlay} className="av-navigation-musical-koi" aria-hidden="true" focusable="false" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden',borderRadius:'inherit',zIndex:-1,display:'block'}}>
    {MEMBERS.map(i=><g key={'bubbles'+i} data-bubbles={i} fill="none" stroke="#4f9eae" strokeWidth=".8"><circle opacity="0"/><circle opacity="0"/><circle opacity="0"/></g>)}
    {MEMBERS.map(i=><g key={i} data-koi={i} opacity="0">
      <path data-logo-body="" d={FISH} fill={PALETTE[i]} fillRule="evenodd" opacity="1"/>
      <path data-motion-body="" d={motionContour(0,0)} fill={PALETTE[i]} fillRule="evenodd" opacity="0"/>
      <path data-fin="" d="M 765 599 Q 783 615 806 615 Q 795 603 787 597 Z" fill={i===0?'#527f96':'#75a8a9'} opacity="0"/>
    </g>)}
  </svg>;
}
