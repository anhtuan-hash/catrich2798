// Shared page hero morph. Existing React controls, media, and data stay mounted.
export const COLLAPSE_DISTANCE=56;
export const EXPAND_DISTANCE=24;
export const MORPH_DURATION=600;
export const excludedRoute=route=>['home','login','register','auth','setup','not-found'].includes(route);
export function nextHeroGesture(state,delta,atTop){
 const direction=Math.sign(delta);
 if(!direction)return state;
 if(state.compact&&direction<0&&!atTop)return {...state,travel:0,direction:0};
 if((state.compact&&direction>0)||(!state.compact&&direction<0))return {...state,travel:0,direction:0};
 const travel=(state.direction===direction?state.travel:0)+Math.abs(delta);
 const threshold=state.compact?EXPAND_DISTANCE:COLLAPSE_DISTANCE;
 return travel>=threshold?{compact:!state.compact,travel:0,direction:0}:{...state,travel,direction};
}
const CANDIDATES='.aug-hero,[data-av-dashboard-size="true"],.hero-cms:not(.hero-cms--editor-preview)';
const EXCLUDED='[role="dialog"],dialog,[aria-modal="true"],[hidden],[inert],.hero-editor,.hero-editor-preview,.hero-cms--editor-preview,[data-settings-hero-editor]';
const BAR='.av-morph-summary';
const META='.aug-meta span,.route-hero-stat,.editorial-hero-meta span,.hr-campus-hero__meta span,.lcs-hero-meta span,.hero-cms__meta span';
const CONTROLS='select:not([disabled])';
const clean=value=>String(value||'').replace(/\s+/g,' ').trim();
export function installMorphingHeroes({doc=document,win=window}={}){
 const root=doc.getElementById('root');
 if(!root)return ()=>{};
 let main=null,hero=null,bar=null,frame=0,disposed=false,lastGesture=0,ignoreUntil=0,gestureSource='',touch=null,screen='';
 let state={compact:false,travel:0,direction:0};
 let motionTimer=0, motionEnd=null, motionNode=null, chromeFrame=0;
 function finishMotion(){
  if(motionTimer)win.clearTimeout(motionTimer);motionTimer=0;
  if(motionNode){motionNode.removeEventListener('transitionend',motionEnd);delete motionNode.dataset.avMorphAnimating;motionNode.style.removeProperty('--av-morph-live-height');}
  motionNode=null;motionEnd=null;
 }
 const scrollPositions=new WeakMap();
 const inertChildren=new Set();
 const reduced=win.matchMedia?.('(prefers-reduced-motion: reduce)');
 function reset(){state={compact:false,travel:0,direction:0};lastGesture=0;gestureSource='';ignoreUntil=0;}
 function restoreChildren(){for(const child of inertChildren){child.removeAttribute('inert');}inertChildren.clear();}
 function clearHero(){
  finishMotion();
  if(chromeFrame)win.cancelAnimationFrame(chromeFrame);chromeFrame=0;
  restoreChildren();bar?.remove();
  if(hero){delete hero.dataset.avMorph;delete hero.dataset.avMorphMode;hero.style.removeProperty('--av-morph-top');}
  hero=null;bar=null;screen='';reset();
 }
 function visible(el){return el.getClientRects().length>0&&win.getComputedStyle(el).visibility!=='hidden';}
 function titleText(){
  return clean(hero?.querySelector('h1,h2,[role="heading"]')?.textContent)||clean(root.querySelector('.brian-nav__primary [aria-current="page"]')?.textContent)||clean(hero?.getAttribute('aria-label'));
 }
 function makeButton(label,handler){
  const button=doc.createElement('button');button.type='button';button.textContent=label;
  button.addEventListener('click',handler);return button;
 }
 function syncBar(){
  if(!hero||!bar)return;
  const native=hero.matches('.aug-hero');
  const vi=doc.documentElement.lang!=='en';
  const title=titleText();
  const controls=native?[]:[...hero.querySelectorAll(CONTROLS)].filter(el=>!el.closest(BAR)).slice(0,3);
  const chips=controls.map(control=>({control,text:clean(control.selectedOptions?.[0]?.textContent)})).filter(item=>item.text);
  const metadata=native?[]:[...hero.querySelectorAll(META)].slice(0,3).map(el=>clean(el.textContent)).filter(Boolean);
  const signature=JSON.stringify([native,vi,title,chips.map(c=>c.text),metadata]);
  if(bar.dataset.signature===signature&&bar.children.length)return;
  bar.dataset.signature=signature;
  bar.replaceChildren();
  if(!native){
   const heading=doc.createElement('strong');heading.className='av-morph-title';heading.textContent=title;heading.setAttribute('role','heading');heading.setAttribute('aria-level','1');bar.append(heading);
   const rail=doc.createElement('div');rail.className='av-morph-chips';
   for(const chip of chips){
    const b=makeButton(chip.text,()=>{apply(false);const control=chip.control.isConnected?chip.control:hero?.querySelector(CONTROLS);control?.focus({preventScroll:true});});
    b.className='av-morph-chip';rail.append(b);
   }
   for(const text of metadata.filter(t=>!chips.some(c=>c.text===t)).slice(0,Math.max(0,3-chips.length))){
    const span=doc.createElement('span');span.className='av-morph-chip';span.textContent=text;rail.append(span);
   }
   bar.append(rail);
  }
  const expand=makeButton('',()=>{apply(false);hero?.querySelector('select:not([disabled]),button:not([disabled]):not(.av-morph-expand)')?.focus({preventScroll:true});});
  const icon=doc.createElementNS('http://www.w3.org/2000/svg','svg');icon.setAttribute('viewBox','0 0 24 24');icon.setAttribute('aria-hidden','true');icon.setAttribute('focusable','false');
  const path=doc.createElementNS('http://www.w3.org/2000/svg','path');path.setAttribute('d','M6.5 9.5 12 15l5.5-5.5');path.setAttribute('fill','none');path.setAttribute('stroke','currentColor');path.setAttribute('stroke-width','1.65');path.setAttribute('stroke-linecap','round');path.setAttribute('stroke-linejoin','round');icon.append(path);expand.append(icon);
  expand.className='av-morph-expand';expand.setAttribute('aria-label',vi?'Mở rộng Hero':'Expand hero');expand.title=vi?'Mở rộng Hero':'Expand hero';bar.append(expand);
 }
 function chromeTop(){
  if(!hero)return;
  const chrome=root.querySelectorAll('.bes-top-chrome,.bes-top-chrome .brian-nav,.bes-mobile-topbar,.av-news-ticker,.brian-news-ticker');
  let bottom=0;
  for(const node of chrome){const rect=node.getBoundingClientRect();if(rect.width>0&&rect.height>0&&rect.top<180&&rect.bottom>0)bottom=Math.max(bottom,rect.bottom);}
  const value=Math.ceil(bottom+4)+'px';
  if(hero.style.getPropertyValue('--av-morph-top')!==value)hero.style.setProperty('--av-morph-top',value);
 }
 function apply(compact){
  if(!hero||!bar||state.compact===compact)return;
  const node=hero;
  const from=node.getBoundingClientRect().height;
  finishMotion();
  state={compact,travel:0,direction:0};ignoreUntil=Date.now()+(reduced?.matches?50:MORPH_DURATION+100);
  if(compact){
   syncBar();
   if(!hero.matches('.aug-hero')){
    for(const child of hero.children){if(child===bar||child.hasAttribute('inert')||child.matches('[aria-hidden="true"]'))continue;child.setAttribute('inert','');inertChildren.add(child);}
   }
   chromeTop();
  }else restoreChildren();
  hero.dataset.avMorph=compact?'compact':'expanded';
  if(reduced?.matches)return;
  const to=node.getBoundingClientRect().height;
  if(!Number.isFinite(from)||!Number.isFinite(to)||Math.abs(from-to)<1)return;
  // Measure natural end geometry once, then animate only the physical height.
  // Keep flex-basis auto and min/max unconstrained for this short transition.
  motionNode=node;node.dataset.avMorphAnimating='prepare';
  node.style.setProperty('--av-morph-live-height',from+'px');
  void node.offsetHeight;
  node.dataset.avMorphAnimating='running';
  motionEnd=e=>{if(e.target===node&&e.propertyName==='height')finishMotion();};
  node.addEventListener('transitionend',motionEnd);
  node.style.setProperty('--av-morph-live-height',to+'px');
  motionTimer=win.setTimeout(finishMotion,MORPH_DURATION+90);
 }
 function scan(){
  frame=0;if(disposed)return;
  const shell=root.querySelector('.app-shell');
  const next= shell?.querySelector('main#bes-main-content');
  if(!next||excludedRoute(shell.dataset.route)){clearHero();main=null;return;}
  const all=[...next.querySelectorAll(CANDIDATES)].filter(el=>!el.closest(EXCLUDED)&&visible(el)&&(!el.matches('.hero-cms')||el.querySelector('h1,h2')));
  const found=all.find(el=>!all.some(other=>other!==el&&other.contains(el)));
  const nextScreen=found?.dataset.heroScreen||'';
  if(main!==next||hero!==found||screen!==nextScreen){
   clearHero();main=next;
   if(!found)return;
   hero=found;screen=nextScreen;hero.dataset.avMorph='expanded';hero.dataset.avMorphMode=hero.matches('.aug-hero')?'native':'summary';
   bar=doc.createElement('div');bar.className='av-morph-summary';hero.append(bar);syncBar();
  }else if(hero){
   if(!bar?.isConnected){bar=doc.createElement('div');bar.className='av-morph-summary';hero.append(bar);}
   if(!state.compact)return;
   if(!motionNode){syncBar();chromeTop();}
   if(!hero.matches('.aug-hero'))for(const child of hero.children){if(child!==bar&&!child.hasAttribute('inert')&&!child.matches('[aria-hidden="true"]')){child.setAttribute('inert','');inertChildren.add(child);}}
  }
 }
 function schedule(){if(!disposed&&!frame)frame=win.requestAnimationFrame(scan);}
 function scrollContainer(target){
  if(target===doc||target===win||target===doc.documentElement||target===doc.body)return doc.scrollingElement;
  if(!target?.closest||!main?.contains(target))return null;
  for(let el=target;el&&main.contains(el);el=el.parentElement){
   if(el===hero||hero?.contains(el))return null;
   const style=win.getComputedStyle(el);
   if(/auto|scroll/.test(style.overflowY)&&el.scrollHeight>el.clientHeight+2)return el;
  }
  return doc.scrollingElement;
 }
 function validTarget(target){return Boolean(hero&&main&&target?.closest&&main.contains(target)&&!target.closest(EXCLUDED)&&!hero.contains(target));}
 function consume(delta,atTop,source){
  if(!hero||!delta||Date.now()<ignoreUntil)return;
  if(!state.compact&&hero.contains(doc.activeElement))return;
  const now=Date.now();
  if(now-lastGesture>350||gestureSource!==source)state={...state,travel:0,direction:0};
  lastGesture=now;gestureSource=source;
  const next=nextHeroGesture(state,delta,atTop);
  if(next.compact!==state.compact)apply(next.compact);else state=next;
 }
 function wheel(e){
  if(e.ctrlKey||e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!validTarget(e.target))return;
  const scroller=scrollContainer(e.target);if(!scroller)return;
  const scale=e.deltaMode===1?16:e.deltaMode===2?Math.max(1,scroller.clientHeight):1;
  consume(e.deltaY*scale,scroller.scrollTop<=18,'wheel');
 }
 function touchstart(e){touch=validTarget(e.target)&&e.touches.length===1?{y:e.touches[0].clientY,x:e.touches[0].clientX,scroller:scrollContainer(e.target)}:null;}
 function touchmove(e){
  if(!touch||e.touches.length!==1)return;
  const {clientY:y,clientX:x}=e.touches[0],delta=touch.y-y;
  if(Math.abs(delta)>Math.abs(touch.x-x))consume(delta,(touch.scroller?.scrollTop||0)<=18,'touch');
  touch.y=y;touch.x=x;
 }
 function touchend(){touch=null;}
 function scroll(e){
  if(!hero||!main)return;
  const target=e.target===doc?doc.scrollingElement:e.target;
  if(!target||(!main.contains(target)&&target!==doc.scrollingElement)||hero.contains(target)||target.closest?.(EXCLUDED))return;
  const top=target.scrollTop||0,previous=scrollPositions.get(target);
  scrollPositions.set(target,top);
  if(state.compact&&!motionNode&&target===doc.scrollingElement&&!chromeFrame){chromeFrame=win.requestAnimationFrame(()=>{chromeFrame=0;if(state.compact&&!motionNode)chromeTop();});}
  if(previous===undefined||((gestureSource==='wheel'||gestureSource==='touch')&&Date.now()-lastGesture<400))return;
  consume(top-previous,top<=18,'scroll');
 }
 const observer=new win.MutationObserver(records=>{
  if(records.some(r=>{const node=r.target.nodeType===1?r.target:r.target.parentElement;return !node?.closest?.(BAR)&&(r.type==='attributes'||!hero||hero.contains(node)||!hero.isConnected||[...r.addedNodes,...r.removedNodes].some(n=>n.nodeType===1&&(n.matches(CANDIDATES)||n.matches('main,.app-shell')||n.querySelector(CANDIDATES)||n.querySelector('main'))));}))schedule();
 });
 observer.observe(root,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:['data-route','data-hero-screen','data-av-dashboard-size','hidden']});
 const refresh=()=>{schedule();if(state.compact&&!motionNode)chromeTop();};
 doc.addEventListener('wheel',wheel,{capture:true,passive:true});
 doc.addEventListener('touchstart',touchstart,{capture:true,passive:true});
 doc.addEventListener('touchmove',touchmove,{capture:true,passive:true});
 doc.addEventListener('touchend',touchend,true);doc.addEventListener('touchcancel',touchend,true);
 doc.addEventListener('scroll',scroll,{capture:true,passive:true});
 doc.addEventListener('change',refresh,true);win.addEventListener('resize',refresh,{passive:true});
 schedule();
 return()=>{disposed=true;observer.disconnect();if(frame)win.cancelAnimationFrame(frame);clearHero();doc.removeEventListener('wheel',wheel,true);doc.removeEventListener('touchstart',touchstart,true);doc.removeEventListener('touchmove',touchmove,true);doc.removeEventListener('touchend',touchend,true);doc.removeEventListener('touchcancel',touchend,true);doc.removeEventListener('scroll',scroll,true);doc.removeEventListener('change',refresh,true);win.removeEventListener('resize',refresh);};
}
