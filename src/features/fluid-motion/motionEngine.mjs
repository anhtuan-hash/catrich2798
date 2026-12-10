import {ease,MOTION} from './motionTokens.mjs';import {schedulerFor} from './frameScheduler.mjs';
export function remainingDuration(base,from,to,full){return Math.max(120,Math.round(base*Math.min(1,Math.abs(to-from)/Math.max(1,full))));}
export function createHeightMotion(win=window){let stop=null,active=false,current=null,decorations=[];function cancel(){stop?.();stop=null;active=false;for(const a of decorations)a.cancel();decorations=[];}function run({from,to,duration,write,finish,follow}){cancel();current=from;if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches||Math.abs(to-from)<.5){write(to);follow?.(1);current=to;finish?.();return;}active=true;let start;stop=schedulerFor(win).tick(now=>{start??=now;const p=Math.min(1,(now-start)/duration),q=ease(p);current=from+(to-from)*q;write(current);follow?.(q);if(p===1){active=false;stop=null;finish?.();for(const a of decorations)a.cancel();decorations=[];return false;}return true;});}
function flip(before,nodes,duration){if(!active)return;for(const el of nodes){const a=before.get(el);if(!a||!el.animate)continue;const b=el.getBoundingClientRect(),x=a.left-b.left,y=a.top-b.top;if(Math.abs(x)+Math.abs(y)<1)continue;try{decorations.push(el.animate([{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration,easing:MOTION.ease,fill:'none'}));}catch{}}}
return {run,cancel,flip,get active(){return active},get current(){return current}};}
/* Browser-owned interpolation for the single measured height. This is a
 * geometry fallback, not compositor-only. No JS tick writes height.
 * The shared scheduler starts the native transition; cancellation removes
 * the pending write, event and watchdog. Callers sample current geometry
 * before cancelling to preserve a continuous reversal. */
export function createNativeHeightMotion(win=window){
 const clock=schedulerFor(win),key={};let cleanup=null,active=false,decorations=[];
 function cancel(){clock.cancel(key);cleanup?.();cleanup=null;active=false;for(const a of decorations)a.cancel();decorations=[];}
 function run({node,from,to,duration,write,finish}){
  cancel();write(from);
  if(win.matchMedia?.('(prefers-reduced-motion: reduce)').matches||Math.abs(to-from)<.5){write(to);finish?.();return;}
  active=true;node.style.setProperty('--av-morph-duration',duration+'ms');
  // One initial style/layout synchronization, never a read per frame.
  node.getBoundingClientRect();
  let timer=0;
  const done=()=>{if(!active)return;cancel();finish?.();};
  const onEnd=e=>{if(e.target===node&&(e.propertyName==='height'||e.propertyName==='block-size'))done();};
  node.addEventListener('transitionend',onEnd);
  cleanup=()=>{if(timer)win.clearTimeout(timer);node.removeEventListener('transitionend',onEnd);delete node.dataset.avMorphNative;node.style.removeProperty('--av-morph-duration');};
  clock.write(key,()=>{if(!active||!node.isConnected){done();return;}node.dataset.avMorphNative='true';write(to);timer=win.setTimeout(done,duration+160);});
 }
 function flip(before,nodes,duration,after){if(!active)return;for(const el of nodes){const a=before.get(el),b=after?.get(el);if(!a||!b||!el.animate)continue;const x=a.left-b.left,y=a.top-b.top;if(Math.abs(x)+Math.abs(y)<1)continue;try{decorations.push(el.animate([{translate:x+'px '+y+'px'},{translate:'0px 0px'}],{duration,easing:MOTION.ease,fill:'none'}));}catch{}}}
 return {run,cancel,flip,get active(){return active}};
}
