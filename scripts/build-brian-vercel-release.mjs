import {spawnSync} from 'node:child_process';
import {resolve} from 'node:path';

// Vercel builds the app with a short, auditable command; the legacy full
// regression suite remains in GitHub Actions instead of blocking static bundling.
const checks=[
  // For this troubleshooting preview only, verify the upstream from Vercel.
  ...(process.env.VERCEL_ENV==='preview'&&process.env.VERCEL_GIT_COMMIT_REF==='feat/brian-sync-pek-timetable'?[['node',['scripts/probe-pek-source.mjs']]]:[]),
  ['node',['scripts/test-pek-timetable.mjs']],
  ['node',['scripts/test-pek-live-sync.mjs']],
  ['node',['--test','scripts/test-school-master-roster.mjs']],
  ['node',['--test','scripts/test-school-master-assignments.mjs']],
  ['node',['--test','scripts/test-master-gradebook-roster.mjs']],
  ['node',['--test','scripts/test-master-assigned-roster.mjs']],
  ['node',['--test','scripts/test-master-consumers.mjs']],
  ['node',['--test','scripts/test-homeroom-reconciliation.mjs']],
  ['node',['--test','scripts/test-homeroom-access.mjs']],
  ['node',['scripts/test-attendance-canonical-school-roster.mjs']],
  ['node',['scripts/test-assigned-school-class-bootstrap.mjs']],
  ['node',['scripts/test-gradebook-verified-roster.mjs']],
  ['node',['scripts/test-gradebook-mock-exams.mjs']],
  ['node',['scripts/test-weekly-published-cleanup.mjs']],
  ['node',['scripts/test-weekly-daily-import.mjs']],
  ['node',['scripts/test-weekly-progress-store.mjs']],
  ['node',['scripts/test-weekly-student-presentation.mjs']],
  ['node',['scripts/test-weekly-viewing.mjs']],
  ['node',['scripts/test-weekly-proof-editorial.mjs']],
  ['node',['scripts/test-workspace-foundation.mjs']],
  ['node',['scripts/test-restored-photo-slideshow.mjs']],
  ['node',['scripts/test-home-music.mjs']],
  ['node',['scripts/test-sandbox-music-channel.mjs']],
  ['node',['scripts/test-ttcm-standalone-app.mjs']],
  ['node',['scripts/test-hue-in-motion.mjs']],
  ['node',['scripts/test-morphing-hero.mjs']],
  ['node',['scripts/test-smart-footer.mjs']],
  ['node',['scripts/test-document-flow.mjs']],
  ['node',['scripts/test-fluid-motion.mjs']],
  ['node',['scripts/test-egress-bootstrap.mjs']],
  ['node',['scripts/test-egress-font-sources.mjs']],
  ['node',['scripts/test-egress-runtime.mjs']],
  ['node',['scripts/test-egress-guardian.mjs']],
  ['node',['scripts/test-egress-shared-font.mjs']],
  ['node',['scripts/test-egress-cross-tab.mjs']],
  ['node',['scripts/test-egress-signed-requests.mjs']],
  ['node',['scripts/test-egress-image-derivative.mjs']],
  ['node',['scripts/test-egress-font-delivery.mjs']],
  ['node',['scripts/test-egress-derivative-reuse.mjs']],
  ['node',['scripts/test-egress-resource-refresh.mjs']],
  ['node',['scripts/test-egress-missing-rpc.mjs']],
  ['node',['scripts/prepare-egress-fonts.mjs']],
  ['node',['scripts/test-egress-media-delivery.mjs']],
  ['node',['scripts/test-verified-asset-summary.mjs']],
  ['node',['scripts/test-egress-quota.mjs']],
  ['node',['scripts/prepare-egress-media.mjs']],
  ['node',['scripts/test-lesson-check-hero-compact.mjs']],
  ['node',['scripts/test-vercel-hobby-function-budget.mjs']],
  ['node',['scripts/test-client-error-telemetry.mjs']],
  ['node',['scripts/test-report-proofreading.mjs']],
  ['node',['scripts/test-assessment-vietnamese-pdf-font.mjs']],
  ['node',['scripts/test-assessment-report-feedback.mjs']],
  ['node',['scripts/test-assessment-workbook-roundtrip.mjs']],
  ['node',['scripts/test-assessment-pdf-symbols.mjs']],
  ['node',['scripts/test-editorial-app-heroes.mjs']],
  ['npm',['run','version:sync']],
  ['npm',['run','audit:inactive-modules']],
  ['npm',['run','audit:i18n']],
  ['node',['scripts/test-monthly-report-suggestions.mjs']],
  ['node',['scripts/test-gradebook-score-entry.mjs']],
  ['node',['scripts/test-immersive-gallery.mjs']],
  ['node',['scripts/test-museum-approved-layouts.mjs']],
  ['node',['scripts/test-museum-private-passcodes-v56.mjs']],
  ['node',['scripts/test-museum-lesson-paper-v57.mjs']],
  ['node',['scripts/test-museum-quick-classroom-v58.mjs']],
  ['npm',['run','test:i18n']],
  ['node',['scripts/test-learning-reports-contract.mjs']],
  ['node',['scripts/test-learning-report-instructor-scoping.mjs']],
  ['node',['scripts/test-learning-report-attendance-contract.mjs']],
  ['node',['scripts/test-learning-reports-unified-workspace.mjs']],
  ['node',['scripts/test-auth-security-hardening.mjs']],
  ['node',['scripts/test-augustophile-brand.mjs']],
  ['node',['scripts/apply-augustophile-brand.mjs']],
  ['node',['scripts/prepare-imperial-fans.mjs']],
  ['npm',['exec','--','vite','build']],
  ['node',['scripts/test-sandbox-public-news.mjs']],
  ['node',['scripts/build-synced-sandbox.mjs']],
];
for(const [command,args] of checks){
  process.stdout.write('\\n[release-build] '+command+' '+args.join(' ')+'\\n');
  const result=spawnSync(command,args,{cwd:resolve('.'),stdio:'inherit',
    env:process.env,shell:process.platform==='win32'});
  if(result.error){console.error(result.error);process.exit(1);}
  if(result.status!==0){console.error('[release-build] Failed step: '+command+' '+args.join(' '));process.exit(result.status||1);}
}
console.log('[release-build] All release gates and Vite bundling passed.');

