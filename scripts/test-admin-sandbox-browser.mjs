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
const seed={presentation:{brian_global_font_settings:[{id:true,font_preset:'be-vietnam-pro',region_fonts:{navigation:'inter',fontSizes:{newswire:14}},updated_at:'2026-12-09T00:00:00Z'}],brian_global_display_settings:[{id:true,show_action_dock:false,show_newswire:true}],gradebook_hero_public:[{id:'gradebook',published_config:{descriptionVi:'Synthetic presentation fixture'},updated_at:'2026-12-09T00:00:00Z'}]},version:1,homeroom:[workspace('homeroom','12.6')],gradebook:['11.3','11.4','12.3','12.6'].map(n=>workspace('subject',n))};
seed.presentation.lesson_check_activities=Array.from({length:141},(_,i)=>({id:'00000000-0000-4000-8000-'+String(i+1).padStart(12,'0'),title:'Sandbox activity '+String(i+1).padStart(3,'0'),grade:11,unit_no:1,activity_type:'quiz',focus_area:'vocabulary',book_key:'global-success',source_host:'arcade.padlet.com',embed_kind:'url',has_access:true,updated_at:'2026-12-09T00:00:00Z'}));
seed.presentation.lesson_check_activity_content=seed.presentation.lesson_check_activities.map(a=>({activity_id:a.id,embed_kind:'url',embed_code:'https://arcade.padlet.com/fixture'}));
const scheduleTime=new Date();scheduleTime.setHours(10,0,0,0);
seed.presentation.work_hub_items=[{id:'ttcm-fixture',title:'Sandbox TTCM notice',description:'Synthetic communication',item_type:'ttcm_announcement',status:'completed',priority:'normal',source_module:'ttcm',created_by:'offline-demo-admin',owner_id:'offline-demo-admin',assignee_ids:['offline-demo-admin'],attachments:[],metadata:{ttcm:true,ttcm_kind:'announcement'},created_at:scheduleTime.toISOString()},{id:'schedule-fixture',title:'Sandbox schedule fixture',item_type:'task',status:'assigned',priority:'normal',source_module:'work-schedule-import-v1168',created_by:'offline-demo-admin',owner_id:'offline-demo-admin',assignee_ids:['offline-demo-admin'],metadata:{schedule_event:true,schedule_start_at:scheduleTime.toISOString()},due_at:scheduleTime.toISOString(),created_at:scheduleTime.toISOString()}];
seed.presentation.assessment_items=Array.from({length:2539},(_,i)=>({id:'bank-'+i,owner_id:'offline-demo-admin',status:'approved',question_type:'mcq',stem:'Sandbox question '+String(i+1).padStart(4,'0'),options:['A','B','C','D'],correct_answer:'A',skill:'Grammar',cefr:'B2',created_at:scheduleTime.toISOString(),updated_at:scheduleTime.toISOString()}));
const period=String(scheduleTime.getFullYear())+'-'+String(scheduleTime.getMonth()+1).padStart(2,'0')+'-01';
seed.presentation.department_team_workspaces=[{owner_id:'offline-demo-admin',payload:{version:2,activeDepartmentId:'fixture-dept',departments:[{id:'fixture-dept',name:'Tổ thử nghiệm',shortName:'Fixture',headAccountId:'offline-demo-admin',members:[{id:'member-fixture',teacherAccountId:'offline-demo-admin',role:'head',teachingClasses:['12.6']},{id:'teacher-member',teacherAccountId:'sandbox-teacher-1',role:'teacher',teachingClasses:['11.3']}]}]}}];
seed.presentation.report_directory=[{id:'offline-demo-admin',full_name:'Simulation',role:'admin',approved:true},{id:'sandbox-teacher-1',full_name:'Giáo viên mô phỏng',role:'teacher',approved:true}];
seed.presentation.department_monthly_reports=[{id:'fixture-monthly',department_head_id:'offline-demo-admin',department_id:'fixture-dept',teacher_id:'sandbox-teacher-1',report_month:period,school_year:'2026-2027',status:'submitted',payload:{}}];
seed.presentation.bes_learning_report_tasks=[{id:'fixture-learning',head_id:'offline-demo-admin',department_id:'fixture-dept',teacher_id:'sandbox-teacher-1',report_kind:'gifted',period,status:'draft',payload:{},due_at:new Date(scheduleTime.getTime()+86400000).toISOString()}];
const parentHtml='<!doctype html><meta charset="utf-8"><script>window.events=[];window.addEventListener("message",e=>{const f=document.querySelector("iframe");if(e.origin!=='+JSON.stringify(SANDBOX_ORIGIN)+'||e.source!==f?.contentWindow)return;window.events.push(e.data.type);if(e.data.type==='+JSON.stringify(READY_EVENT)+')e.source.postMessage('+JSON.stringify({type:SEED_EVENT,protocol:PROTOCOL_VERSION,nonce,seed})+','+JSON.stringify(SANDBOX_ORIGIN)+');});</script><iframe style="width:100%;height:95vh" sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-forms" src="'+SANDBOX_ORIGIN+'/?session='+nonce+'"></iframe>';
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
 await frame.waitForFunction(()=>document.documentElement.dataset.globalFont==='be-vietnam-pro'&&document.documentElement.dataset.fontRegionNavigation==='inter');
 assert.equal(await frame.evaluate(()=>document.documentElement.style.getPropertyValue('--bes-font-size-newswire')),'14px');
 const blocked=await frame.evaluate(async origin=>{
   const attempts=[['https://esl-brian.vercel.app/api/teacher-accounts','POST'],[origin+'/api/teacher-accounts','POST'],['https://xpkbgqdlfonsinriggmj.supabase.co/rest/v1/profiles','GET']];
   return Promise.all(attempts.map(async([url,method])=>{try{await fetch(url,{method});return false}catch{return true}}));
 },SANDBOX_ORIGIN);
 assert.deepEqual(blocked,[true,true,true]);
 await frame.evaluate(()=>{location.hash='#/tool/lesson-check-studio'});
 await frame.getByText('Sandbox activity 001',{exact:true}).first().waitFor({timeout:25000});
 const duplicate=frame.getByRole('button',{name:/^Nhân bản$|^Duplicate$/}).first();
 if(await duplicate.count()&&await duplicate.isVisible()) {await duplicate.click();await frame.getByText(/Sandbox activity.*Bản sao|Sandbox activity.*Copy/).first().waitFor({timeout:15000});}
 await frame.evaluate(()=>{location.hash='#/work-hub'});
 await frame.locator('.ttcm-reader-card').filter({hasText:'Sandbox TTCM notice'}).first().waitFor({timeout:25000});
 await frame.getByRole('button',{name:'Tạo nội dung',exact:true}).click();
 const compose=frame.locator('form.ttcm-m3-compose');
 await compose.getByPlaceholder('Nhập tiêu đề ngắn gọn').fill('Sandbox attachment fixture');
 await compose.getByPlaceholder('Mô tả nội dung, yêu cầu hoặc hướng dẫn cần thiết').fill('Local-only file test');
 await compose.locator('input[type=file]').setInputFiles({name:'fixture.txt',mimeType:'text/plain',buffer:Buffer.from('Synthetic sandbox file')});
 await compose.getByRole('button',{name:'Gửi đến người nhận'}).click();
 await frame.locator('.ttcm-reader-card').filter({hasText:'Sandbox attachment fixture'}).first().waitFor({timeout:20000});
 assert.equal(await frame.evaluate(()=>JSON.parse(localStorage.getItem('bes-ttcm-feed-v1:offline-demo-admin')||'[]').find(x=>x.title==='Sandbox attachment fixture')?.attachments?.[0]?.provider),'sandbox-local');

 await frame.locator('.ttcm-m3-workspace-tabs').getByRole('button',{name:'Lịch làm việc'}).click();
 await frame.getByText('Sandbox schedule fixture',{exact:true}).first().waitFor({timeout:25000});
 await frame.evaluate(()=>{location.hash='#/assessment-core'});
 await frame.getByText(/trong 2[.,]539 câu hỏi/).first().waitFor({timeout:25000});
 await frame.evaluate(()=>{location.hash='#/tool/brian-team'});
 await frame.getByRole('button',{name:'Tổng hợp tổ',exact:true}).click({timeout:25000});
 await frame.locator('.mr-manager-head p').filter({hasText:'Tổ thử nghiệm'}).waitFor({timeout:25000});
 await frame.getByRole('button',{name:'Bồi dưỡng & Phụ đạo',exact:true}).click();
 await frame.locator('.btp-specialist-portal').waitFor({timeout:15000});
 await frame.evaluate(()=>{location.hash='#/settings'});
 const openPermissions=async f=>{
   const tile=f.getByRole('button',{name:/^Phân quyền|^Permissions/}).first();
   await tile.click({timeout:25000});
   await f.locator('.stm').waitFor({timeout:15000});
 };
 await openPermissions(frame);
 await frame.locator('.stm-directory-list button').filter({hasText:'Giáo viên mô phỏng'}).first().click();
 page.on('dialog',d=>d.accept());
 await frame.locator('.stm-user').getByRole('button',{name:/^Khóa$|^Disable$/}).click();
 await frame.locator('.stm-user').getByRole('button',{name:/^Mở khóa$|^Enable$/}).waitFor({timeout:10000});
 const updated=await frame.evaluate(()=>JSON.parse(localStorage.getItem('av-sandbox-admin-users-v1')||'[]').find(x=>x.id==='sandbox-teacher-1')?.approved);
 assert.equal(updated,false);
 await frame.getByRole('tab',{name:/Tạo nhanh giáo viên|Quick-create teacher/}).click();
 await frame.locator('.stm-form').getByLabel(/Họ và tên|Full name/).fill('Synthetic New Teacher');
 await frame.locator('.stm-form').getByLabel(/Tên đăng nhập|Username/).fill('fixtureteacher');
 await frame.locator('.stm-form input[type=password]').fill('syntheticPassword123');
 await frame.locator('.stm-form').getByRole('button',{name:/Tạo tài khoản giáo viên|Create teacher account/}).click();
 await frame.locator('.stm-created').waitFor({timeout:10000});
 assert.equal(await frame.evaluate(()=>JSON.parse(localStorage.getItem('av-sandbox-admin-users-v1')||'[]').some(x=>x.username==='fixtureteacher')),true);
 assert.equal(await frame.evaluate(()=>localStorage.getItem('av-sandbox-admin-users-v1').includes('syntheticPassword123')),false);
 await page.reload();
 await page.waitForFunction(type=>window.events.includes(type),LOADED_EVENT,{timeout:45000});
 const fresh=page.frames().find(f=>f.url().startsWith(SANDBOX_ORIGIN));
 await fresh.evaluate(()=>{location.hash='#/settings'});
 await openPermissions(fresh);
 const reset=await fresh.evaluate(()=>JSON.parse(localStorage.getItem('av-sandbox-admin-users-v1')||'[]').find(x=>x.id==='sandbox-teacher-1')?.approved);
 assert.equal(reset,true);
 assert.deepEqual(writeRequests,[],'No outgoing mutation request');
 assert.equal(errors.length,0,'No uncaught browser errors');
 console.log('PASS: actual compiled app mounted, one homeroom and four gradebooks seeded, teacher lock, local creation and reset, no outbound write requests.');
 console.log('Blocked external GET requests:',unexpected.length,'Browser errors:',errors.length);
 await ctx.close();
}finally{await browser.close();}
