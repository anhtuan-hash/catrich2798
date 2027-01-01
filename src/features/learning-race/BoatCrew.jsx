import React,{useEffect,useRef,useState} from 'react';
import {loadCrewFrames,WIDTH,HEIGHT} from './crew-renderer.mjs';
import {advancePhase,strokeSpeed,FRAME_COUNT} from './rowing-motion.mjs';

// Share one animation loop and one pre-rendered pose cache for up to ten teams.
// A static sprite remains visible until the articulated asset is decoded.
const listeners=new Set();
let raf=0;
function frame(time){raf=0;for(const fn of listeners)fn(time);schedule();}
function schedule(){if(!raf&&listeners.size&&!document.hidden)raf=requestAnimationFrame(frame)}
function subscribe(fn){listeners.add(fn);schedule();return()=>{listeners.delete(fn);if(!listeners.size&&raf){cancelAnimationFrame(raf);raf=0}}}
if(typeof document!=='undefined')document.addEventListener('visibilitychange',()=>{if(document.hidden&&raf){cancelAnimationFrame(raf);raf=0}else schedule()});
export default function BoatCrew({phase,visible,progress,index}){
 const ref=useRef(null),[loaded,setLoaded]=useState(false),[reduced,setReduced]=useState(false);
 const clock=useRef({pos:(index*.137+.79)%1,last:0,speed:0,frame:-1,progress,boostUntil:0});
 const latest=useRef({phase,visible,progress,reduced});latest.current={phase,visible,progress,reduced};
 const cache=useRef(null);
 useEffect(()=>{const media=matchMedia('(prefers-reduced-motion: reduce)'),update=()=>setReduced(media.matches);update();media.addEventListener?.('change',update);return()=>media.removeEventListener?.('change',update)},[]);
 useEffect(()=>{if(!visible||cache.current)return;let cancelled=false;loadCrewFrames().then(frames=>{if(cancelled)return;cache.current=frames;const ctx=ref.current?.getContext('2d');if(ctx){ctx.clearRect(0,0,WIDTH,HEIGHT);ctx.drawImage(frames[Math.floor(clock.current.pos*FRAME_COUNT)],0,0);setLoaded(true)}}).catch(()=>{});return()=>{cancelled=true}},[visible]);
 useEffect(()=>{
 if(!loaded||!visible||reduced||!['active','reveal'].includes(phase)){clock.current.speed=0;return;}
 const canvas=ref.current,ctx=canvas?.getContext('2d'),c=clock.current;if(!ctx)return;
 c.last=0;
 const draw=now=>{
 const state=latest.current;
 if(c.progress!==state.progress){if(state.progress>c.progress)c.boostUntil=now+1850;c.progress=state.progress}
 const dt=c.last?Math.min(.05,(now-c.last)/1000):0;c.last=now;
 const target=strokeSpeed(state.phase,now<c.boostUntil,state.visible,state.reduced);
 // No phase jump on score changes or pause/resume. Ease cadence only.
 c.speed=target===0?0:c.speed+(target-c.speed)*Math.min(1,dt*7);
 if(document.hidden||!state.visible)return;
 c.pos=advancePhase(c.pos,c.speed,dt);
 const next=Math.floor(c.pos*FRAME_COUNT)%FRAME_COUNT;
 if(next===c.frame)return;c.frame=next;ctx.clearRect(0,0,WIDTH,HEIGHT);ctx.drawImage(cache.current[next],0,0);
 };
 return subscribe(draw);
 },[loaded,visible,reduced,phase]);
 return <div className="lr-crew-visual" data-crew={loaded?'articulated':'fallback'} aria-hidden="true"><img className="lr-crew-fallback" draggable="false" alt="" src="/learning-race/dragon-boat-v1.webp"/><canvas ref={ref} width={WIDTH} height={HEIGHT} className="lr-crew-canvas"/></div>
}