if(process.env.VERCEL_ENV==='preview' && process.env.VERCEL_GIT_COMMIT_REF==='qa/hue-layout-visual'){
 const {default:fs}=await import('node:fs');
 const {default:os}=await import('node:os');
 const tmp=fs.mkdtempSync(os.tmpdir()+'/hue-render-');
 const env={PATH:process.env.PATH,HOME:tmp,TMPDIR:tmp};
 const setup=spawnSync('npm',['install','--prefix',tmp,'--ignore-scripts','--no-fund','--no-audit','@sparticuz/chromium@131.0.1'],{env,stdio:'inherit'});
 if(setup.status)throw Error('Chrome setup failed');
 const chrome=(await import(tmp+'/node_modules/@sparticuz/chromium/build/index.js')).default;
 const {chromium}=await import('@playwright/test');
 const browser=await chromium.launch({args:chrome.args,executablePath:await chrome.executablePath(),env});
 try{
 const page=await browser.newPage({viewport:{width:1024,height:1600}});
 await page.route('**/*',r=>{
 const u=new URL(r.request().url());
 if(u.origin!=='http://layout.test')return r.abort();
 const file=resolve('public','.'+u.pathname);
 if(!file.startsWith(resolve('public')+'/')||!fs.existsSync(file)||!fs.statSync(file).isFile())return r.abort();
 return r.fulfill({path:file});
 });
 const css=['src/components/DashboardWorkPlanner.css','src/features/timetable/timetable.css','src/components/AccountAvatar.css','src/components/SiteFooter.css',...Array.from(fs.readFileSync('src/pages/WorkDashboard.jsx','utf8').matchAll(/import '..\/(styles\/.*?css)'/g),m=>'src/'+m[1])].map(p=>fs.readFileSync(p,'utf8')).join('\n');
 const html=fs.readFileSync('scripts/hue-fixture.html','utf8');
 await page.setContent('<!doctype html><base href="http://layout.test/"><style>*{box-sizing:border-box}body{margin:0;font-family:Arial,sans-serif}main{width:94%;margin:auto}.av-thpt-findbar,.bwp-search{display:none!important}'+css+'</style>'+html);
 await page.evaluate(()=>document.fonts.ready);
 for(const w of [1024,1216,390,3840]){
 await page.setViewportSize({width:w,height:1600});
 const metrics=await page.evaluate(()=>[document.body.scrollWidth,...['.night-portrait','.bwp-layout','.pek-timetable','.night-book','.dnh','.hue-footer'].map(q=>{const r=document.querySelector(q).getBoundingClientRect();return [r.x,r.y,r.width,r.height].map(Math.round)})]);
 console.log('LAYOUT',w,JSON.stringify(metrics));
 const jpeg=await page.screenshot({type:'jpeg',quality:w===1024?85:65,fullPage:true});
 const data=jpeg.toString('base64');
 for(let i=0;i<data.length;i+=46000) fs.writeFileSync('dist/hue-'+w+'-'+i/46000+'.txt',data.slice(i,i+46000));
 console.log('CAPTURE',w,data.length);
 }
 }finally{await browser.close();fs.rmSync(tmp,{recursive:true,force:true})}
}
