import {test,expect} from '@playwright/test';
import fs from 'node:fs';
import path from 'node:path';
const user={id:'gradebook-qa-only',authId:'gradebook-qa-only',role:'department_head',name:'Gradebook QA',email:'gradebook.qa@example.invalid',approved:true,provider:'offline-demo',demo:true,permissions:{mode:'all',allowed:[]}};
const id='gradebook-qa-class';
const items=['Tổng quan','Sổ điểm chính khóa','Lớp & phân công','Danh sách học sinh','Sổ điểm thi thử','Báo cáo & xuất file','Chốt điểm & nhật ký','Thiết lập'];
const screens=['overview','grades','classes','students','mock','reports','audit','settings'];
const widths=[[1920,1080],[1536,960],[1440,900],[1366,768],[1280,800],[1024,768],[390,844]];
test.describe('Gradebook V1 actual app browser gate (local QA only)',()=>{
 for(const [width,height] of widths){
 test('8 screens at '+width+'x'+height,async({page,baseURL})=>{
  test.setTimeout(180000);
  if(!/^http:\/\/(127\.0\.0\.1|localhost):/.test(baseURL||'')) throw Error('QA fixture must never be used on a remote deployment');
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  const classProfile={className:'12.QA',classType:'subject',grade:'12',schoolYear:'2026-2027',teachingSubject:'Tiếng Anh'};
  const meta={id,className:classProfile.className,classType:classProfile.classType,schoolYear:classProfile.schoolYear,grade:'12',semester:'Học kỳ I',status:'active',studentCount:28,migrationState:'migrated',source:'gradebook-local'};
  const students=Array.from({length:28},(_,i)=>({id:'qa-'+(i+1),code:'QA-'+(i+1),fullName:'QA Student '+(i+1),active:true}));
  await page.addInitScript(({user,id,meta,classProfile,students})=>{
   localStorage.setItem('bes-offline-demo-user-v943',JSON.stringify(user));
   localStorage.setItem('bet-language','vi');
   localStorage.setItem('bes-gradebook-index-v1:'+user.id,JSON.stringify([meta]));
   localStorage.setItem('bes-gradebook-active-class-v1:'+user.id,id);
   localStorage.setItem('bes-gradebook-workspace-v1:'+user.id+':'+id,JSON.stringify({id,classProfile,semester:'Học kỳ I',status:'active',students,learningGradebook:{},gradeSettings:{},gradebookStorageVersion:1}));
  },{user,id,meta,classProfile,students});
  await page.setViewportSize({width,height});
  await page.goto('/#/tool/gradebook-studio');
  const root=page.locator('[data-gradebook-shell=v1]');
  await expect(root).toBeVisible();
  if(width<1024){await expect.poll(async()=>root.locator('.aug-nav-trigger').evaluate(el=>{const chrome=Array.from(document.querySelectorAll('.bes-top-chrome,.bes-top-chrome .brian-nav,.bes-top-chrome .brian-nav__primary,.bes-mobile-topbar')).filter(n=>{const r=n.getBoundingClientRect(),s=getComputedStyle(n);return r.width>0&&r.height>0&&s.visibility!=='hidden'&&s.display!=='none'});return Math.round(el.getBoundingClientRect().top-Math.max(0,...chrome.map(n=>n.getBoundingClientRect().bottom)));})).toBeGreaterThanOrEqual(0);}
  const out=path.join('reports','gradebook-v1',width+'x'+height);fs.mkdirSync(out,{recursive:true});
  let heroHeight;
  for(let i=0;i<items.length;i++){
   if(width<1024){
     const trigger=root.locator('.aug-nav-trigger');
     await trigger.scrollIntoViewIfNeeded();
     await expect.poll(()=>trigger.evaluate(el=>{const r=el.getBoundingClientRect();const hit=document.elementFromPoint(r.left+r.width/2,r.top+r.height/2);return hit===el||el.contains(hit);})).toBe(true);
     await trigger.click({timeout:10000});
   }
   const nav=root.locator('.aug-sidebar nav');
   await expect(nav.getByRole('button')).toHaveCount(8);
   await expect(nav.locator('small')).toHaveText(['01','02','03','04','05','06','07','08']);
   for(const removed of ['Nhập điểm hàng loạt','Phân tích học tập','Cảnh báo & can thiệp','Đánh giá Rubric']) await expect(nav.getByRole('button',{name:removed,exact:true})).toHaveCount(0);
   const button=nav.getByRole('button',{name:items[i],exact:true});
   await expect(button).toBeEnabled();await button.click({timeout:10000});
   await expect(root.locator('.aug-main')).toHaveAttribute('data-ags-screen',screens[i]);
   await expect(root.locator('.aug-hero h1')).toHaveText(items[i]);
   await expect(root.locator('.aug-sidebar .aug-brand')).toHaveCount(0);
   await expect(root.locator(':scope > .aug-hero')).toHaveCount(1);
   if(width>=1024){const geometry=await root.evaluate(el=>{const hero=el.querySelector('.aug-hero').getBoundingClientRect(),side=el.querySelector('.aug-sidebar').getBoundingClientRect(),main=el.querySelector('.aug-main').getBoundingClientRect(),shell=el.getBoundingClientRect();return {widthGap:Math.abs(hero.width-shell.width),rowGap:Math.abs(side.top-main.top),below:side.top-hero.bottom};});expect(geometry.widthGap).toBeLessThanOrEqual(2);expect(geometry.rowGap).toBeLessThanOrEqual(2);expect(geometry.below).toBeGreaterThanOrEqual(0);}
   await expect(nav.locator('[aria-current=page]')).toHaveCount(1);
   if(width<1024)await expect(root.locator('.aug-sidebar-drawer')).not.toBeVisible();
   await expect(root.locator('.aug-scroll-area')).toBeVisible();
   if(screens[i]!=='students')await expect(root.locator('.ags-engine')).toBeVisible();
   if(screens[i]==='grades'){
     await expect(root.locator('.aug-data-scroll')).toBeVisible();
     await expect(root.getByRole('button',{name:'Nhập nhanh',exact:true})).toHaveCount(0);
     const search=root.locator('.aug-search input');
     await expect(search).toBeVisible();
     await search.fill('QA Student 28');
     await expect(root.locator('.aug-data-scroll tbody tr')).toHaveCount(1);
     await expect(root.locator('.aug-data-scroll tbody')).toContainText('QA Student 28');
     await search.clear();
     await expect(root.locator('.aug-tabs-scores button[aria-pressed=true]')).toHaveCSS('background-color','rgb(165, 35, 35)');
   }
   const dims=await root.evaluate(el=>({hero:el.querySelector('.aug-hero').getBoundingClientRect().height,outer:document.documentElement.scrollWidth-document.documentElement.clientWidth,scrollTop:el.querySelector('.aug-scroll-area').scrollTop}));
   if(width>=768){if(heroHeight===undefined)heroHeight=dims.hero;expect(Math.abs(dims.hero-heroHeight)).toBeLessThanOrEqual(2)}
   expect(dims.outer).toBeLessThanOrEqual(3);
   expect(dims.scrollTop).toBeLessThanOrEqual(1);
   if(screens[i]==='reports')await expect(root.locator('.aug-report-choices button')).toHaveCount(3);

   await page.screenshot({path:path.join(out,String(i+1).padStart(2,'0')+'-'+screens[i]+'.png')});
  }
  expect(errors).toEqual([]);
 });
 }
});
