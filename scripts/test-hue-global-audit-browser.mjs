import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const dist = resolve(process.env.BES_AUDIT_DIST || 'dist');
const output = resolve(process.env.BES_AUDIT_OUT || 'test-results/hue-global-audit');
const candidate = process.env.BES_AUDIT_BASELINE !== '1';
const group = process.env.BES_AUDIT_GROUP;
const host = 'https://esl-brian.vercel.app';
const fixture = 'https://fixture.supabase.example';
const dimensions = [[1920, 1080], [1440, 900], [1366, 768], [1024, 768], [768, 1024], [390, 844]];
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.webp': 'image/webp', '.svg': 'image/svg+xml', '.png': 'image/png', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const rows = [];
const browser = await chromium.launch({ executablePath: process.env.BES_CHROMIUM_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote'] });
await mkdir(output, { recursive: true });

async function audit(name, actor, hash, width, height, verify) {
  const context = await browser.newContext({ viewport: { width, height }, locale: 'vi-VN',
    serviceWorkers: 'block', reducedMotion: 'reduce', deviceScaleFactor: width <= 768 ? 2 : 1 });
  await context.addInitScript(role => {
    localStorage.setItem('bet-language', 'vi');
    localStorage.setItem('bes-november-home-v1', JSON.stringify({ enabled: false, christmasMode: 'off' }));
    if (role !== 'guest') {
      localStorage.setItem('bes-offline-demo-user-v943', JSON.stringify({
        id: 'hue-global-' + role, authId: 'hue-global-' + role, role, approved: true,
        name: 'Nguyễn Hoàng Anh — tài khoản kiểm thử', email: 'fixture@example.invalid',
        provider: 'offline-demo', demo: true,
        permissions: { mode: ['teacher', 'student'].includes(role) ? 'custom' : 'all', allowed: [] },
      }));
    }
  }, actor);
  await context.route('**/*', async route => {
    const uri = new URL(route.request().url());
    if (uri.origin === fixture) {
      const headers = { 'access-control-allow-origin': host, 'access-control-allow-headers': '*' };
      if (route.request().method() === 'OPTIONS') return route.fulfill({ status: 204, headers });
      if (route.request().method() === 'GET') return route.fulfill({ headers, json: [] });
      return route.abort();
    }
    if (uri.origin !== host || route.request().method() !== 'GET') return route.abort();
    const path = resolve(dist, '.' + (uri.pathname === '/' ? '/index.html' : uri.pathname));
    if (!path.startsWith(dist + sep)) return route.abort();
    const body = await readFile(path).catch(() => null);
    return route.fulfill({ status: body ? 200 : 404, contentType: mime[extname(path)], body: body || '' });
  });
  const page = await context.newPage();
  page.setDefaultTimeout(5500);
  const runtimeErrors = [];
  const consoleErrors = [];
  page.on('pageerror', error => runtimeErrors.push(error.message));
  page.on('console', message => { if (message.type() === 'error') consoleErrors.push(message.text().slice(0, 180)); });
  let row = { name, actor, hash, width, height };
  try {
    await page.goto(host + hash, { waitUntil: 'domcontentloaded' });
    if (group !== 'inventory') await page.locator('footer.hue-footer').waitFor();
    const detail = await verify(page, width, height);
    if (group !== 'inventory' && detail?.status !== 'BLOCKED') {
      assert.equal(await page.locator('footer.hue-footer').count(), 1);
      assert.deepEqual(runtimeErrors, []);
    }
    row = { ...row, status: 'PASS', ...detail, consoleErrors: [...new Set(consoleErrors)].slice(0, 10) };
  } catch (error) {
    row = { ...row, status: 'FAIL', error: error.message, runtimeErrors, consoleErrors: [...new Set(consoleErrors)].slice(0, 10) };
    await page.screenshot({ path: resolve(output, `failure-${name}-${width}.png`), animations: 'disabled' }).catch(() => {});
  } finally {
    rows.push(row);
    console.log(JSON.stringify(row));
    await context.close();
  }
}

const capture = async (page, name, width) => page.screenshot({ path: resolve(output, `${name}-${width}.png`), animations: 'disabled' });
const style = (locator, field) => locator.evaluate((node, property) => getComputedStyle(node)[property], field);
const shell = page => page.locator('.app-shell');

try {
  if (group === 'inventory') {
    const source = JSON.parse(await readFile(process.env.BES_AUDIT_INVENTORY, 'utf8'));
    const guestRoutes = new Set(['#/home', '#/login', '#/register', '#/classroom-join', '#/board-live', '#/quest-join', '#/homeroom-portal']);
    for (const entry of source.routes) {
      const route = entry.path.replace(':slug', 'gradebook-studio').replace('#/*', '#/missing-ui-audit');
      await audit(`inventory-${route.replace(/[^a-z0-9]+/gi, '-')}`, guestRoutes.has(route) ? 'guest' : 'admin', '/' + route, 1440, 900,
        async page => {
          await page.waitForFunction(() => document.querySelector('.app-shell[data-route], footer.hue-footer') ||
            document.querySelector('#root main h1')?.textContent.trim());
          const loading = page.getByRole('heading', { name: 'Đang mở trang...', exact: true });
          await loading.waitFor({ state: 'hidden', timeout: 4000 }).catch(() => {});
          const evidence = await page.evaluate(() => {
            const root = document.querySelector('#bes-main-content') || document.querySelector('main') || document.querySelector('#root');
            const box = root?.getBoundingClientRect();
            return { effectiveHash: location.hash, heading: [...(root?.querySelectorAll('h1,h2') || [])].slice(0, 3).map(n => n.textContent.trim()),
              readableText: root?.innerText.trim().slice(0, 130), bodyWidth: document.documentElement.scrollWidth, viewportWidth: innerWidth,
              height: box?.height || 0, footerCount: document.querySelectorAll('footer.hue-footer').length };
          });
          const gated = entry.guard.startsWith('disabled') || (guestRoutes.has(route) && route !== '#/login' && evidence.effectiveHash === '#/login');
          const missingContext = /Đang mở trang|thiếu.*(mã|dữ liệu)|không tìm thấy bài kiểm tra/i.test(evidence.readableText || '');
          return { status: gated || missingContext ? 'BLOCKED' : 'OBSERVED', declaredPath: entry.path, guard: entry.guard, ...evidence };
        });
    }
  }

  for (const [width, height] of dimensions) {
    if (group === 'inventory') break;
    if (group !== 'workspace') await audit('reset-validation', 'guest', '/?recovery=1#/login', width, height, async page => {
      await page.getByRole('heading', { name: /Đặt lại.*mật khẩu/ }).waitFor();
      await page.locator('#auth-password').fill('test-password-1');
      await page.locator('#auth-confirm').fill('test-password-2');
      await page.locator('form button[type=submit]').click();
      const notice = page.getByRole('alert').filter({ hasText: /không khớp/ });
      await notice.waitFor();
      const tone = await style(notice, 'backgroundColor');
      if (candidate) assert.equal(tone, 'rgb(248, 233, 230)');
      await capture(page, 'reset-validation', width);
      return { tone };
    });

    if (group !== 'workspace') await audit('register-entry', 'guest', '/#/register', width, height, async page => {
      await page.locator('form').waitFor();
      if (await shell(page).getAttribute('data-route') !== 'register') {
        await capture(page, 'register-gated', width);
        return { status: 'BLOCKED', reason: 'Production guest policy routes registration to login' };
      }
      await page.getByRole('heading', { name: /Tạo tài khoản/ }).waitFor();
      return {};
    });

    if (group === 'auth') continue;

    await audit('command-palette', 'department_head', '/#/dashboard', width, height, async page => {
      await page.locator('.app-shell[data-route=dashboard] main').waitFor();
      const launcher = page.locator('.brian-nav__brand').first();
      if (await launcher.isVisible()) await launcher.focus();
      const dialog = page.locator('.command-v21[role=dialog]');
      for (let attempt = 0; attempt < 3 && !await dialog.isVisible(); attempt++) {
        await page.keyboard.press('Control+k');
        await dialog.waitFor({ timeout: 1200 }).catch(() => {});
      }
      await dialog.waitFor();
      const colors = await dialog.evaluate(node => ({ tone: getComputedStyle(node).backgroundColor,
        accent: getComputedStyle(node).getPropertyValue('--cc-blue').trim() }));
      const input = dialog.locator('input');
      await input.fill('khong-co-noi-dung-kiem-thu-7840');
      await input.press('ArrowDown');
      const geometry = await dialog.evaluate(node => {
        const rect = node.getBoundingClientRect();
        return { dialogWidth: rect.width, dialogHeight: rect.height, inView: rect.top >= -1 && rect.left >= -1
          && rect.right <= innerWidth + 1 && rect.bottom <= innerHeight + 1 };
      });
      await capture(page, 'command-palette', width);
      if (candidate) {
        assert.equal(colors.tone, 'rgb(255, 253, 249)');
        assert.ok(geometry.inView);
        assert.equal(await page.locator('.bqa-command-palette-backdrop:visible').count(), 0);
        const close = dialog.getByRole('button', { name: 'Đóng tìm kiếm nhanh' });
        await close.focus();
        await page.keyboard.press('Tab');
        assert.ok(await dialog.evaluate(node => node.contains(document.activeElement)));
        await close.click();
      } else {
        await input.press('Escape');
      }
      await dialog.waitFor({ state: 'hidden' });
      if (candidate && await launcher.isVisible()) {
        await page.waitForFunction(el => document.activeElement === el, await launcher.elementHandle());
      }
      return { ...colors, ...geometry };
    });

    for (const route of ['qa', 'app-vault', 'tools', 'resources', 'contact']) {
      await audit(`route-${route}`, 'admin', `/#/${route}`, width, height, async page => {
        const titleElement = page.locator(`.app-shell[data-route='${route}'] #bes-main-content`)
          .getByRole('heading', { level: 1 }).filter({ hasNotText: /Đang mở|Đăng nhập|Không tìm thấy|Chưa được cấp quyền/ }).first();
        await titleElement.waitFor();
        const title = await titleElement.textContent();
        const editorial = await shell(page).getAttribute('data-hue-editorial');
        const toolbarCount = await page.locator('.brian-nav').count();
        const titleTop = await titleElement.evaluate(el => el.getBoundingClientRect().top);
        if (candidate) {
          assert.equal(editorial, 'on');
          assert.ok(titleTop >= 0 && titleTop < height / 2, 'Title is below the Hero artwork');
          assert.equal(await page.locator('.route-hero-brand-tile').count(), 0);
          if (route === 'app-vault') {
            const tabs = page.locator('.hidden-vault-tabs').getByRole('button');
            await tabs.last().click();
            assert.equal(await tabs.last().getAttribute('aria-pressed'), 'true');
            await tabs.first().click();
          }
        }
        if (width === 1440 || width === 390) await capture(page, `route-${route}`, width);
        return { title, titleTop, editorial, toolbarCount };
      });
    }

    await audit('admin-account', 'admin', '/#/admin', width, height, async page => {
      await page.locator('.app-shell[data-route=settings]').waitFor();
      await page.getByRole('button', { name: /Tài khoản Hồ sơ và mật khẩu/ }).click();
      const dialog = page.getByRole('dialog', { name: 'Tài khoản', exact: true });
      await dialog.waitFor();
      if (width === 1440 || width === 390) await capture(page, 'admin-account', width);
      await dialog.getByRole('button', { name: 'Đóng', exact: true }).click();
      await dialog.waitFor({ state: 'hidden' });
      return { effectiveRoute: 'settings' };
    });

    await audit('permission-interaction', 'teacher', '/#/assessment-core', width, height, async page => {
      const open = page.getByRole('button', { name: 'Yêu cầu quyền truy cập', exact: true }).first();
      await open.click();
      const dialog = page.getByRole('dialog', { name: 'Yêu cầu quyền truy cập' });
      await dialog.getByRole('textbox').fill('Nội dung thử nghiệm, không gửi.');
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      return {};
    });
  }
} finally {
  await browser.close();
  await writeFile(resolve(output, 'results.json'), JSON.stringify(rows, null, 2) + '\n');
}
if (rows.some(({ status }) => status === 'FAIL')) process.exitCode = 1;
