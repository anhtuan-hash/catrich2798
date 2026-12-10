import {test,expect} from '@playwright/test';
// Measure exclusively inside the browser. No locator polling, screenshots,
// remote commands, or trace snapshot capture during the measurement interval.
test.use({trace:'off',screenshot:'off',video:'off'});
test.beforeEach(async({page})=>{await page.route('**/*',r=>new URL(r.request().url()).hostname==='127.0.0.1'?r.continue():r.abort());});
for(const variant of ['summary','native']){
 test('isolated active-frame performance '+variant,async({page},info)=>{
  await page.goto('/tests/fixtures/fluid-motion.html?variant='+variant);
  await expect(page.locator('.av-morph-expand')).toBeVisible();
  await expect(page.locator('.bes-top-chrome')).toHaveAttribute('data-av-header-pinned','true');
  const cycles=info.project.name.startsWith('desktop')?20:3;
  const result=await page.evaluate(async({cycles})=>{
   const hero=document.querySelector('[data-av-morph]'),button=hero.querySelector('.av-morph-expand');
   const idle=[],active=[],longTasks=[];let last=null,frame=0,measuring=false,stopped=false;
   const raf=()=>new Promise(resolve=>requestAnimationFrame(resolve));
   for(let i=0;i<36;i++){const now=await raf();if(last!==null)idle.push(now-last);last=now;}
   last=null;
   const sample=t=>{if(stopped)return;if(measuring&&last!==null)active.push(t-last);last=t;frame=requestAnimationFrame(sample);};
   const supportsLongTasks=typeof PerformanceObserver!=='undefined'&&PerformanceObserver.supportedEntryTypes?.includes('longtask');
   const observer=supportsLongTasks?new PerformanceObserver(list=>{if(measuring)longTasks.push(...list.getEntries().map(e=>e.duration));}):null;
   observer?.observe({entryTypes:['longtask']});
   function transition(target){
    return new Promise((resolve,reject)=>{
     let timer;const start=performance.now();const finish=(error)=>{clearTimeout(timer);watch.disconnect();measuring=false;error?reject(error):resolve(performance.now()-start);};
     const watch=new MutationObserver(()=>{if(hero.dataset.avMorph===target&&!hero.hasAttribute('data-av-morph-animating'))finish();});
     watch.observe(hero,{attributes:true,attributeFilter:['data-av-morph','data-av-morph-animating']});
     timer=setTimeout(()=>finish(new Error('Motion did not finish: '+target)),2500);
     last=null;measuring=true;button.click();
     if(hero.dataset.avMorph===target&&!hero.hasAttribute('data-av-morph-animating'))finish(new Error('Missing animated transition: '+target));
    });
   }
   const durations=[];
   frame=requestAnimationFrame(sample);
   try{for(let i=0;i<cycles;i++){durations.push(await transition('compact'));await raf();durations.push(await transition('expanded'));await raf();}}
   finally{stopped=true;cancelAnimationFrame(frame);observer?.disconnect();}
   const stats=a=>{const sorted=a.slice().sort((a,b)=>a-b);return {count:a.length,p95:sorted[Math.floor(a.length*.95)]??null,max:sorted.at(-1)??null,over34:a.filter(x=>x>34).length};};
   return {cycles,idle:stats(idle),active:stats(active),durations:stats(durations),longTasks,supportsLongTasks:Boolean(supportsLongTasks)};
  },{cycles});
  console.log(JSON.stringify({project:info.project.name,variant,isolatedMotion:result}));
  expect(result.active.count).toBeGreaterThan(cycles*10);
  // A deliberately conservative hard ceiling for 60 Hz fixture environments.
  // Do not accept a slow active run merely because the functional tests pass.
  expect(result.active.p95,'active p95 frame gap (ms)').toBeLessThanOrEqual(25);
  expect(result.active.over34/result.active.count,'fraction of frames over 34 ms').toBeLessThanOrEqual(.02);
  if(result.supportsLongTasks)expect(result.longTasks.filter(x=>x>50)).toHaveLength(0);
 });
}
