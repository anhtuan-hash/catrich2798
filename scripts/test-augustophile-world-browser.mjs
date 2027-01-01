import {chromium} from 'playwright';
import assert from 'node:assert/strict';
import {mkdirSync} from 'node:fs';
import {join} from 'node:path';
const output=process.env.AW_QA_OUTPUT||'reports/augustophile-world';mkdirSync(output,{recursive:true});
const base=process.env.AW_QA_BASE_URL||'http://127.0.0.1:4173';
const browser=await chromium.launch({executablePath:process.env.BES_CHROMIUM_EXECUTABLE||undefined,headless:true,args:['--no-sandbox','--disable-dev-shm-usage','--disable-webgl']});
try{
 const page=await browser.newPage({viewport:{width:1586,height:992},reducedMotion:'reduce'}),errors=[];
 page.on('pageerror',err=>errors.push(err.message));await page.route('**/*',route=>route.request().url().startsWith(base+'/')?route.continue():route.abort());
 await page.addInitScript(()=>localStorage.setItem('av-hub-weather-v1:hue',JSON.stringify({city:'hue',temp:25,at:Date.now()})));
 const url=base+'/tests/fixtures/augustophile-world-local.html',btn=name=>page.getByRole('button',{name,exact:true}),shot=name=>page.locator('.aw-world').screenshot({path:join(output,name+'.png')});
 const state=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('augustophile-world-v1:local-world-qa')));
 await page.goto(url);await page.locator('.aw-world').waitFor({timeout:60000});await page.locator('.aw-art').evaluate(e=>e.decode());
 assert.equal(await page.locator('.aw-progress').innerText(),'3/5 nhiệm vụ');await shot('world-desktop');
 await btn('Ban đêm').click();assert.equal(await page.locator('.aw-world').getAttribute('data-world-night'),'true');await shot('world-night');await btn('Ban ngày').click();
 // Four places update the actual image camera and award separate visit stamps.
 await btn('Dạo vườn').click();const transform=await page.locator('.aw-art').getAttribute('style');assert(transform.includes('150%'));const initialWidth=await page.locator('.aw-art').evaluate(e=>e.getBoundingClientRect().width);assert(initialWidth>1586);
 await btn('Điểm tiếp theo').click();assert.notEqual(await page.locator('.aw-art').getAttribute('style'),transform);
 await btn('Thủy tạ').click();await btn('Hồ sen').click();assert.equal((await state()).visits.length,4);await shot('world-stroll');await btn('Về khám phá').click();
 // Character exists as a separate image sprite; direct click and 4 action states.
 await btn('Chăm sóc').click();await page.locator('.aw-cat-sprite img').evaluate(e=>e.decode());await btn('Vuốt ve mèo trực tiếp').click();assert.equal(await page.locator('.aw-companion-stage').getAttribute('data-cat-action'),'pet');assert.equal(await page.locator('.aw-cat-hearts').count(),1);
 await btn('Cho mèo ăn').click();assert.equal(await page.locator('.aw-cat-food').count(),1);assert.equal((await state()).cat.fullness,90);
 await btn('Chơi cùng').click();assert.equal(await page.locator('.aw-cat-toy').count(),1);assert.equal((await state()).cat.plays,1);await shot('world-cat-play');
 await btn('Nghỉ ngơi').click();assert.equal(await page.locator('.aw-cat-sleep').count(),1);assert.equal((await state()).cat.energy,100);assert(await btn('Nghỉ ngơi').isDisabled());await shot('world-cat');
 await page.reload();await btn('Bạn đồng hành').click();assert.equal((await state()).pets,1);assert.equal((await state()).cat.meals,1);
 // Three independent plots; visual sprite changes with growth, harvest and persist.
 await btn('Khu vườn').click();assert.equal(await page.locator('.aw-plot').count(),3);await btn('Trồng sen').click();
 assert.equal(await page.locator('.aw-plant-art[data-kind=lotus]').getAttribute('data-stage'),'0');assert(await btn('Thu hoạch').isDisabled());
 let priorWidth=0;for(let i=1;i<=3;i++){await btn('Tưới nước').click();const width=await page.locator('.aw-plant-art[data-kind=lotus]').evaluate(e=>e.getBoundingClientRect().width);assert(width>priorWidth);priorWidth=width;assert.equal(await page.locator('.aw-plant-art[data-kind=lotus]').getAttribute('data-stage'),String(i));}
 await shot('world-garden');await btn('Thu hoạch').click();assert.equal((await state()).harvest.lotus,1);assert.equal(await page.locator('.aw-plant-art[data-kind=lotus]').count(),0);
 await page.getByRole('button',{name:'Chậu 2: Trống',exact:true}).click();await btn('Trồng trúc').click();await btn('Tưới nước').click();assert.equal((await state()).plots[1].stage,1);
 await page.reload();await btn('Khu vườn').click();assert.equal(await page.locator('.aw-plant-art[data-kind=bamboo]').getAttribute('data-stage'),'1');
 await btn('Mở Garden Builder').click();await page.locator('.bk-builder').waitFor({timeout:30000});assert.equal(await page.locator('.bk-garden').getAttribute('data-view'),'builder');await page.locator('[data-act="builder-cancel"]').click();await btn('Về Augustophile World').click();
 // Koi feeding remains the original working engine.
 await btn('Cho cá ăn').click();await page.locator('.bk-garden[data-renderer]').waitFor({timeout:30000});assert.equal(await page.locator('.bk-garden').getAttribute('data-mode'),'feed');await page.locator('.bk-effects').click({position:{x:500,y:300}});await page.waitForTimeout(900);assert((await page.evaluate(()=>JSON.parse(localStorage.getItem('brian-koi-garden-v1:local-world-qa')).fed))>=1);await btn('Về Augustophile World').click();
 // Relaxation real timer with pause and one completed-session award.
 await btn('Thư giãn').click();await page.clock.install();await btn('Bắt đầu').click();await page.clock.fastForward(5000);assert((await page.locator('.aw-breathe strong').innerText()).startsWith('0:'));await btn('Tạm dừng').click();const paused=await page.locator('.aw-breathe strong').innerText();await page.clock.fastForward(5000);assert.equal(await page.locator('.aw-breathe strong').innerText(),paused);await btn('Bắt đầu').click();await page.clock.fastForward(60000);assert.equal(await page.locator('.aw-breathe strong').innerText(),'0:00');assert.equal((await state()).relaxation,1);await shot('world-relax');await btn('Thiền bên hồ cá').click();await page.locator('.bk-garden[data-zen=true]').waitFor();await page.locator('[data-act="exit-zen"]').click();await btn('Về Augustophile World').click();
 await page.goto(url+'?complete');await btn('Bộ sưu tập').click();assert.equal(await page.locator('.aw-collect-item[data-unlocked=true]').count(),5);await btn('Treo đèn lồng').click();assert.equal(await page.locator('.aw-hanging-lantern').count(),1);assert.equal((await state()).ornament,true);await shot('world-collection');
 await page.goto(url);assert.equal(await page.locator('.aw-hanging-lantern').count(),1);await btn('Bộ sưu tập').click();await btn('Cất đèn lồng').click();assert.equal(await page.locator('.aw-hanging-lantern').count(),0);
 console.log('PASS: camera, four visits, animated character, companion stats, three pots, growth/harvest, real pond, builder, timer and collectible lantern persistence');
 await page.setViewportSize({width:390,height:844});await page.goto(url);await page.locator('.aw-art').evaluate(e=>e.decode());await shot('world-mobile');
 for(const view of ['Bạn đồng hành','Khu vườn','Bộ sưu tập','Thư giãn']){await btn(view).click();assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));await shot('mobile-'+view.replaceAll(' ','-'))}
 await page.emulateMedia({reducedMotion:'no-preference'});await page.goto(url);await btn('Bạn đồng hành').click();await btn('Vuốt ve mèo trực tiếp').click();assert.equal(await page.locator('.aw-cat-sprite img').evaluate(e=>getComputedStyle(e).animationName),'aw-cat-pet');await page.emulateMedia({reducedMotion:'reduce'});await page.goto(url+'?denied');assert.equal(await page.locator('.aw-world').count(),0);
 await page.setViewportSize({width:1440,height:900});await page.goto(url+'?dashboard');await page.locator('.aw-world').waitFor({timeout:60000});await page.locator('.aw-art').evaluate(e=>e.decode());await page.locator('.aw-world').scrollIntoViewIfNeeded();await page.waitForTimeout(1200);await page.screenshot({path:join(output,'world-dashboard.png'),fullPage:true});
 assert.equal(await page.locator('.aw-world').count(),1);assert.equal(await page.locator('.dnh').count(),1);assert(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth+2));assert.deepEqual(errors,[]);console.log('PASS: mobile every view, permission guard, Dashboard, zero JS errors');
}finally{await browser.close()}
