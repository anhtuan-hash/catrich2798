import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';
import fs from 'node:fs';
import os from 'node:os';
if(process.env.VERCEL_ENV!=='preview'||process.env.VERCEL_GIT_COMMIT_REF!=='qa/hue-current-layout')throw Error('This branch is solely an isolated visual test; never release');
const tmp=fs.mkdtempSync(os.tmpdir()+'/hue-render-');
const env={PATH:process.env.PATH,HOME:tmp,TMPDIR:tmp};
const setup=spawnSync('npm',['install','--prefix',tmp,'--ignore-scripts','--no-fund','--no-audit','@sparticuz/chromium@131.0.1'],{env,stdio:'inherit'});
if(setup.status)throw Error('Chrome setup failed');
process.env.AWS_EXECUTION_ENV='AWS_Lambda_nodejs22.x';
const chrome=(await import(tmp+'/node_modules/@sparticuz/chromium/build/index.js')).default;
const {chromium}=await import('@playwright/test');
const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),env:{...env,LD_LIBRARY_PATH:process.env.LD_LIBRARY_PATH||"/tmp/al2023/lib",FONTCONFIG_PATH:process.env.FONTCONFIG_PATH||"/tmp/fonts"}});
try{
 const page=await browser.newPage({viewport:{width:1024,height:1600}});
 await page.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.origin!=='http://layout.test')return r.abort();
 const file=resolve('public','.'+u.pathname);
 if(!file.startsWith(resolve('public')+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
 return r.fulfill({path:file});
 });
 const css=['src/components/DashboardWorkPlanner.css','src/features/timetable/timetable.css','src/features/timetable/week-focus.css','src/components/AccountAvatar.css','src/components/SiteFooter.css',...Array.from(fs.readFileSync('src/pages/WorkDashboard.jsx','utf8').matchAll(/import '..\/(styles\/.*?css)'/g),m=>'src/'+m[1])].map(p=>fs.readFileSync(p,'utf8')).join('\n');
 const html=fs.readFileSync('scripts/hue-fixture.html','utf8');
 await page.setContent('<!doctype html><base href="http://layout.test/"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif}main{width:94%;margin:auto}.av-thpt-findbar,.bwp-search{display:none!important}'+css+'</style>'+html);
 await page.evaluate(()=>document.fonts.ready);
 fs.mkdirSync('dist',{recursive:true});
 fs.writeFileSync('dist/index.html','<h1>Private visual QA fixture</h1>');
 for(const w of [1024,1216,390,3840]){
 await page.setViewportSize({width:w,height:1600});
 const metrics=await page.evaluate(()=>[document.body.scrollWidth,...['.night-portrait','.bwp-layout','.pek-timetable','.dnh','.hue-footer'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})]);
 console.log('LAYOUT',w,JSON.stringify(metrics));
 const jpeg=await page.screenshot({type:'jpeg',quality:80,fullPage:true});
 const data=jpeg.toString('base64');
 for(let i=0;i<data.length;i+=28000) fs.writeFileSync('dist/hue-'+w+'-'+i/28000+'.txt',data.slice(i,i+28000));
 console.log('CAPTURE',w,data.length);
 }
}finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
