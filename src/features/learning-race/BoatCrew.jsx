import React,{useEffect,useRef,useState} from 'react';
import {loadCrewFrames,WIDTH,HEIGHT} from './crew-renderer.mjs';
import {advancePhase,strokeSpeed,FRAME_COUNT} from './rowing-motion.mjs';

const REST=.79,REST_FRAME=FRAME_COUNT;
// Share one animation loop and one pre-rendered pose cache for all teams.
const listeners=new Set();
let raf=0;
function frame(time){raf=0;for(const fn of listeners)fn(time);schedule();}
function schedule(){if(!raf&&listeners.size&&!document.hidden)raf=requestAnimationFrame(frame)}
function subscribe(fn){listeners.add(fn);schedule();return()=>{listeners.delete(fn);if(!listeners.size&&raf){cancelAnimationFrame(raf);raf=0}}}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else schedule()});
export default function BoatCrew({phase,visible,progress,index}){
 const ref=useRef(null),[loaded,setLoaded]=useState(false),[reduced,setReduced]=useState(false);
 const clock=useRef({pos:REST,last:0,speed:0,frame:-1,progress,boostUntil:0});
 const latest=useRef({phase,visible,progress,reduced});latest.current={phase,visible,progress,reduced};
 const cache=useRef(null);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches);update();media.addEventListener?.('change',update);return()=>media.removeEventListener?.('change',update)},[]);
 useEffect(()=>{if(!visible||cache.current)return;let cancelled=false;loadCrewFrames().then(frames=>{if(cancelled)return;cache.current=frames;const ctx=ref.current?.getContext('2d');if(ctx){ctx.clearRect(0,0,WIDTH,HEIGHT);ctx.drawImage(frames[REST_FRAME],0,0);clock.current.frame=REST_FRAME;setLoaded(true)}}).catch(()=>{});return()=>{cancelled=true}},[visible]);
 useEffect(()=>{
 const canvas=ref.current,ctx=canvas?.getContext('2d'),c=clock.current;if(!loaded||!ctx)return;
 const paint=next=>{if(next===c.frame)return;c.frame=next;ctx.clearRect(0,0,WIDTH,HEIGHT);ctx.drawImage(cache.current[next],0,0)};
 if(phase==='lobby'){c.speed=0;c.pos=REST;c.progress=progress;c.boostUntil=0;paint(REST_FRAME);return;}
 if(!visible||reduced||!['active','reveal'].includes(phase)){c.speed=0;return;}
 c.last=0;
 let unsubscribe=()=>{};
 const draw=now=>{
 const state=latest.current;
 if(c.progress!==state.progress){if(state.progress>c.progress)c.boostUntil=now+1850;c.progress=state.progress}
 const dt=c.last?Math.min(.05,(now-c.last)/1000):0;c.last=now;
 let target=strokeSpeed(state.phase,now<c.boostUntil,state.visible,state.reduced);
 if(document.hidden||!state.visible)return;
 // At result reveal, complete the current cycle and park the paddle out of
 // water. Pause and reduced-motion remain immediate, with no phase jumps.
 if(state.phase==='reveal'&&target===0){
  const remaining=((REST-c.pos)%1+1)%1;
  if(remaining<.002||c.frame===REST_FRAME){c.pos=REST;c.speed=0;paint(REST_FRAME);unsubscribe();return;}
  target=Math.max(.18,Math.min(.48,remaining*2.1));
  c.speed=c.speed+(target-c.speed)*Math.min(1,dt*8);
  if(c.speed*(1+(index%3-1)*.022)*dt>=remaining){c.pos=REST;c.speed=0;paint(REST_FRAME);unsubscribe();return;}
 }else c.speed=c.speed+(target-c.speed)*Math.min(1,dt*7);
 // Small, bounded phase difference between boats without changing their
 // score-driven progress or timing.
 c.pos=advancePhase(c.pos,c.speed*(1+(index%3-1)*.022),dt);
 paint(Math.floor(c.pos*FRAME_COUNT)%FRAME_COUNT);
 };
 unsubscribe=subscribe(draw);return unsubscribe;
 },[loaded,visible,reduced,phase,progress,index]);
 return <div className="lr-crew-visual" data-crew={loaded?'articulated':'fallback'} aria-hidden="true"><img className="lr-crew-fallback" draggable="false" alt="" src="/learning-race/dragon-boat-v1.webp"/><canvas ref={ref} width={WIDTH} height={HEIGHT} className="lr-crew-canvas"/></div>
}
