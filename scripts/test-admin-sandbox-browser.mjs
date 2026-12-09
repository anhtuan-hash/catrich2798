import assert from 'node:assert/strict';
import {chromium} from '@playwright/test';
import {readFile,stat} from 'node:fs/promises';
import {resolve,extname,sep} from 'node:path';
import {PARENT_ORIGINS,SANDBOX_ORIGIN,PROTOCOL_VERSION,READY_EVENT,SEED_EVENT,LOADED_EVENT} from '../src/sandbox/isolation.mjs';

const root=resolve('dist-sandbox');
const config=JSON.parse(await readFile('vercel.json','utf8'));
const csp=config.headers.flatMap(r=>r.headers).find(h=>h.key==='Content-Security-Policy').value;
const parent=PARENT_ORIGINS[0];
const nonce='12345678-1234-1234-1234-123456789012';
const workspace=(kind,name)=>({id:'fixture-'+name,status:'active',semester:'Học kỳ I',classProfile:{className:name,schoolYear:'2026-2027',classType:kind,adviserName:'Simulation'},students:[{id:'fixture-1',fullName:'Học sinh thử nghiệm',active:true}],settings:{privacyMode:'device-only'},learningGradebook:{subjects:{}},attendance:{},conductRecords:[]});
const seed={version:1,homeroom:[workspace('homeroom','12.6')],gradebook:['11.3','11.4','12.3','12.6'].map(n=>workspace('subject',n))};
const parentHtml='<!doctype html><meta charset="utf-8"><script>window.events=[];window.addEventListener("message",e=>{const f=document.querySelector("iframe");if(e.origin!=='+JSON.stringify(SANDBOX_ORIGIN)+'||e.source!==f?.contentWindow)return;window.events.push(e.data.type);if(e.data.type==='+JSON.stringify(READY_EVENT)+')e.source.postMessage('+JSON.stringify({type:SEED_EVENT,protocol:PROTOCOL_VERSION,nonce,seed})+','+JSON.stringify(SANDBOX_ORIGIN)+');});</script><iframe style="width:100%;height:95vh" sandbox="allow-scripts allow-same-origin allow-downloads" src="'+SANDBOX_ORIGIN+'/?session='+nonce+'"></iframe>';
const mime={'.js':'text/javascript','.mjs':'text/javascript','.css':'text/css','.html':'text/html','.json':'application/json','.svg':'image/svg+xml','.png':'image/png','.webp':'image/webp','.jpg':'image/jpeg','.woff2':'font/woff2'};
const browser=await chromium.launch({headless:true,args:['--no-sandbox']});
try{
 const ctx=await browser.newContext({viewport:{width:1440,height:1000},serviceWorkers:'block'});
 const unexpected=[],writeRequests=[];
 await ctx.route('**/*',async route=>{
   const req=route.request(),url=new URL(req.url());
   if(!['GET','HEAD'].includes(req.method())){writeRequests.push(req.method()+' '+url.origin+url.pathname);return route.abort();}
   if(url.origin===parent&&req.isNavigationRequest()&&url.pathname==='/sandbox-test-host')return route.fulfill({contentType:'text/html',body:parentHtml});
   if(url.origin!==SANDBOX_ORIGIN){unexpected.push(url.origin+url.pathname);return route.abort();}
   const target=resolve(root,'.'+(url.pathname==='/'?'/index.html':decodeURIComponent(url.pathname)));
   if(!target.startsWith(root+sep))return route.abort();
   try{if(!(await stat(target)).isFile())return route.abort();
      return route.fulfill({status:200,headers:{'content-security-policy':csp,'content-type':mime[extname(target)]||'application/octet-stream'},body:await readFile(target)});
   }catch{return route.fulfill({status:404,body:'Not found'});}
 });
 const page=await ctx.newPage();const errors=[];
 page.on('pageerror',e=>{errors.push(String(e));console.log('PAGE ERROR',String(e));});
 page.on('console',m=>{if(['error','warning'].includes(m.type()))console.log('BROWSER',m.type(),m.text().slice(0,600));});
 page.on('requestfailed',req=>{if(req.url().startsWith(SANDBOX_ORIGIN))console.log('FAILED STATIC REQUEST',req.url(),req.failure()?.errorText);});
 await page.goto(parent+'/sandbox-test-host');
 try{await page.waitForFunction(type=>window.events.includes(type),LOADED_EVENT,{timeout:25000});}catch(error){console.log('Parent events:',await page.evaluate(()=>window.events));for(const f of page.frames()){console.log('FRAME',f.url(),await f.locator('body').innerText({timeout:3000}).catch(()=>'(unavailable)'));}throw error;}
 const frame=page.frames().find(f=>f.url().startsWith(SANDBOX_ORIGIN));
 assert.ok(frame,'Isolated frame mounted');
 await frame.locator('.app-shell').waitFor({timeout:20000});
 const state=await frame.evaluate(()=>{
   const read=(key)=>JSON.parse(localStorage.getItem(key)||'null');
   return {user:read('bes-offline-demo-user-v943'),gradeKeys:Object.keys(localStorage).filter(k=>k.startsWith('bes-gradebook-workspace-v1:')),homeroomKeys:Object.keys(localStorage).filter(k=>k.startsWith('bes-homeroom-workspace-v1:')),indexedDBDisabled:typeof indexedDB==='undefined',cacheDisabled:typeof caches==='undefined'};
 });
 assert.equal(state.user?.sandbox,true);
 assert.equal(state.user?.role,'admin');
 assert.equal(state.gradeKeys.length,4);
 assert.ok(state.homeroomKeys.some(k=>k.endsWith('fixture-12.6')));
 assert.ok(state.indexedDBDisabled&&state.cacheDisabled);
 const blocked=await frame.evaluate(async origin=>{
   const attempts=[['https://esl-brian.vercel.app/api/teacher-accounts','POST'],[origin+'/api/teacher-accounts','POST'],['https://xpkbgqdlfonsinriggmj.supabase.co/rest/v1/profiles','GET']];
   return Promise.all(attempts.map(async([url,method])=>{try{await fetch(url,{method});return false}catch{return true}}));
 },SANDBOX_ORIGIN);
 assert.deepEqual(blocked,[true,true,true]);
 await frame.evaluate(()=>{location.hash='#/admin'});
 const card=frame.locator('.admin-user-card').filter({hasText:'Giáo viên mô phỏng'}).first();
 await card.waitFor({timeout:25000});
 await card.getByRole('button',{name:/Đặt quản trị|Make admin/}).click();
 await card.getByRole('button',{name:/Hạ quyền|Make teacher/}).waitFor({timeout:10000});
 const updated=await frame.evaluate(()=>JSON.parse(localStorage.getItem('av-sandbox-admin-users-v1')||'[]').find(x=>x.id==='sandbox-teacher-1')?.role);
 assert.equal(updated,'admin');
 // Reset by destroying the iframe and requesting the initial synthetic snapshot again.
 await page.reload();
 await page.waitForFunction(type=>window.events.includes(type),LOADED_EVENT,{timeout:45000});
 const fresh=page.frames().find(f=>f.url().startsWith(SANDBOX_ORIGIN));
 await fresh.evaluate(()=>{location.hash='#/admin'});
 await fresh.locator('.admin-user-card').filter({hasText:'Giáo viên mô phỏng'}).first().waitFor({timeout:25000});
 const reset=await fresh.evaluate(()=>JSON.parse(localStorage.getItem('av-sandbox-admin-users-v1')||'[]').find(x=>x.id==='sandbox-teacher-1')?.role);
 assert.equal(reset,'teacher');
 assert.deepEqual(writeRequests,[],'No outgoing mutation request');
 assert.equal(errors.length,0,'No uncaught browser errors');
 console.log('PASS: actual compiled app mounted, one homeroom and four gradebooks seeded, admin role mutation and reset, no outbound write requests.');
 console.log('Blocked external GET requests:',unexpected.length,'Browser errors:',errors.length);
 await ctx.close();
}finally{await browser.close();}
