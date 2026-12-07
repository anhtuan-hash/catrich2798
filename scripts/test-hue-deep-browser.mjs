import { chromium } from 'playwright';
import { mkdir, writeFile } from 'node:fs/promises';
import assert from 'node:assert/strict';

const local = new URL(process.env.BES_HUE_QA_BASE || 'http://127.0.0.1:4173');
assert.ok(['localhost', '127.0.0.1'].includes(local.hostname), 'Visual fixtures require a local build.');
const output = process.env.BES_HUE_QA_OUT || 'test-results/hue-deep';
const candidate = process.env.BES_HUE_QA_BASELINE !== '1';
const targetNames = process.env.BES_HUE_QA_TARGETS?.split(',');
const origin = 'https://esl-brian.vercel.app';
const user = {id:'hue-editorial-ci', authId:'hue-editorial-ci', role:'admin', name:'Giáo viên kiểm thử', school:'BRIAN', email:'fixture@example.invalid', approved:true, provider:'offline-demo', demo:true, permissions:{mode:'all',allowed:[]}};
const browser = await chromium.launch({executablePath:process.env.BES_CHROMIUM_EXECUTABLE, args:['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--no-proxy-server']});
await mkdir(output,{recursive:true});
const targets = [
  ['account','settings','.settings-launcher-drawer', async p => p.getByRole('button',{name:/Tài khoản Hồ sơ và mật khẩu/}).first().click()],
  ['ttcm','work-hub','.ttcm-reader-shell'],
  ['schedule','work-hub?view=schedule','.ttcm-m3-schedule-view .work-schedule-center'],
  ['personnel','work-hub','.ttcm-m3-personnel-view', async p => p.getByRole('button',{name:'Nhân sự',exact:true}).click()],
  ['homeroom','homeroom','.hr-campus-hero'],
  ['question-bank','assessment-core','.qb-v6-hero'],
  ['student-support','student-support','.student-support-hero'],
  ['knowledge','knowledge-hub','.v1093-hero'],
  ['cloud','cloud-operations','.v1097-hero'],
  ['news','news','.newsroom-v823-hero'],
  ['governance','data-governance','.v1098-hero'],
  ['readiness','platform-readiness','.v1095-hero'],
  ['trash','trash','.bes-trash-hero'],
  ['permissions','settings','.settings-launcher-portal[data-module=permissions] .stm-card',async p => p.getByRole('button',{name:/Phân quyền Quản trị và truy cập/}).first().click()],
  ['home','home','.bha-home--hue-editorial',undefined,false],
  ['login','login','.hue-page',undefined,false],
];
const results=[];
try {
  for (const [width,height] of [[1440,900],[768,1024],[390,844]]) {
    for (const [name,route,selector,action,authenticated=true] of targets) {
      if (targetNames && !targetNames.includes(name)) continue;
      const context=await browser.newContext({viewport:{width,height},deviceScaleFactor:width<=768?2:1,reducedMotion:'reduce',locale:'vi-VN',serviceWorkers:'block'});
      await context.route('**/*',async request=> {
        const url=new URL(request.request().url());
        if(url.origin!==origin) return request.abort();
        const res=await fetch(new URL(url.pathname+url.search,local));
        return request.fulfill({status:res.status, contentType:res.headers.get('content-type') ?? undefined,body:Buffer.from(await res.arrayBuffer())});
      });
      await context.addInitScript(({user,authenticated})=>{
        localStorage.setItem('bet-language','vi');
        localStorage.setItem('bes-november-home-v1',JSON.stringify({enabled:false,christmasMode:'off'}));
        if(authenticated)localStorage.setItem('bes-offline-demo-user-v943',JSON.stringify(user));
      },{user,authenticated});
      const page=await context.newPage();
      page.setDefaultTimeout(6500);
      const errors=[];
      page.on('pageerror',error=>errors.push(error.message));
      try {
        await page.goto(origin+'/#/'+route,{waitUntil:'domcontentloaded'});
        if(action) await action(page);
        const target=page.locator(selector).first();
        await target.waitFor();
        await page.locator('footer.hue-footer').waitFor();
        if (candidate && name === 'homeroom') {
          const art=page.locator('.hr-campus-scene--hue img');
          await art.waitFor();
          await page.waitForLoadState('networkidle');
          assert.ok(await art.evaluate(img => img.complete && img.naturalWidth > 0));
        }
        await page.screenshot({path:`${output}/${name}-${width}.png`,animations:'disabled',timeout:15000});
        const summary=await target.evaluate(el=>({background:getComputedStyle(el).backgroundColor,image:getComputedStyle(el).backgroundImage, width:Math.round(el.getBoundingClientRect().width),viewport:innerWidth,pageWidth:document.documentElement.scrollWidth,editable:!!el.closest('[data-hue-surface]'),footer:document.querySelectorAll('footer.hue-footer').length}));
        assert.equal(errors.length,0,errors.join('\n'));
        assert.equal(summary.footer,1);
        if(candidate && ['account','ttcm','schedule','personnel','homeroom'].includes(name)) {
          assert.ok(summary.editable, 'Editorial surface missing');
          assert.ok(summary.width<=summary.viewport, 'Surface overflows viewport');
        }
        if (candidate && name === 'ttcm') {
          const toolbar = target.locator('.ttcm-m3-topbar');
          const boundary = await toolbar.evaluate(el => el.getBoundingClientRect().toJSON());
          for (const label of ['Làm mới', 'Tạo nội dung', 'Đóng']) {
            const control = toolbar.getByRole('button', { name: label, exact: true });
            const box = await control.evaluate(el => el.getBoundingClientRect().toJSON());
            assert.ok(box.width > 0 && box.left >= boundary.left && box.right <= boundary.right, label + ' must fit in the TTCM header');
          }
        }
        if (candidate && name === 'schedule') {
          const label = page.locator('.work-schedule-daily-nav > strong');
          const initial = await label.innerText();
          await target.getByRole('button', { name: 'Ngày sau', exact: true }).click();
          assert.notEqual(await label.innerText(), initial);
          await target.getByRole('button', { name: 'Ngày trước', exact: true }).click();
          assert.equal(await label.innerText(), initial);
          if (width <= 760) {
            const today = target.getByRole('button', { name: 'Hôm nay', exact: true });
            assert.equal(await today.evaluate(el => getComputedStyle(el).whiteSpace), 'nowrap');
          }
        }
        if (candidate && name === 'permissions') assert.ok(await target.getByRole('searchbox').isVisible());
        if(candidate && name==='account') {
          await page.keyboard.press('Escape');
          await target.waitFor({state:'hidden'});
        }
        const entry={name,viewportWidth:width,status:'PASS',...summary};
        results.push(entry);
        console.log(JSON.stringify(entry));
      } catch(error){
        const entry={name,viewportWidth:width,status:'FAIL',reason:error.message.split('\n').slice(0,11).join(' '),route:await page.evaluate(()=>location.hash).catch(()=>null)};
        results.push(entry);
        console.log(JSON.stringify(entry));
      } finally { await context.close(); }
    }
  }
} finally {
  await browser.close();
  await writeFile(output+'/results.json',JSON.stringify(results,null,2)+'\n');
}

if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
