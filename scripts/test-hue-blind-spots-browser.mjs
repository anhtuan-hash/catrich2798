import assert from 'node:assert/strict';
import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { extname, resolve, sep } from 'node:path';
import { chromium } from 'playwright';

const root = resolve(process.env.BES_AUDIT_DIST || 'dist');
const out = resolve(process.env.BES_AUDIT_OUT || 'test-results/hue-blind-spots');
const host = 'https://esl-brian.vercel.app';
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css',
  '.json': 'application/json', '.png': 'image/png', '.svg': 'image/svg+xml',
  '.webp': 'image/webp', '.jpg': 'image/jpeg', '.woff2': 'font/woff2' };
const disabled = ['automation-center', 'collaboration-hub', 'content-ecosystem'];
const results = [];
await mkdir(out, { recursive: true });
const browser = await chromium.launch({
  executablePath: process.env.BES_CHROMIUM_EXECUTABLE,
  args: ['--no-sandbox', '--disable-dev-shm-usage', '--no-zygote', '--no-proxy-server'],
});

async function run(name, width, height, role, route, action) {
  const context = await browser.newContext({
    viewport: { width, height }, deviceScaleFactor: width <= 768 ? 2 : 1,
    locale: 'vi-VN', reducedMotion: 'reduce', serviceWorkers: 'block',
  });
  // Every request is intercepted. Synthetic sessions and actions never reach a live backend.
  await context.route('**/*', async intercepted => {
    const uri = new URL(intercepted.request().url());
    if (uri.origin !== host || intercepted.request().method() !== 'GET') return intercepted.abort();
    const path = resolve(root, '.' + (uri.pathname === '/' ? '/index.html' : uri.pathname));
    if (!path.startsWith(root + sep)) return intercepted.abort();
    const body = await readFile(path).catch(() => null);
    return intercepted.fulfill({ status: body ? 200 : 404, contentType: MIME[extname(path)], body: body || '' });
  });
  await context.addInitScript(role => {
    localStorage.setItem('bet-language', 'vi');
    localStorage.setItem('bes-november-home-v1', JSON.stringify({ enabled: false, christmasMode: 'off' }));
    if (role === 'guest') return;
    localStorage.setItem('bes-offline-demo-user-v943', JSON.stringify({
      id: 'blind-spots-' + role, authId: 'blind-spots-' + role, role,
      name: 'Nguyễn Trần Hoàng Anh — Giáo viên kiểm thử Phòng chuyên môn', school: 'Brianverse',
      email: 'audit@example.invalid', approved: true, provider: 'offline-demo', demo: true,
      permissions: { mode: ['teacher', 'student'].includes(role) ? 'custom' : 'all', allowed: [] },
    }));
  }, role);
  const page = await context.newPage();
  page.setDefaultTimeout(10000);
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  try {
    await page.goto(host + '/#/' + route, { waitUntil: 'domcontentloaded' });
    await page.locator('footer.hue-footer').waitFor();
    await action(page);
    assert.equal(await page.locator('footer.hue-footer').count(), 1);
    assert.deepEqual(errors, []);
    const entry = { name, role, width, height, status: 'PASS' };
    results.push(entry);
    console.log(JSON.stringify(entry));
  } catch (error) {
    const entry = { name, role, width, height, status: 'FAIL', message: error.message };
    results.push(entry);
    console.log(JSON.stringify(entry));
  } finally {
    await context.close();
  }
}

async function assertBounds(locator, height = true) {
  const bounds = await locator.evaluate(el => {
    const box = el.getBoundingClientRect();
    return { left: box.left, right: box.right, top: box.top, bottom: box.bottom,
      width: innerWidth, height: innerHeight };
  });
  assert.ok(bounds.left >= -1 && bounds.right <= bounds.width + 1, 'Control extends beyond viewport width');
  if (height) assert.ok(bounds.top >= -1 && bounds.bottom <= bounds.height + 1, 'Control extends beyond viewport height');
}

