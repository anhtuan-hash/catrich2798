import assert from 'node:assert/strict';
import { mkdir, writeFile } from 'node:fs/promises';
import { resolve } from 'node:path';
import { chromium } from 'playwright';

const base = new URL(process.env.BES_HUE_QA_BASE || 'http://127.0.0.1:4185');
assert.ok(['localhost', '127.0.0.1'].includes(base.hostname), 'This fixture must never run against production.');
const out = resolve(process.env.BES_HUE_QA_OUT || 'test-results/hue-editorial');
await mkdir(out, { recursive: true });
const executablePath = process.env.BES_CHROMIUM_EXECUTABLE;
const browser = await chromium.launch({
  ...(executablePath ? { executablePath } : {}),
  args: ['--no-sandbox','--disable-dev-shm-usage','--no-zygote','--no-proxy-server'],
});

const targets = [
  ['settings', 'settings', 1116, '.sl2-heading'],
  ['dashboard', 'dashboard', 941, '.gd-hue-editorial'],
  ['gradebook', 'tool/gradebook-studio', 1107, '.gbmac-hue-art'],
  ['apps', 'apps', 916, '.flat-apps-directory'],
  ['assessment', 'tool/lesson-check-studio', 888, '.lcs-page--hue-editorial'],
  ['report', 'tool/brian-team', 850, '.mr-report-lead'],
  ['home', 'home', 938, '.bha-home--hue-editorial'],
];
const user = {
  id:'hue-editorial-ci', authId:'hue-editorial-ci', role:'admin',
  name:'Giáo viên kiểm thử', school:'BRIAN', email:'hue-editorial-fixture@example.invalid',
  approved:true, provider:'offline-demo', demo:true, permissions:{mode:'all',allowed:[]},
};
const results = [];
const productionHost = process.env.BES_HUE_QA_PRODUCTION_HOST === '1';
const origin = productionHost ? 'https://esl-brian.vercel.app' : base.origin;

async function createContext(width, signedIn, christmasMode = 'off') {
  const context = await browser.newContext({ viewport:{width,height:900}, reducedMotion:'reduce', locale:'vi-VN',
    timezoneId:'Asia/Ho_Chi_Minh', serviceWorkers:'block', ...(width === 390 ? {isMobile:true,hasTouch:true} : {}) });
  // The production-origin fixture serves only the locally built candidate. No requests to live data are allowed.
  await context.route('**/*', async route => {
    const requested = new URL(route.request().url());
    if (requested.origin !== origin) return route.abort();
    if (!productionHost) return route.continue();
    const response = await fetch(new URL(requested.pathname+requested.search, base));
    const mime = response.headers.get('content-type');
    return route.fulfill({ status:response.status, contentType:mime ?? undefined, body:Buffer.from(await response.arrayBuffer()) });
  });
  await context.addInitScript(({ user, signedIn, christmasMode, origin }) => {
    if (location.origin !== origin) return;
    localStorage.setItem('bet-language','vi');
    localStorage.setItem('bes-november-home-v1',JSON.stringify({enabled:false,christmasMode}));
    if (signedIn) localStorage.setItem('bes-offline-demo-user-v943',JSON.stringify(user));
  }, { user,signedIn,christmasMode,origin });
  return context;
}

