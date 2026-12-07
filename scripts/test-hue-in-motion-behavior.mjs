import assert from 'node:assert/strict';
import { installHueMotion } from '../src/features/hue-motion/motionRuntime.mjs';

// Deterministic DOM contract test. No browser network or production data.
const observers = [];
const timers = new Map();
let timerId = 0;
class MockIO {
  constructor(cb) { this.cb = cb; this.nodes = new Set(); observers.push(this); }
  observe(n) { this.nodes.add(n); }
  unobserve(n) { this.nodes.delete(n); }
  disconnect() { this.nodes.clear(); }
  emit(n, ratio) { if (this.nodes.has(n)) this.cb([{target:n,isIntersecting:ratio>0,intersectionRatio:ratio}]); }
}
class MockMO { constructor(cb) { this.cb=cb; } observe() {} disconnect() {} }
function node(tagName='DIV') {
  const attrs=new Map(), listeners=new Map(), styles=new Map();
  return {nodeType:1,tagName,isConnected:true,complete:true,naturalWidth:100,attrs,
    style:{setProperty:(k,v)=>styles.set(k,v),removeProperty:k=>styles.delete(k)},
    closest:()=>null,contains:()=>false,matches:()=>false,querySelectorAll:()=>[],
    setAttribute:(k,v)=>attrs.set(k,v),removeAttribute:k=>attrs.delete(k),
    addEventListener:(k,v)=>listeners.set(k,v),removeEventListener:k=>listeners.delete(k),
    end(){listeners.get('animationend')?.({target:this,currentTarget:this,animationName:'him-block'});},
  focus(){listeners.get('focusin')?.({target:this,currentTarget:this});}
  };
}
const first=node(), below=node(), image=node('IMG'), frame=node(), shell=node(), main=node();
shell.dataset={christmas:'on'};
shell.querySelector=()=>null;
main.closest=()=>shell;
main.querySelectorAll=s=>s.includes('.we-masthead')?[first]:s==='.we-wrap .we-copy'?[below]:s==='.we-wrap .we-picture > img'?[image]:s==='.we-wrap .we-featured .we-picture'?[frame]:[];
const root={dataset:{performance:'balanced',motionEnabled:'true'}};
const doc={documentElement:root,getElementById:()=>main,activeElement:null};
const handlers=new Map();
const media={matches:false,addEventListener(){},removeEventListener(){}};
const win={IntersectionObserver:MockIO,MutationObserver:MockMO,matchMedia:()=>media,
  addEventListener:(k,v)=>handlers.set(k,v),removeEventListener:k=>handlers.delete(k),
  setTimeout:fn=>{timers.set(++timerId,fn);return timerId;},clearTimeout:id=>timers.delete(id)};
const stop=installHueMotion({route:'home',doc,win});
const io=observers[0];
assert.ok(io.nodes.has(frame),'Fallback registers frame when native timeline unavailable');
io.emit(frame,0);io.emit(frame,1);assert.equal(frame.attrs.get('data-him-motion'),'block');
frame.focus();assert.equal(frame.attrs.has('data-him-motion'),false,'Focus cancels transient animation');
assert.equal(shell.attrs.get('data-him-active'),'true','Christmas remains enabled');
io.emit(first,1);
assert.equal(first.attrs.has('data-him-motion'),false,'No first-paint flash');
io.emit(first,0); io.emit(first,1);
assert.equal(first.attrs.get('data-him-motion'),'block','Initially visible item animates on re-entry');
io.emit(first,0); io.emit(first,1);
assert.equal(first.attrs.get('data-him-motion'),'block','Animation geometry cannot cancel or restart its own reveal');
first.end(); io.emit(first,0.05); io.emit(first,1);
assert.equal(first.attrs.has('data-him-motion'),false,'No repeat for slight scroll movement');
io.emit(first,0); io.emit(first,1);
assert.equal(first.attrs.get('data-him-motion'),'block','Full exit allows replay');
first.end();
io.emit(below,0); io.emit(below,0.05);
assert.equal(below.attrs.has('data-him-motion'),false,'Wait for meaningful visibility');
io.emit(below,0.3);
assert.equal(below.attrs.get('data-him-motion'),'block','Below-fold reveal');
image.complete=false;io.emit(image,0);io.emit(image,1);
assert.equal(image.attrs.has('data-him-motion'),false,'Never initiate lazy asset loading');
image.complete=true;io.emit(image,0);io.emit(image,1);
assert.equal(image.attrs.get('data-him-motion'),'mask','Already-loaded image can reveal on re-entry');
root.dataset.motionEnabled='false';handlers.get('bes-global-motion-updated')();
assert.equal(shell.attrs.has('data-him-active'),false);assert.equal(below.attrs.has('data-him-motion'),false);
root.dataset.motionEnabled='true';handlers.get('bes-global-motion-updated')();
assert.equal(shell.attrs.get('data-him-active'),'true');
stop();assert.equal(io.nodes.size,0);assert.equal(timers.size,0);assert.equal(handlers.size,0);
console.log('PASS motion behavior: initial visibility, nested intersection threshold, replay after full exit, loaded-image safety, Christmas, preference and cleanup');

const nativeStop=installHueMotion({route:'home',doc,win:{...win,CSS:{supports:()=>true}}});
assert.ok(!observers[1].nodes.has(frame),'Native timeline avoids duplicate frame animation');
nativeStop();
console.log('PASS V3 fallback, native timeline exclusivity and focus cancellation');