async function capture(page, name, width) {
  await page.screenshot({ path: resolve(out, name + '-' + width + '.png'), animations: 'disabled' });
}

try {
  for (const [width, height] of [[320, 568], [640, 480], [768, 1024], [1440, 900]]) {
    await run('ttcm-compose', width, height, width === 640 ? 'department_head' : 'admin', 'work-hub', async page => {
      const trigger = page.getByRole('button', { name: 'Tạo nội dung', exact: true });
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Tạo nội dung TTCM' });
      await dialog.waitFor();
      await assertBounds(dialog);
      assert.ok(await page.locator('.bes-smart-bubble-dock').isHidden(), 'Dock overlaps a blocking dialog');
      const types = dialog.getByRole('group', { name: 'Loại nội dung' }).getByRole('button');
      assert.equal(await types.count(), 5);
      for (const type of await types.all()) await assertBounds(type, false);
      await types.last().click();
      assert.equal(await types.last().getAttribute('aria-pressed'), 'true');
      await dialog.getByRole('textbox', { name: 'Tiêu đề', exact: true })
        .fill('Tiêu đề dài dành cho kiểm thử — yêu cầu thực hiện trong tổ Ngoại ngữ');
      const close = dialog.getByRole('button', { name: 'Đóng', exact: true });
      await close.focus();
      await page.keyboard.press('Shift+Tab');
      const submit = dialog.getByRole('button', { name: 'Gửi đến người nhận' });
      assert.ok(await submit.evaluate(el => document.activeElement === el));
      await assertBounds(submit);
      await page.keyboard.press('Tab');
      assert.ok(await close.evaluate(el => document.activeElement === el));
      await capture(page, 'ttcm-compose', width);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await trigger.evaluate(el => document.activeElement === el));
    });

    await run('permission-request', width, height, 'teacher', 'assessment-core', async page => {
      const trigger = page.getByRole('button', { name: 'Yêu cầu quyền truy cập', exact: true }).first();
      await trigger.click();
      const dialog = page.getByRole('dialog', { name: 'Yêu cầu quyền truy cập' });
      await assertBounds(dialog);
      await dialog.getByRole('textbox').fill('Lý do thử nghiệm có dấu tiếng Việt.');
      assert.ok(await page.locator('.bes-smart-bubble-dock').isHidden());
      await dialog.getByRole('button', { name: 'Gửi yêu cầu' }).scrollIntoViewIfNeeded();
      await assertBounds(dialog.getByRole('button', { name: 'Gửi yêu cầu' }));
      await capture(page, 'permission-request', width);
      await page.keyboard.press('Escape');
      await dialog.waitFor({ state: 'hidden' });
      assert.ok(await trigger.evaluate(el => document.activeElement === el));
    });

    await run('settings-appearance', width, height, 'admin', 'settings', async page => {
      await page.getByRole('button', { name: /Giao diện Font chữ/ }).first().click();
      const strip = page.getByRole('tablist', { name: 'Nhóm cài đặt giao diện' });
      for (const tab of await strip.getByRole('tab').all()) await assertBounds(tab, false);
      const language = strip.getByRole('tab', { name: 'Ngôn ngữ' });
      await language.click();
      assert.equal(await language.getAttribute('aria-selected'), 'true');
      await capture(page, 'settings-appearance', width);
    });
  }

  const heroSections = [
    ['Trang chủ', 'Trình chỉnh sửa Hero trang chủ', 'Nền'],
    ['Dashboard', 'Chỉnh sửa Hero Dashboard', 'Hình nền'],
    ['Chủ nhiệm', 'Chỉnh sửa Hero Chủ nhiệm', 'Hình nền'],
    ['Sổ điểm', 'Chỉnh sửa Hero Sổ điểm', 'Hình nền'],
    ['Kiểm tra', 'Chỉnh sửa Hero Kiểm tra', null],
  ];
  for (const [width, height] of [[320, 568], [1440, 900]]) {
    for (const [section, label, backgroundTab] of heroSections) {
      await run('settings-hero-' + section, width, height, 'admin', 'settings', async page => {
        await page.getByRole('button', { name: /Quản lý Hero Tải ảnh/ }).click();
        const manager = page.getByRole('region', { name: 'Quản lý Hero' });
        const launcher = manager.getByRole('article').filter({
          has: page.getByRole('heading', { name: section, exact: true }),
        }).getByRole('button', { name: 'Chỉnh sửa Hero', exact: true });
        await launcher.click();

        const dialog = page.getByRole('dialog', { name: label, exact: true });
        const close = dialog.getByRole('button', { name: /^Đóng/ });
        await dialog.waitFor();
        await assertBounds(close);
        if (backgroundTab) {
          await dialog.getByRole('button', { name: backgroundTab, exact: true }).click();
        } else {
          await dialog.getByRole('heading', { name: 'Ảnh hoặc video nền' }).click();
        }
        await dialog.waitFor();
        await close.click();
        await dialog.waitFor({ state: 'hidden' });
        await manager.waitFor();
        await page.waitForFunction(el => document.activeElement === el, await launcher.elementHandle());
      });
    }
  }

  for (const route of disabled) {
    await run(route, 320, 568, 'admin', route, async page => {
      await page.getByRole('heading', { name: 'Mục này hiện không khả dụng' }).waitFor();
      const link = page.getByRole('link', { name: 'Về mục khả dụng' });
      await assertBounds(link);
      await capture(page, route, 320);
      await link.click();
      await page.getByRole('heading', { name: 'Mục này hiện không khả dụng' }).waitFor({ state: 'hidden' });
      await page.goBack();
      await page.getByRole('heading', { name: 'Mục này hiện không khả dụng' }).waitFor();
    });
  }

  await run('unknown-route', 1440, 900, 'admin', 'missing-ui-audit-probe', async page => {
    await page.getByRole('heading', { name: 'Không tìm thấy trang' }).waitFor();
    await page.reload();
    await page.getByRole('heading', { name: 'Không tìm thấy trang' }).waitFor();
  });
  await run('guest-redirect', 320, 568, 'guest', 'assessment-core', async page => {
    await page.waitForURL('**/#/login');
    await page.locator('.hue-page form').waitFor();
  });
  await run('student-denied', 320, 568, 'student', 'assessment-core', async page => {
    await page.getByRole('heading', { name: 'Chưa được cấp quyền' }).waitFor();
    assert.equal(await page.locator('.qb-v6-hero').count(), 0);
  });
  for (const width of [320, 1024, 1920, 2560, 3840]) {
    await run('footer-assets', width, width < 768 ? 568 : 1080, 'guest', 'home', async page => {
      const footer = page.locator('footer.hue-footer');
      const logos = await footer.locator('.hue-partners img').evaluateAll(async images => {
        await Promise.all(images.map(img => img.decode()));
        return images.map(img => ({ width: img.naturalWidth, height: img.naturalHeight }));
      });
      assert.equal(logos.length, 3);
      assert.ok(logos.every(logo => logo.width > 0 && logo.height > 0));
      const circle = await footer.locator('.hue-cambridge-crest').evaluate(el => {
        const rect = el.getBoundingClientRect();
        return { width: rect.width, height: rect.height, radius: getComputedStyle(el).borderRadius };
      });
      assert.ok(Math.abs(circle.width - circle.height) < 1 && circle.radius === '50%');
      assert.equal(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), true);
    });
  }
} finally {
  await browser.close();
  await writeFile(resolve(out, 'results.json'), JSON.stringify(results, null, 2) + '\n');
}
if (results.some(result => result.status === 'FAIL')) process.exitCode = 1;
