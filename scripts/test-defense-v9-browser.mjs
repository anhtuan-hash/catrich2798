import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {readFile} from 'node:fs/promises';
import {chromium} from '@playwright/test';
const root='http://127.0.0.1:4195/';
const server=spawn('python3',['-m','http.server','4195','--bind','127.0.0.1'],{stdio:'ignore'});
let browser;
try {
 for(let i=0;i<40;i++){try{if((await fetch(root+'tests/fixtures/defense-v9.html')).ok)break;}catch{}await new Promise(r=>setTimeout(r,250));}
 browser=await chromium.launch({headless:true,args:['--no-sandbox']});
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},acceptDownloads:true});
 const page=await ctx.newPage(), errors=[], external=[];
 page.on('pageerror',e=>errors.push(String(e)));page.on('request',r=>{if(!r.url().startsWith(root))external.push(r.url());});
 const open=async(q='')=>{await page.goto(root+'tests/fixtures/defense-v9.html'+q);await page.locator('.def-metrics').waitFor();};
 const scope=page.locator('[data-def-scope]');
 await open();assert.deepEqual(await page.locator('.def-metrics strong').allTextContents(),['458','224','51,53%','67,47%']);
 assert.equal(await page.locator('tbody tr').count(),18);assert.equal(await page.locator('.def-bar').count(),5);
 await scope.selectOption('Khối 10');assert.equal(await page.locator('.def-metrics strong').first().innerText(),'315');assert.equal(await page.locator('tbody tr').count(),12);
 await scope.selectOption('Khối 11');assert.equal(await page.locator('.def-metrics strong').first().innerText(),'143');assert.equal(await page.locator('tbody tr').count(),6);
 assert.deepEqual(await page.locator('.def-val strong').allTextContents(),['166','34','76','182']);
 for(const kind of ['csv','json','html']){
  const [d]=await Promise.all([page.waitForEvent('download'),page.locator('[data-def-download="'+kind+'"]').click()]);const text=await readFile(await d.path(),'utf8');
  assert.match(d.suggestedFilename(),/MO_PHONG/);assert.ok(!text.includes('PILOT-001'));
  if(kind==='csv'){assert.equal(text.split('\r\n').length,22);assert.match(text,/"Toàn bộ 18 lớp","458"/);}
  if(kind==='json'){const j=JSON.parse(text);assert.equal(j.source,'MO_PHONG');assert.equal(j.pilot.n,458);assert.equal(j.classes.length,18);}
  if(kind==='html'){assert.ok(!text.includes('<script'));assert.match(text,/MÔ PHỎNG/);assert.match(text,/309\/458/);}
 }
 await scope.selectOption('Toàn bộ 18 lớp');await page.screenshot({path:'qa-defense-desktop.png',fullPage:true});
 for(const [width,t] of [[390,'dark'],[768,'light']]){await page.setViewportSize({width,height:844});await open('?'+t);assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.ok(await page.locator('.def-scroll').evaluate(x=>x.scrollWidth>x.clientWidth));await page.screenshot({path:'qa-defense-'+width+'.png',fullPage:true});}
 await page.evaluate(()=>window.dispose());assert.equal(await page.locator('.ew-defense').count(),0);
 assert.deepEqual(errors,[]);assert.deepEqual(external,[]);
 console.log('PASS: 12 checks (metrics, class/week, grades 10/11, VAL independent, CSV/JSON/HTML download, mobile/tablet, dispose, no external requests or errors).');
}finally{await browser?.close();server.kill('SIGTERM');}
