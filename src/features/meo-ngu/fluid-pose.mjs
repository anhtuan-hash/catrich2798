import {clamp,ease} from './living-motion.mjs';
// Body proportions used for a short, foot-anchored morph between photographic poses.
export const profile={
 sit:{w:.70,h:.76},stand:{w:.88,h:.67},walk:{w:.91,h:.67},
 pet:{w:.70,h:.76},feed:{w:.76,h:.43},play:{w:.91,h:.55}
};
export function poseKey(s){return s.pose==='idle'?s.idleKind:s.pose}
export function makeBlend(){return {key:null,elapsed:0,duration:0,from:null,shape:null}}
export function stepBlend(b,key,dt,reduced=false){
 const to=profile[key.split(':')[0]]||profile.stand;
 let capture=false;
 if(b.key===null||reduced){b.key=key;b.from=to;b.shape=to;b.elapsed=0;b.duration=0}
 else if(key!==b.key){
  capture=true;b.from=b.shape;b.key=key;b.elapsed=0;
  b.duration=key.startsWith('walk')?.32:key.startsWith('stand')?.30:.48;
 }
 b.elapsed=Math.min(b.duration,b.elapsed+Math.max(0,dt));
 const mix=b.duration?ease(b.elapsed/b.duration):1;
 b.shape={w:b.from.w+(to.w-b.from.w)*mix,h:b.from.h+(to.h-b.from.h)*mix};
 return {mix,capture,from:b.from,to,shape:b.shape};
}
export function turnWeights(s,reduced=false){
 if(reduced||s.turn>=1)return {side:1,front:0,face:s.facing};
 // The forward-facing intermediate masks the mirror change at the exact midpoint.
 const front=ease(1-Math.abs(s.turn*2-1));
 return {side:1-front,front,face:s.turn<.5?s.turnFrom:s.heading};
}