try {
  for (const [name,route,desktop,selector] of targets) {
    for (const width of [desktop,390]) {
      const context = await createContext(width,name !== 'home');
      const page = await context.newPage();
      const errors = [];
      page.on('pageerror',error=>errors.push(error.message));
      const row = {name,width};
      try {
        await page.goto(origin+'/#/'+route,{waitUntil:'domcontentloaded'});
        await page.locator(selector).first().waitFor({state:'attached',timeout:17000});
        const siteFooter = page.locator('footer.hue-footer[data-app-shell-footer="true"]');
        await siteFooter.waitFor({state:'visible',timeout:10000});
        assert.equal(await siteFooter.count(),1,'Exactly one shared site footer');
        assert.equal(await siteFooter.locator('.hue-partners img').count(),3,'Three original partner logos');
        await page.locator('.bes-top-chrome .brian-nav__brand').first().waitFor({state:'attached',timeout:7000});
        await page.waitForFunction(()=>{
          const nav = document.querySelector('.bes-top-chrome .brian-nav');
          if (!nav) return false;
          const box = nav.getBoundingClientRect();
          return box.x >= -1 && box.right <= window.innerWidth + 1 && box.width >= window.innerWidth * .70;
        });
        await page.evaluate(()=>document.fonts.ready);
        const frame = await page.evaluate(()=>{
          const footer = [...document.querySelectorAll('footer.hue-footer .hue-footer-grid > *')];
          return {width:document.documentElement.clientWidth, document:document.documentElement.scrollWidth, footerY:footer.map(x=>Math.round(x.getBoundingClientRect().y))};
        });
        row.geometry = frame;
        assert.ok(frame.document <= frame.width + 1, 'Horizontal page overflow');
        assert.equal(frame.footerY.length,3,'Footer partner, profile and credentials content retained');
        if (width > 800) assert.equal(new Set(frame.footerY).size,1,'Desktop footer cards must share one row');
        if (width === 390 && name === 'settings') {
          await page.locator('.app-shell[data-quick-access-safe-mode="overlay"]').waitFor({state:'attached'});
          const dock = page.locator('.bqa-root.is-collapsed:not(.is-pinned)');
          await dock.locator('.bqa-edge-trigger').waitFor({state:'attached'});
          const peek = await dock.locator('.bqa-rail').evaluate(el => {
            const box=el.getBoundingClientRect();
            return Math.max(0, Math.min(box.right, innerWidth) - Math.max(box.left, 0));
          });
          assert.ok(peek <= 18, `Closed dock covers ${peek}px of the mobile view`);
        }
        if (width > 800) {
          const inactiveTab = page.locator('.brian-nav__primary > button[data-nav-key="apps"]:not(.is-active)').first();
          if (await inactiveTab.isVisible()) {
            const background = await inactiveTab.evaluate(el => getComputedStyle(el).backgroundImage);
            assert.equal(background, 'none', 'Legacy pastel navigation was applied to the Huế masthead');
          }
          if (name === 'report') {
            const art = await page.locator('.mr-report-lead').evaluate(el => getComputedStyle(el, '::before').backgroundImage);
            assert.match(art, /report-citadel/, 'Monthly report illustration must match the restored Fine Ink default');
          }
        }
        assert.deepEqual(errors,[]);
        row.screenshot = resolve(out,name+'-'+width+'.png');
        await page.screenshot({path:row.screenshot,fullPage:true,animations:'disabled'});
        if (width === 390 && name === 'settings') {
          await page.locator('.bqa-root.is-collapsed .bqa-edge-trigger').dispatchEvent('pointerdown',{pointerType:'touch'});
          await page.locator('.bqa-root.is-open .bqa-rail').waitFor({state:'visible'});
          assert.equal(await page.locator('.bqa-root.is-open .bqa-brand').getAttribute('aria-expanded'),'true');
        }
        row.ok = true;
      } catch(e) {
        row.error = e.message;
        await page.screenshot({path:resolve(out,name+'-'+width+'-failure.png'),timeout:5000,animations:'disabled'}).catch(()=>{});
      } finally { await context.close(); }
      results.push(row); console.log(JSON.stringify(row));
    }
  }

  if (productionHost) {
    const guest = await createContext(1100,false,'on');
    const page = await guest.newPage();
    try {
      await page.goto(origin+'/#/home');
      await page.locator('.app-shell[data-route="home"][data-christmas="on"]').waitFor();
      for (const hash of ['apps','dashboard','settings','tool/gradebook-studio','tool/lesson-check-studio','tool/brian-team']) {
        await page.goto(origin+'/#/'+hash);
        await page.locator('.app-shell[data-route="login"]').waitFor();
        await page.waitForURL(/#\/login$/);
      }
      results.push({name:'production-origin local guest and Christmas guards',ok:true});
    } catch(e) {results.push({name:'production-origin local guest and Christmas guards',error:e.message});}
    finally {await guest.close();}
  }
} finally { await browser.close(); }

await writeFile(resolve(out,'results.json'),JSON.stringify(results,null,2));
assert.ok(results.every(row=>row.ok), 'One or more local browser checks failed; inspect results.json.');
