import {test,expect} from '@playwright/test';
const path='/tests/fixtures/fluid-motion.html';
test.beforeEach(async({page})=>{await page.route('**/*',route=>{const u=new URL(route.request().url());return u.hostname==='127.0.0.1'?route.continue():route.abort();});});
for(const variant of ['summary','native']){
test(variant+' reversible motion, persistent controls and header geometry',async({page},info)=>{
 await page.goto(path+'?variant='+variant);
 const toggle=page.locator('.av-morph-expand'),hero=page.locator('[data-av-morph]'),header=page.locator('.bes-top-chrome');
 await expect(toggle).toBeVisible();await expect(header).toHaveAttribute('data-av-header-pinned','true');
 await page.locator('#fixture-select').selectOption('12.3');await page.evaluate(()=>window.originalSelect=document.querySelector('#fixture-select'));
 const headerTop=(await header.boundingBox()).y;const initial=(await hero.boundingBox()).height;
 await toggle.click();await expect(hero).toHaveAttribute('data-av-morph','compact');await page.waitForFunction(({initial})=>{const el=document.querySelector('[data-av-morph]');return el?.dataset.avMorphAnimating==='true'&&el.getBoundingClientRect().height<initial-2;},{initial},{timeout:400});const during=(await hero.boundingBox()).height;expect(during).toBeLessThan(initial);await toggle.click();await expect(hero).toHaveAttribute('data-av-morph','expanded');await expect(hero).not.toHaveAttribute('data-av-morph-animating','true');expect(Math.abs((await hero.boundingBox()).height-initial)).toBeLessThan(3);
 expect(await page.evaluate(()=>window.originalSelect===document.querySelector('#fixture-select')&&window.originalSelect.value==='12.3')).toBe(true);
 // Record idle browser cadence first; distinguish CI rendering limits from motion cost. The idle result does not waive the 60 FPS acceptance target.
 const idle=await page.evaluate(()=>new Promise(resolve=>{const gaps=[];let last=null;function tick(t){if(last!==null)gaps.push(t-last);last=t;if(gaps.length<30)requestAnimationFrame(tick);else{gaps.sort((a,b)=>a-b);resolve({p95FrameMs:gaps[Math.floor(gaps.length*.95)],maxFrameMs:gaps.at(-1)});}}requestAnimationFrame(tick);}));
 // Collect frame gaps separately from layout assertions; no per-frame DOM measurements in the sample.
 await page.evaluate(()=>{window.motionSample={gaps:[],last:null,active:true,longTasks:[]};const s=window.motionSample;const frame=t=>{if(!s.active)return;if(s.last!==null)s.gaps.push(t-s.last);s.last=t;requestAnimationFrame(frame)};requestAnimationFrame(frame);if(PerformanceObserver.supportedEntryTypes?.includes('longtask')){s.observer=new PerformanceObserver(list=>s.longTasks.push(...list.getEntries().map(e=>e.duration)));s.observer.observe({entryTypes:['longtask']});}});
 const cycles=info.project.name.startsWith('desktop')?20:3;
 for(let i=0;i<cycles;i++){await toggle.click();await expect(hero).toHaveAttribute('data-av-morph','compact');await expect(hero).not.toHaveAttribute('data-av-morph-animating','true');expect(Math.abs((await header.boundingBox()).y-headerTop)).toBeLessThanOrEqual(1);await toggle.click();await expect(hero).toHaveAttribute('data-av-morph','expanded');await expect(hero).not.toHaveAttribute('data-av-morph-animating','true');}
 const metrics=await page.evaluate(()=>{const s=window.motionSample;s.active=false;s.observer?.disconnect();const a=s.gaps.slice().sort((x,y)=>x-y);return {frames:a.length,p95FrameMs:a[Math.floor(a.length*.95)],maxFrameMs:a.at(-1),gapsOver34ms:a.filter(x=>x>34).length,longTasks:s.longTasks};});
 console.log(JSON.stringify({project:info.project.name,variant,cycles,idle,metrics}));expect(metrics.frames).toBeGreaterThan(20);
 await page.evaluate(()=>window.scrollTo(0,document.scrollingElement.scrollHeight));expect(Math.abs((await header.boundingBox()).y-headerTop)).toBeLessThanOrEqual(1);
});
}
test('footer requires distinct gestures and retains fixed header',async({page})=>{
 await page.goto(path);const footer=page.locator('.av-smart-footer'),header=page.locator('.bes-top-chrome'),button=page.locator('.av-footer-reveal');await expect(header).toHaveAttribute('data-av-header-pinned','true');const y=(await header.boundingBox()).y;await page.evaluate(()=>window.scrollTo(0,document.scrollingElement.scrollHeight));
 await footer.dispatchEvent('wheel',{deltaY:60,bubbles:true});await expect(footer).toHaveAttribute('data-footer-stage','1');await footer.dispatchEvent('wheel',{deltaY:200,bubbles:true});await page.waitForTimeout(500);await expect(footer).toHaveAttribute('data-footer-stage','1');
 await footer.dispatchEvent('wheel',{deltaY:60,bubbles:true});await expect(footer).toHaveAttribute('data-footer-stage','2');await expect(footer).not.toHaveAttribute('data-av-footer-animating','true');expect(Math.abs((await header.boundingBox()).y-y)).toBeLessThanOrEqual(1);await expect(button).toHaveAttribute('aria-expanded','true');await button.click();await expect(footer).toHaveAttribute('data-footer-stage','0');await expect(footer).not.toHaveAttribute('data-av-footer-animating','true');expect(Math.abs((await header.boundingBox()).y-y)).toBeLessThanOrEqual(1);
});
test('reduced motion completes without geometry animation',async({page})=>{await page.emulateMedia({reducedMotion:'reduce'});await page.goto(path);await page.locator('.av-morph-expand').click();await expect(page.locator('[data-av-morph]')).toHaveAttribute('data-av-morph','compact');await expect(page.locator('[data-av-morph]')).not.toHaveAttribute('data-av-morph-animating','true');});
