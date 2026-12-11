import React, { useEffect, useRef } from 'react';
import { createPortal } from 'react-dom';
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
const PALETTE = ['#022F60','#286779','#427f89','#376780','#659b9d','#164d72','#397782','#51898e','#244f6b'];
const SCHOOL_SIZE=PALETTE.length;
const MEMBERS=Array.from({length:SCHOOL_SIZE},(_,i)=>i);
const FOOTER_MEMBERS=new Set([4,6,8]);
// Two larger adults, three medium fish, and four juveniles.
const SCALES=[1.65,1.32,1.03,.92,.83,.69,.61,.54,.48];
const TAIL_PERIOD=[530,465,390,420,365,330,355,310,345];
const TAIL_AMPLITUDE=[15,16,18,16,19,20,17,21,18];
const LIFTS=[0,2,4,1,5,2,6,3,5];
// Shared, non-personal animation state. Absolute wall time, not render frames,
// determines the current phase. Same-origin tabs share the same random route.
const TIMELINE_KEY='av-living-koi-nine-v5';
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
  const v=readShared(TIMELINE_KEY,memoryTimeline);
  const validPose=q=>q&&['f','offset','face','alpha','lift'].every(k=>Number.isFinite(q[k]));
  if(!v||!Number.isFinite(v.start)||!Number.isFinite(v.duration)||v.duration<60000||v.duration>240000||!Array.isArray(v.tracks)||v.tracks.length!==SCHOOL_SIZE)return null;
  if(!v.tracks.every(t=>Array.isArray(t)&&t.length>0&&t.length<150&&t.every(p=>p&&Number.isFinite(p.duration)&&p.duration>0&&validPose(p.from)&&validPose(p.to))))return null;
  return v;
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
  const now=Date.now(),candidate=readTimeline()||existing;
  if(candidate&&now-candidate.start<candidate.duration)return candidate;
  const next=makeJourney(nav,g);
  next.start=candidate?now-((now-candidate.start)%candidate.duration)%next.duration:now;
  saveTimeline(next);return next;
}
// V5: restrained, logo-derived curves, an articulated tail and a tiny cut-out eye.
// Tail motion modifies the contour itself, never creates a detached stroke.
export const motionContour = (wag, flex, eyelid=0, smile=0) => {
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
const home=()=>pose(0,0,1,0,0);
const RESTS=[
  ['nap','peek','nod','bubbles'],
  ['happy','bubbles','peek','nod'],
  ['peek','nap','happy','bubbles'],
  ['nod','peek','nap','bubbles'],
  ['happy','peek','bubbles','nap'],
  ['peek','nod','happy','bubbles'],
  ['nap','bubbles','peek','nod'],
  ['happy','bubbles','nod','peek'],
  ['peek','happy','nap','bubbles']
];
const SPEED=[41,37,31,35,33,28,34,29,32]; // milliseconds per pixel, independently paced
const clampF=f=>clamp(f,0,1);

// Build each outing from actual, visible navigation targets. No synthetic
// clicks, focus changes, class mutations or event interception are performed.
function visibleStops(nav,g){
  const rect=nav.getBoundingClientRect();
  const nodes=nav.querySelectorAll('[data-nav-key], .brian-nav__primary button, .brian-nav__primary a');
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
// Each individual owns its own itinerary, direction, speed and resting time.
function makeJourney(nav,g){
  const width=g.right-g.left, duration=clamp(rand(143000,163000)+Math.max(0,width-1350)*45,143000,235000);
  const all=visibleStops(nav,g);
  const stops=all.length?all:[.15,.32,.49,.67,.84];
  const pool=[0,...stops,1];
  const meeting=pick(stops.filter(f=>f<=.67).length?stops.filter(f=>f<=.67):[.45]), first=pick(MEMBERS.filter(i=>!FOOTER_MEMBERS.has(i))), second=pick(MEMBERS.filter(i=>i!==first&&!FOOTER_MEMBERS.has(i)));
  const meetAt=duration*.47, meetLength=rand(4000,6000);
  const meetAction=pick(['chat','dance','kiss']);
  const tracks=MEMBERS.map(i=>{
    const phases=[];let time=0,previous=home();
    const lift=LIFTS[i];
    const add=(kind,ms,to,extra={})=>{
      if(ms<1)return;
      phases.push({kind,duration:ms,from:previous,to,...extra});time+=ms;previous=to;
    };
    const rest=ms=>add(pick(RESTS[i]),ms,previous);
    const location=(f,face=previous.face,offset=0)=>pose(f,offset,face,1,lift);
    const cost=(from,to)=>{
      const dx=(to.f-from.f)*width+to.offset-from.offset;
      return (Math.abs(dx)>2&&Math.sign(dx)!==from.face?1500:0)+Math.max(1500,Math.abs(dx)*SPEED[i])+((Math.abs(dx)>2?Math.sign(dx):from.face)!==to.face?1500:0);
    };
    const go=to=>{
      const dx=(to.f-previous.f)*width+to.offset-previous.offset;
      const face=Math.abs(dx)>2?Math.sign(dx):previous.face;
      if(face!==previous.face)add('turn',1500,{...previous,face});
      if(Math.abs(dx)>2)add('swim',Math.max(1500,Math.abs(dx)*SPEED[i]),{...to,face});
      else if(previous.f!==to.f||previous.offset!==to.offset)add('swim',1500,{...to,face});
      if(previous.face!==to.face)add('turn',1500,{...previous,face:to.face});
    };
    // Explore only destinations that leave sufficient time to reach the next
    // optional meeting or home; never accelerate to catch another fish.
    const wanderUntil=(deadline,goal)=>{
      for(let n=0;n<25;n++){
        const remaining=deadline-time;
        const candidates=pool.filter(f=>Math.abs(f-previous.f)>.055).map(f=>location(f,Math.sign(f-previous.f))).filter(p=>cost(previous,p)+cost(p,goal)+2800<remaining);
        if(!candidates.length)break;
        const next=pick(candidates);go(next);
        const spare=deadline-time-cost(previous,goal);
        rest(Math.min(rand(2700,6800),Math.max(0,spare)));
      }
      go(goal);
      while(deadline-time>1)rest(Math.min(deadline-time,rand(3000,7000)));
    };
    const depart=rand(1500,4200)+i*rand(700,1250);
    add('dock',depart,home());
    add('leave',rand(2100,3100),location(0,1));
    if(FOOTER_MEMBERS.has(i)){
      rest(2500+(i-4)*1250);
      add('footer-tour',Math.min(94000,duration*.64),location(0,1));
    }
    if(i===first||i===second){
      const side=i===first?1:-1;
      const gap=25+10*(SCALES[first]+SCALES[second]);
      const target=location(meeting,side,-side*gap);
      wanderUntil(meetAt,target);
      add(meetAction,meetLength,target,{side});
    }
    const returnAt=duration-rand(12000,22000)-i*450;
    wanderUntil(returnAt,location(0,-1));
    add('home',rand(2200,3500),home());
    add('dock',duration-time,home());
    return phases;
  });
  return {duration,tracks,start:0};
}
function phaseAt(track,elapsed){
  let time=elapsed;
  for(const p of track){
    if(time<p.duration)return {phase:p,u:clamp(time/p.duration,0,1)};
    time-=p.duration;
  }
  return {phase:track[track.length-1],u:1};
}
// Pure piecewise route; all coordinates are in the navigation SVG's pixel space.
// Turn in place briefly at corners, without touching any UI or scroll state.
export function footerRoutePoint(points,u){
  const segments=points.slice(1).map((b,i)=>({a:points[i],b,d:Math.hypot(b.x-points[i].x,b.y-points[i].y)}));
  const total=segments.reduce((sum,p)=>sum+p.d,0)||1;
  let distance=clamp(u,0,1)*total;
  for(let i=0;i<segments.length;i++){
    const {a,b,d}=segments[i];
    if(distance<=d||i===segments.length-1){
      const t=ease(clamp(distance/Math.max(1,d),0,1)), dx=b.x-a.x,dy=b.y-a.y;
      const face=Math.abs(dx)>1?Math.sign(dx):1;
      const angle=Math.atan2(dy,Math.abs(dx)||.001)*180/Math.PI*face;
      return {x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),face,angle:clamp(angle,-84,84)};
    }
    distance-=d;
  }
  return {...points[0],face:1,angle:0};
}
export default function NavigationMusicalKoi({navRef}) {
  const music=useGlobalDriveMusic(), playing=Boolean(music?.playing);
  const playingRef=useRef(playing), wake=useRef(null), overlay=useRef(null), travelOverlay=useRef(null);
  useEffect(()=>{
    const svg=overlay.current,travel=travelOverlay.current,nav=navRef.current;
    if(!svg||!travel||!nav)return;
    const fish=[...svg.querySelectorAll('[data-koi]')].map(group=>({group,path:group.querySelector('[data-motion-body]'),logo:group.querySelector('[data-logo-body]'),fin:group.querySelector('[data-fin]'),bubbles:[...svg.querySelectorAll('[data-bubbles="'+group.dataset.koi+'"] circle')]}));
    const travellers=[...travel.querySelectorAll('[data-footer-koi]')].map(group=>({group,path:group.querySelector('[data-motion-body]'),logo:group.querySelector('[data-logo-body]'),fin:group.querySelector('[data-fin]')}));
    if(fish.length!==SCHOOL_SIZE||travellers.length!==SCHOOL_SIZE||fish.some(f=>!f.path||!f.logo||!f.fin))return;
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
    // Depart and dock at distinct times. Nearer fish lead; a river visitor
    // gets time to rejoin the nav before its own homeward leg.
    const returnPlan=(poses,g)=>{
      const order=poses.map((p,i)=>({i,d:Math.hypot(p.x-g.x,p.y-g.y),visitor:fish[i].group.hasAttribute('data-av-river-guest')})).filter(q=>poses[q.i].alpha>.005).sort((a,b)=>Number(a.visitor)-Number(b.visitor)||a.d-b.d);
      const plans=poses.map(()=>({delay:0,arrival:0}));let previous=0;
      order.forEach((q,rank)=>{const delay=q.visitor?Math.max(3400,rank*350):rank*350;const duration=Math.max(1600,Math.min(19000,q.d*9.5));const arrival=Math.max(delay+duration,previous+650);plans[q.i]={delay,arrival};previous=arrival;});
      return {from:poses,time:0,plans,duration:Math.max(1,previous)};
    };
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
    const hide=()=>{fish.forEach(f=>{f.group.setAttribute('opacity','0');f.bubbles.forEach(n=>n.setAttribute('opacity','0'));});travellers.forEach(f=>f.group.setAttribute('opacity','0'));setAway(false);};
    const dock=()=>{hide();last=null;returning=null;lastTime=0;};
    const geometry=()=>{
      const rect=svg.getBoundingClientRect(),img=nav.querySelector('.brian-nav__brand img')?.getBoundingClientRect();
      if(!img||rect.width<180||rect.height<26||!img.width||!img.height)return null;
      const unit=Math.min(img.width/720,img.height/610);
      const x=img.left-rect.left+(img.width-720*unit)/2+(730-420)*unit;
      const y=img.top-rect.top+(img.height-610*unit)/2+(606-138)*unit;
      const margin=Math.min(82,rect.width*.19);
      const left=Math.min(rect.width-margin-32,x+margin),right=Math.max(left+32,rect.width-margin);
      const shell=nav.closest('.app-shell')||document;
      const footer=shell.querySelector('[data-app-shell-footer="true"]')?.getBoundingClientRect();
      const vw=document.documentElement.clientWidth,vh=window.innerHeight;
      const visible=footer&&footer.width>180&&footer.height>=22&&footer.top<vh-18&&footer.bottom>rect.bottom+80;
      const foot=visible?{left:Math.max(14,footer.left+15)-rect.left,right:Math.min(vw-14,footer.right-15)-rect.left,y:Math.min(vh-13,footer.bottom-13)-rect.top}:null;
      return {x,y,left,right,lane:rect.height-12,unit,width:rect.width,height:rect.height,ox:rect.left,oy:rect.top,edgeLeft:Math.max(14,rect.left-14)-rect.left,edgeRight:Math.min(vw-14,rect.right+14)-rect.left,foot};
    };
    const swimmingScale=(g,i)=>Math.min(clamp(g.unit*1.25,.046,.083)*SCALES[i]*Math.min(1,g.width/400),Math.max(.035,(g.height-10)/280));
    const at=(p,g,i)=>({
      x:clamp(mix(g.left,g.right,p.f)+p.offset*Math.min(1,g.width/650),Math.max(15,235*swimmingScale(g,i)),g.width-Math.max(15,235*swimmingScale(g,i))),
      y:g.lane-p.lift-Math.max(0,SCALES[i]-1)*4,face:p.face,alpha:p.alpha,angle:0,stretch:1,
      scale:swimmingScale(g,i),
      bend:Math.sin(clock/TAIL_PERIOD[i]+i*1.9)*TAIL_AMPLITUDE[i],blink:false,bubble:0,brandBlend:0,smile:0
    });
    const footerTour=(p,g,i,u)=>{
      if(!g.foot||g.foot.right-g.foot.left<140)return p;
      const side=i===6?'right':'left', edge=side==='right'?g.edgeRight:g.edgeLeft;
      const fy=g.foot.y-Math.min(5,(i-4)*1.3);
      const start={x:p.x,y:p.y};
      const endX=side==='right'?mix(g.foot.left,g.foot.right,.16):mix(g.foot.left,g.foot.right,.84);
      const innerX=side==='right'?g.foot.right:g.foot.left;
      const route=[start,{x:edge,y:p.y},{x:edge,y:fy},{x:innerX,y:fy},{x:endX,y:fy},{x:innerX,y:fy},{x:edge,y:fy},{x:edge,y:p.y},start];
      const q=footerRoutePoint(route,u),blend=Math.min(1,u*18,(1-u)*18);
      return {...p,...q,angle:q.angle*blend,face:blend<.001?p.face:q.face,footerTrip:true,bubble:0};
    };
    const homeAt=(g,i)=>({x:g.x,y:g.y,face:1,alpha:0,angle:0,stretch:1,scale:g.unit*Math.min(1,SCALES[i]),bend:0,blink:false,bubble:0,brandBlend:1,smile:0});
    const interpolate=(a,b,t)=>({
      ...a,x:mix(a.x,b.x,t),y:mix(a.y,b.y,t),scale:mix(a.scale,b.scale,t),
      face:a.face===b.face?a.face:mix(a.face,b.face,ease(t)),
      alpha:mix(a.alpha,b.alpha,t),angle:mix(a.angle,b.angle,t),
      stretch:mix(a.stretch,b.stretch,t),bend:mix(a.bend,b.bend,t),blink:false,bubble:0,brandBlend:mix(a.brandBlend,b.brandBlend,t),smile:0
    });
    const render=(poses,g)=>{
      poses.forEach((p,i)=>{
        const original=fish[i],floating=travellers[i];
        const outside=Boolean(p.footerTrip&&(p.y>g.height-2||p.x<0||p.x>g.width));
        const f=outside?floating:original;
        (outside?original:floating).group.setAttribute('opacity','0');
        if(outside)original.bubbles.forEach(n=>n.setAttribute('opacity','0'));
        f.group.setAttribute('transform','translate('+(p.x+(outside?g.ox:0)).toFixed(2)+' '+(p.y+(outside?g.oy:0)).toFixed(2)+') rotate('+p.angle.toFixed(2)+') scale('+(p.scale*p.face).toFixed(4)+' '+(p.scale*p.stretch).toFixed(4)+') translate(-730 -606)');
        f.group.setAttribute('opacity',String(p.alpha));
        const eyelid=p.blink?1:softBlink(clock+800+i*1250,7900-i*310);
        const brand=clamp(p.brandBlend||0,0,1);
        if(brand>.001)f.logo.setAttribute('d',logoContour(p.bend*(1-brand)));
        f.logo.setAttribute('opacity',String(brand));
        if(brand<.999)f.path.setAttribute('d',motionContour(p.bend,Math.sin(clock/(TAIL_PERIOD[i]+30)+i),eyelid,p.smile));
        f.path.setAttribute('opacity',String(1-brand));
        // A discreet, attached pectoral fin: monochrome and local to the body.
        f.fin.setAttribute('d','M 765 599 Q 783 '+(615+p.bend*.24)+' 806 '+(615+p.bend*.18)+' Q 795 603 787 597 Z');
        f.fin.setAttribute('opacity',String((1-brand)*.40));
        (f.bubbles||[]).forEach((node,j)=>{
          if(p.alpha*p.bubble<.005){node.setAttribute('opacity','0');return;}
          const age=(clock/1800+j*.32+i*.24)%1;
          node.setAttribute('cx',String(p.x+p.face*(206*p.scale+age*5)+Math.sin(age*6+j)*2));
          node.setAttribute('cy',String(p.y-3-age*12));
          node.setAttribute('r',String((1.1+j*.35)*(.65+age*.5)));
          node.setAttribute('opacity',String(p.alpha*p.bubble*Math.sin(age*Math.PI)*.65));
        });
      });
      setAway(returning?poses.some(p=>p.alpha>.05):poses[0].alpha>.12);last=poses;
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
        if(!returning)returning=returnPlan(last,g);
        returning.time+=dt;clock+=dt;
        render(returning.from.map((a,i)=>{
          const {delay,arrival}=returning.plans[i];if(!arrival||returning.time>=arrival)return homeAt(g,i);
          const t=Math.max(0,returning.time-delay),u=clamp(t/Math.max(1,arrival-delay),0,1),s=ease(u);
          if(t===0)return {...a,bubble:0,bend:Math.sin(clock/TAIL_PERIOD[i]+i)*5};
          const end=homeAt(g,i),p=interpolate(a,{...end,alpha:a.alpha},s),settle=ease(clamp((u-.88)/.12,0,1));
          const heading=g.x<a.x?-1:1;
          p.alpha=a.alpha*(1-settle);p.face=mix(mix(a.face,heading,ease(clamp(t/600,0,1))),1,settle);
          if(a.footerTrip){
            const edge=Math.abs(a.x-g.edgeLeft)<Math.abs(a.x-g.edgeRight)?g.edgeLeft:g.edgeRight;
            const route=[{x:a.x,y:a.y},{x:edge,y:a.y},{x:edge,y:g.lane},{x:g.x,y:g.lane},{x:g.x,y:g.y}];
            const q=footerRoutePoint(route,u);
            p.x=q.x;p.y=q.y;p.angle=q.angle*(1-settle);p.face=mix(q.face,1,settle);p.footerTrip=true;
          }
          p.y+=Math.sin(u*Math.PI*3+i)*2*Math.sin(u*Math.PI);p.bend=Math.sin(clock/TAIL_PERIOD[i]+i)*13*(1-u);p.brandBlend=settle;return p;
        }),g);
        if(returning.time>=returning.duration){dock();if(isActive())frame=requestAnimationFrame(tick);return;}
      }else{
        if(!timeline||wall-timeline.start>=timeline.duration)timeline=resolveTimeline(nav,g,timeline);
        clock=Math.max(0,wall-timeline.start);
        const poses=fish.map((_,i)=>{
          const {phase,u}=phaseAt(timeline.tracks[i],clock),kind=phase.kind;
          if(kind==='dock')return homeAt(g,i);
          const s=ease(u),e=Math.sin(u*Math.PI),wave=Math.sin(u*Math.PI*2);
          const from=kind==='leave'?homeAt(g,i):at(phase.from,g,i);
          const to=kind==='home'?homeAt(g,i):at(phase.to,g,i);
          const p=interpolate(from,to,s);
          p.bend=Math.sin(clock/TAIL_PERIOD[i]+i*1.7)*TAIL_AMPLITUDE[i];
          if(kind==='footer-tour')return footerTour(p,g,i,u);
          if(kind==='leave'||kind==='home'){p.y-=5*e;p.angle=(i%2?5:-6)*e;}
          else if(kind==='swim'){p.y+=Math.sin(u*Math.PI*(2+i%3)*2+i*.7)*1.9*e;p.angle=p.face*Math.sin(u*Math.PI*4+i*.4)*3*e;}
          else if(kind==='turn'){p.y-=4*e;p.angle=-8*e;}
          else if(kind==='chat'){p.angle=p.face*8*wave*e;p.bubble=e*Math.max(0,phase.side*wave);p.blink=phase.side===1?u>.28&&u<.34:u>.61&&u<.67;}
          else if(kind==='dance'){p.y-=Math.pow(Math.sin(u*Math.PI*2+i*.8),2)*5*e;p.angle=p.face*10*wave*e;p.bend*=1+.35*e;p.smile=1;}
          else if(kind==='kiss'){p.x+=phase.side*6*e;p.y-=3*e;p.blink=u>.42&&u<.58;p.bubble=.45*e;p.smile=1;}
          else {
            p.bend*=.55;
            if(kind==='peek'){p.y-=3*e;p.angle=-p.face*9*wave*e;p.blink=u>.28&&u<.34;}
            if(kind==='bubbles'){p.y-=2*e;p.angle=-p.face*5*e;p.bubble=e;}
            if(kind==='happy'){p.y-=5*Math.pow(Math.sin(u*Math.PI*2),2)*e;p.angle=p.face*8*wave*e;p.bend*=1+e;p.smile=1;}
            if(kind==='nap'){p.y+=1.2*e;p.bend*=.35;p.blink=u>.22&&u<.78;p.stretch=1+.04*wave*e;}
            if(kind==='nod'){p.angle=p.face*9*Math.sin(u*Math.PI*4)*e;p.bubble=.35*e;}
          }
          return p;
        });
        // Small vertical separation during natural crossings, without changing
        // direction or forcing a formation. The effect is continuous.
        for(let i=0;i<poses.length;i++)for(let j=i+1;j<poses.length;j++){
          const a=poses[i],b=poses[j];
          if(a.alpha<.7||b.alpha<.7||a.footerTrip||b.footerTrip||Math.abs(a.y-b.y)>18)continue;
          const gap=Math.max(24,205*(a.scale+b.scale));
          const near=clamp(1-Math.abs(a.x-b.x)/gap,0,1);
          if(near>0)b.y-=near*2.2;
        }
        poses.forEach(p=>{if(!p.footerTrip&&p.brandBlend<.05)p.y=clamp(p.y,115*p.scale+2,g.height-112*p.scale-2);});
        render(poses,g);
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
  return <><svg ref={overlay} className="av-navigation-musical-koi" aria-hidden="true" focusable="false" style={{position:'absolute',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden',borderRadius:'inherit',zIndex:-1,display:'block'}}>
    {MEMBERS.map(i=><g key={'bubbles'+i} data-bubbles={i} fill="none" stroke="#4f9eae" strokeWidth=".8"><circle opacity="0"/><circle opacity="0"/><circle opacity="0"/></g>)}
    {MEMBERS.map(i=><g key={i} data-koi={i} data-av-footer-tour={FOOTER_MEMBERS.has(i)?'true':undefined} opacity="0">
      <path data-logo-body="" d={FISH} fill={PALETTE[i]} fillRule="evenodd" opacity="1"/>
      <path data-motion-body="" d={motionContour(0,0)} fill={PALETTE[i]} fillRule="evenodd" opacity="0"/>
      <path data-fin="" d="M 765 599 Q 783 615 806 615 Q 795 603 787 597 Z" fill={i===0?'#527f96':'#75a8a9'} opacity="0"/>
    </g>)}
  </svg>{typeof document!=='undefined'&&createPortal(<svg ref={travelOverlay} className="av-footer-koi-travel" aria-hidden="true" focusable="false" style={{position:'fixed',inset:0,width:'100%',height:'100%',pointerEvents:'none',overflow:'hidden',zIndex:990,display:'block'}}>
    {MEMBERS.map(i=><g key={i} data-footer-koi={i} opacity="0">
      <path data-logo-body="" d={FISH} fill={PALETTE[i]} fillRule="evenodd" opacity="1"/>
      <path data-motion-body="" d={motionContour(0,0)} fill={PALETTE[i]} fillRule="evenodd" opacity="0"/>
      <path data-fin="" d="M 765 599 Q 783 615 806 615 Q 795 603 787 597 Z" fill={i===0?'#527f96':'#75a8a9'} opacity="0"/>
    </g>)}
  </svg>,document.body)}</>;
}
