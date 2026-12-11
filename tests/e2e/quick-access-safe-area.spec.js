import { test, expect } from '@playwright/test';

const DEMO_SESSION_KEY = 'bes-offline-demo-user-v943';
const COLLISION_SELECTOR = [
  'button',
  'a[href]',
  'input',
  'select',
  'textarea',
  '[role="button"]',
  '[role="tab"]',
  '[role="gridcell"]',
  '[role="columnheader"]',
  'h1',
  'h2',
  'h3',
  'h4',
  'h5',
  'h6',
  'label',
  'th',
  'td',
].join(',');

function adminUser() {
  return {
    id: 'quick-access-safe-area-admin',
    authId: 'quick-access-safe-area-admin',
    role: 'admin',
    name: 'Quick Access Layout Admin',
    school: 'Brian English Regression',
    email: 'quick-access.safe-area@brianenglish.local',
    approved: true,
    createdAt: '2026-09-22T00:00:00.000Z',
    updatedAt: '2026-09-22T00:00:00.000Z',
    permissions: { mode: 'all', allowed: [] },
    provider: 'offline-demo',
    demo: true,
  };
}

async function installDemoSession(page) {
  await page.addInitScript(({ key, value }) => {
    window.localStorage.setItem(key, JSON.stringify(value));
    window.localStorage.setItem('bet-language', 'vi');
  }, { key: DEMO_SESSION_KEY, value: adminUser() });
}

async function getOcclusionReport(page, boundarySelector) {
  return page.evaluate(({ boundarySelector, collisionSelector }) => {
    const shell = document.querySelector('.app-shell');
    const main = document.querySelector('#bes-main-content');
    const boundaryElement = document.querySelector(boundarySelector);
    if (!shell || !main || !boundaryElement) {
      return { missing: true, shell: Boolean(shell), main: Boolean(main), boundary: Boolean(boundaryElement) };
    }

    const boundary = boundaryElement.getBoundingClientRect();
    const boundaryRight = boundary.right + 2;
    const overlaps = [];

    [...main.querySelectorAll(collisionSelector)].forEach((element) => {
      if (element.closest('[aria-hidden="true"]')) return;
      const style = window.getComputedStyle(element);
      if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity || 1) <= 0.01) return;
      if (style.position === 'fixed') return;

      const rect = element.getBoundingClientRect();
      if (rect.width < 2 || rect.height < 2) return;
      if (rect.right <= 0 || rect.left >= window.innerWidth) return;
      if (rect.left + 0.5 >= boundaryRight) return;

      overlaps.push({
        tag: element.tagName,
        text: String(element.textContent || element.getAttribute('aria-label') || '').trim().slice(0, 80),
        left: Math.round(rect.left),
        boundaryRight: Math.round(boundaryRight),
      });
    });

    return {
      missing: false,
      route: shell.dataset.route,
      state: shell.dataset.quickAccessState,
      safeMode: shell.dataset.quickAccessSafeMode,
      shift: Number(shell.dataset.quickAccessSafeShift || 0),
      boundaryRight: Math.round(boundaryRight),
      overlaps: overlaps.slice(0, 12),
    };
  }, { boundarySelector, collisionSelector: COLLISION_SELECTOR });
}

// Alt+Q is the dock's supported keyboard toggle in both reserve and overlay
// modes. Separate existing edge-hover tests still exercise pointer disclosure.
async function revealQuickAccess(page) {
  const root=page.locator('.bqa-root');
  await expect(root).toBeVisible();
  await page.mouse.move(700, 20);
  await page.locator('body').press('Escape');
  // After a context menu closes, allow the scheduled collapse to finish.
  await expect.poll(async()=>{
    const state=await root.getAttribute('class');
    return !state?.includes('is-collapsing');
  }).toBe(true);
  if(!(await root.getAttribute('class'))?.includes('is-open')){
    await page.keyboard.press('Alt+q');
  }
  await expect(root).toHaveClass(/is-open/);
  await expect(page.locator('.bqa-rail')).toBeInViewport();
}

const routes = [
  ['Ứng dụng', '#/apps', 'apps'],
  ['Dashboard', '#/dashboard', 'dashboard'],
  ['Chủ nhiệm', '#/homeroom', 'homeroom'],
  ['Báo cáo/TTCM', '#/tool/brian-team', 'tool'],
  ['Sổ điểm', '#/tool/gradebook-studio', 'tool'],
  ['Kho tài liệu', '#/resource-library', 'resource-library'],
  ['Ngân hàng câu hỏi', '#/assessment-core', 'assessment-core'],
  ['Cài đặt', '#/settings', 'settings'],
];

test.describe('Global Quick Access safe area', () => {
  test.beforeEach(async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 960 });
    await installDemoSession(page);
  });

  for (const [label, route, expectedRoute] of routes) {
    test(`${label}: collapsed rail never covers meaningful page content`, async ({ page }) => {
      await page.goto('/' + route);
      await expect(page.locator('.app-shell')).toHaveAttribute('data-route', expectedRoute);
      await expect(page.locator('.bqa-root')).toBeVisible();
      await expect(page.locator('.app-shell')).toHaveAttribute('data-quick-access-layout', 'true');
      await page.waitForTimeout(1100);

      const report = await getOcclusionReport(page, '.bqa-rail');
      expect(report.missing, JSON.stringify(report, null, 2)).toBe(false);
      if (report.safeMode) expect(['reserve', 'overlay']).toContain(report.safeMode);
      expect(report.overlaps, JSON.stringify(report, null, 2)).toEqual([]);
    });
  }

  test('Apps: hovering the rail fully expands the Quick Access panel', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.waitForTimeout(900);

    await page.locator('.bqa-rail').hover();
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);
    await page.waitForTimeout(330);

    const panelState = await page.locator('.bqa-panel').evaluate((panel) => {
      const style = getComputedStyle(panel);
      const rect = panel.getBoundingClientRect();
      const header = panel.querySelector('.bqa-panel-header');
      const headerStyle = header ? getComputedStyle(header) : null;
      return {
        visibility: style.visibility,
        opacity: Number(style.opacity),
        pointerEvents: style.pointerEvents,
        width: Math.round(rect.width),
        height: Math.round(rect.height),
        transform: style.transform,
        headerOpacity: Number(headerStyle?.opacity || 0),
      };
    });

    expect(panelState.visibility).toBe('visible');
    expect(panelState.opacity).toBeGreaterThan(0.99);
    expect(panelState.pointerEvents).toBe('auto');
    expect(panelState.width).toBeGreaterThanOrEqual(310);
    expect(panelState.height).toBeGreaterThan(380);
    expect(panelState.headerOpacity).toBeGreaterThan(0.99);
    expect(panelState.transform === 'none' || panelState.transform.includes('matrix(1')).toBeTruthy();
  });

  test('Apps: pointer reversal remains stable during Quick Access motion', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.waitForTimeout(700);

    await page.locator('.bqa-rail').hover();
    await page.waitForTimeout(90);
    await page.mouse.move(900, 700);
    await page.waitForTimeout(80);
    await page.locator('.bqa-rail').hover();
    await page.waitForTimeout(280);

    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);
    const state = await page.locator('.bqa-panel').evaluate((panel) => {
      const style = getComputedStyle(panel);
      const rect = panel.getBoundingClientRect();
      return {
        opacity: Number(style.opacity),
        width: Math.round(rect.width),
        visibility: style.visibility,
      };
    });

    expect(state.visibility).toBe('visible');
    expect(state.opacity).toBeGreaterThan(0.98);
    expect(state.width).toBeGreaterThanOrEqual(310);
  });

  test('V5 web-only: mobile presentation never mounts the desktop Quick Access rail', async ({ page }) => {
    await page.addInitScript(() => localStorage.setItem('bes-presentation-override', 'mobile'));
    await page.goto('/#/apps');

    await expect(page.locator('.app-shell')).toHaveAttribute('data-presentation', 'mobile');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-quick-access-layout', 'false');
    await expect(page.locator('.bqa-root')).toHaveCount(0);
    await expect(page.locator('.bes-mobile-bottomnav')).toBeVisible();
  });

  test('V4.7: Command Palette opens with Ctrl/Cmd+K and returns permission-aware apps', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');

    const palette=page.locator('.global-command-palette.command-v21');
    await expect(palette).toBeVisible();
    const input=palette.locator('.command-v21-header input');
    await expect(input).toBeFocused();
    await input.fill('Dashboard');
    const result=palette.locator('.command-v21-result-main').filter({hasText:/Bảng điều hành|Work Dashboard/i}).first();
    await expect(result).toBeVisible();
    await result.click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route','dashboard');
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await expect(palette).toBeVisible();

    await page.keyboard.press('Escape');
    await expect(palette).toBeHidden();
  });

  test('V2: Focus mode hides the resting rail and edge hover restores it', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.locator('.bqa-rail').hover();
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);

    await page.locator('.bqa-mode-switch button').nth(2).click();
    await page.mouse.move(900, 700);
    await page.waitForTimeout(500);
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-sidebar-mode', 'focus');

    const resting = await page.locator('.bqa-rail').evaluate((rail) => {
      const style = getComputedStyle(rail);
      return { opacity: Number(style.opacity), transform: style.transform };
    });
    expect(resting.opacity).toBeLessThan(0.1);

    await page.locator('.bqa-edge-trigger').hover({ force: true });
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);
    await page.waitForTimeout(300);
    const openedOpacity = await page.locator('.bqa-rail').evaluate((rail) => Number(getComputedStyle(rail).opacity));
    expect(openedOpacity).toBeGreaterThan(0.95);
  });

  test('V2: quick actions are available from a shortcut row', async ({ page }) => {
    await page.goto('/#/apps');
    await page.locator('.bqa-rail').hover();
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);

    const more = page.locator('.bqa-item-more').first();
    await more.click();
    await expect(page.locator('.bqa-action-sheet')).toBeVisible();
    await expect(page.locator('.bqa-action-sheet [role="menuitem"]').first()).toBeVisible();
  });

  test('Dashboard: collapsed Quick Access panel leaves no visible ghost beside the rail', async ({ page }) => {
    await page.goto('/#/dashboard');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.waitForTimeout(1100);

    await expect(page.locator('.bqa-root')).toHaveClass(/is-collapsed/);
    await expect(page.locator('.bqa-root')).not.toHaveClass(/is-collapsing/);
    await expect(page.locator('.bqa-panel')).toBeHidden();

    const state = await page.locator('.bqa-panel').evaluate((panel) => {
      const style = getComputedStyle(panel);
      const header = panel.querySelector('.bqa-panel-header');
      const headerStyle = header ? getComputedStyle(header) : null;
      return {
        visibility: style.visibility,
        opacity: Number(style.opacity),
        pointerEvents: style.pointerEvents,
        headerVisibility: headerStyle?.visibility || '',
        headerOpacity: Number(headerStyle?.opacity || 0),
      };
    });

    expect(state.visibility).toBe('hidden');
    expect(state.opacity).toBe(0);
    expect(state.pointerEvents).toBe('none');
    expect(state.headerOpacity).toBe(0);
  });

  test('V4.1: Adaptive Dock applies proximity distances without changing rail geometry', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    const buttons = page.locator('.bqa-rail-items[data-adaptive-dock="true"] .bqa-rail-button');
    await expect(buttons).toHaveCount(await buttons.count());
    expect(await buttons.count()).toBeGreaterThanOrEqual(3);

    const railBefore = await page.locator('.bqa-rail').evaluate((rail) => {
      const rect = rail.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    });

    await buttons.nth(2).hover();
    await page.waitForTimeout(220);

    await expect(buttons.nth(2)).toHaveAttribute('data-dock-distance', '0');
    await expect(buttons.nth(1)).toHaveAttribute('data-dock-distance', '1');
    await expect(buttons.nth(0)).toHaveAttribute('data-dock-distance', '2');

    // Headless browser pointer-capability media queries can report coarse/none
    // even though hover() is available. The DOM proximity contract is therefore
    // asserted here; the transform values themselves are covered by the static
    // V4.1 CSS contract checks.
    const railAfter = await page.locator('.bqa-rail').evaluate((rail) => {
      const rect = rail.getBoundingClientRect();
      return { left: rect.left, right: rect.right, width: rect.width };
    });
    expect(Math.abs(railAfter.width - railBefore.width)).toBeLessThan(0.5);
    expect(Math.abs(railAfter.left - railBefore.left)).toBeLessThan(0.5);
  });

  test('V4.2: live status capsules render API-driven status and progress through Action Dock aliases', async ({ page }) => {
    await page.goto('/#/dashboard');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => typeof window.BrianQuickAccessCapsules?.set)).toBe('function');

    await page.evaluate(() => {
      window.BrianQuickAccessCapsules.set({
        itemId: 'route:dashboard',
        label: 'Hôm nay',
        text: '3 cập nhật mới',
        tone: 'warning',
        progress: 40,
      });
    });

    const todayButton = page.locator('.bqa-rail-button[aria-label="Hôm nay"]');
    await todayButton.hover();
    await page.waitForTimeout(180);

    const capsule = page.locator('.bqa-status-capsule');
    await expect(capsule).toBeVisible();
    await expect(capsule).toContainText('Hôm nay');
    await expect(capsule).toContainText('3 cập nhật mới');
    await expect(capsule).toHaveClass(/is-warning/);

    const progress = await capsule.locator('.bqa-status-capsule-progress > i').evaluate((bar) => getComputedStyle(bar).width);
    expect(Number.parseFloat(progress)).toBeGreaterThan(0);

    await page.evaluate(() => window.BrianQuickAccessCapsules?.clear?.('route:dashboard'));
    await page.mouse.move(800, 700);
    await page.waitForTimeout(160);
    await expect(capsule).toBeHidden();
  });

  test('V4.3: Quick Peek exposes contextual actions without opening the app first', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    const attendanceButton = page.locator('.bqa-rail-button[aria-label="Điểm danh nhanh"]');
    await attendanceButton.hover();
    await page.waitForTimeout(460);

    const peek = page.locator('.bqa-peek-card');
    await expect(peek).toBeVisible();
    await expect(peek).toContainText('Điểm danh nhanh');

    const actions = peek.locator('.bqa-peek-actions');
    await expect(actions).toBeVisible();
    await expect(actions.getByRole('button', { name: /Điểm danh (ngay|lớp gần nhất)/i })).toBeVisible();
    await expect(peek.locator('.bqa-peek-open')).toBeVisible();
  });

  test('V4.6: notification center aggregates permitted Quick Access updates', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    await page.evaluate(() => {
      window.BrianQuickAccessNotifications?.push?.({
        id: 'qa-notification-center-test',
        itemId: 'route:apps',
        title: 'Ứng dụng',
        text: 'Có 2 cập nhật cần xem',
        tone: 'warning',
      });
    });

    const bell = page.locator('.bqa-rail-notifications');
    await expect(bell).toBeVisible();
    await expect(bell).toContainText('1');
    await bell.click();

    const center = page.locator('.bqa-notification-center');
    await expect(center).toBeVisible();
    await expect(center).toContainText('Thông báo');
    await expect(center).toContainText('Ứng dụng');
    await expect(center).toContainText('Có 2 cập nhật cần xem');

    await page.evaluate(() => window.BrianQuickAccessNotifications?.clear?.('qa-notification-center-test'));
    await page.waitForTimeout(120);
    await expect(page.locator('.bqa-rail-notifications')).toBeHidden();
  });

  test('V4.8: workflow bundles persist selected steps and resume one step at a time', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    const workflowButton = page.locator('.bqa-rail-workflows');
    await expect(workflowButton).toBeVisible();
    await workflowButton.click();

    const center = page.locator('.bqa-workflow-center');
    await expect(center).toBeVisible();
    await center.locator('input[type="text"]').fill('Buổi sáng');

    const picker = center.locator('.bqa-workflow-picker');
    await picker.getByRole('button', { name: /Dashboard/i }).click();
    await picker.getByRole('button', { name: /Ứng dụng/i }).click();
    await expect(center.locator('.bqa-workflow-builder-head')).toContainText('2/5');

    await center.locator('.bqa-workflow-save').click();
    const card = center.locator('.bqa-workflow-card').filter({ hasText: 'Buổi sáng' });
    await expect(card).toBeVisible();
    await expect(card).toContainText('2 bước');

    await card.getByRole('button', { name: /Bắt đầu/i }).click();
    await expect(page).toHaveURL(/#\/dashboard/);

    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.locator('.bqa-rail-workflows').click();
    const active = page.locator('.bqa-workflow-active');
    await expect(active).toBeVisible();
    await expect(active).toContainText('Buổi sáng');
    await expect(active).toContainText('1/2');
    await expect(active).toContainText('Ứng dụng');

    const stored = await page.evaluate(() => {
      const key = Object.keys(sessionStorage).find((candidate) => candidate.startsWith('bes-quick-access-workflow-run:'));
      return key ? JSON.parse(sessionStorage.getItem(key) || 'null') : null;
    });
    expect(stored?.nextIndex).toBe(1);
  });

  test('V4.9: time-aware workspace shows local-time priorities and can be disabled per account', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    await page.locator('.bqa-rail').hover();
    const timeAware = page.locator('.bqa-time-aware');
    await expect(timeAware).toBeVisible();
    await expect(timeAware).toHaveAttribute('data-time-band', /morning|teaching|wrapup|quiet/);
    await expect(timeAware.locator('.bqa-time-aware-items button')).toHaveCount(3);

    await page.locator('.bqa-rail-settings').click();
    const customizer = page.locator('.bqa-customizer');
    await expect(customizer).toBeVisible();

    const toggle = customizer.locator('.bqa-personalize-toggle').filter({ hasText: 'Ưu tiên theo thời gian' });
    const checkbox = toggle.locator('input[type="checkbox"]');
    await expect(checkbox).toBeChecked();
    await checkbox.uncheck();
    await expect(checkbox).not.toBeChecked();

    await page.locator('.bqa-done').click();
    await page.locator('.bqa-rail').hover();
    await expect(page.locator('.bqa-time-aware')).toHaveCount(0);
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-time-aware', 'false');
  });

  test('V4.10: classroom presentation mode masks sensitive chrome and restores it on exit', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    await page.evaluate(() => {
      window.BrianQuickAccessNotifications?.push?.({
        id: 'qa-classroom-private-alert',
        itemId: 'route:apps',
        title: 'Cập nhật nội bộ',
        text: 'Thông báo riêng cho giáo viên',
        tone: 'warning',
      });
    });

    await expect(page.locator('.bqa-rail-notifications')).toBeVisible();

    const accountName = page.locator('.brian-nav__account > strong');
    if (await accountName.count()) await expect(accountName).toBeVisible();

    const presentation = page.locator('.bqa-rail-classroom');
    await expect(presentation).toBeVisible();
    await presentation.click();

    const root = page.locator('.bqa-root');
    await expect(root).toHaveAttribute('data-classroom-mode', 'true');
    await expect(root).toHaveClass(/is-classroom-mode/);
    await expect(page.locator('html')).toHaveAttribute('data-brian-classroom-mode', 'true');
    await expect(page.locator('.bqa-classroom-banner')).toBeVisible();

    await expect(page.locator('.bqa-rail-notifications')).toBeHidden();
    await expect(page.locator('.bqa-rail-workflows')).toBeHidden();
    await expect(page.locator('.bqa-rail-button[aria-label="Báo cáo"]')).toHaveCount(0);
    await expect(page.locator('.bqa-rail-button[aria-label="TTCM"]')).toHaveCount(0);
    await expect(page.locator('.bqa-rail-button[aria-label="Kế hoạch"]')).toHaveCount(0);

    const reportTab = page.locator('.brian-nav__reports-tab');
    if (await reportTab.count()) await expect(reportTab).toBeHidden();
    const ttcmTab = page.locator('.brian-nav__ttcm-tab');
    if (await ttcmTab.count()) await expect(ttcmTab).toBeHidden();
    const globalBell = page.locator('.brian-nav__bell');
    if (await globalBell.count()) await expect(globalBell).toBeHidden();
    if (await accountName.count()) await expect(accountName).toBeHidden();

    const stored = await page.evaluate(() => {
      const key = Object.keys(sessionStorage).find((candidate) => candidate.startsWith('bes-quick-access-classroom-mode:'));
      return key ? sessionStorage.getItem(key) : null;
    });
    expect(stored).toBe('true');

    await presentation.click();
    await expect(root).toHaveAttribute('data-classroom-mode', 'false');
    await expect(page.locator('html')).toHaveAttribute('data-brian-classroom-mode', 'false');
    await expect(page.locator('.bqa-classroom-banner')).toHaveCount(0);
    if (await accountName.count()) await expect(accountName).toBeVisible();

    await page.evaluate(() => window.BrianQuickAccessNotifications?.clear?.('qa-classroom-private-alert'));
  });

  test('V4.11: sidebar themes switch instantly and persist for the account', async ({ page }) => {
    await page.goto('/#/apps');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-theme-style', 'glass');

    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-rail-settings').click();

    const customizer = page.locator('.bqa-customizer');
    await expect(customizer).toBeVisible();
    const themes = customizer.locator('.bqa-theme-picker');
    await expect(themes).toBeVisible();
    await expect(themes.locator('> button')).toHaveCount(4);

    const colorTheme = themes.locator('> button').filter({ hasText: 'Color' });
    await colorTheme.click();
    await expect(root).toHaveAttribute('data-theme-style', 'color');
    await expect(colorTheme).toHaveClass(/is-active/);

    await page.locator('.bqa-done').click();
    await page.reload();
    await expect(page.locator('.bqa-root')).toBeVisible();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-theme-style', 'color');

    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-rail-settings').click();
    const paperTheme = page.locator('.bqa-theme-picker > button').filter({ hasText: 'Paper' });
    await paperTheme.click();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-theme-style', 'paper');
  });

  test('V4.12: spatial memory restores device workspace, fixed-left edge, last app and panel position', async ({ page }) => {
    await page.goto('/#/apps');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-spatial-memory', 'true');

    await page.locator('.bqa-rail').hover();
    const workspaceTabs = page.locator('.bqa-workspace-tabs');
    await workspaceTabs.getByRole('button', { name: 'Chủ nhiệm', exact: true }).click();
    await expect(root).toHaveAttribute('data-workspace', 'homeroom');

    const panel = page.locator('.bqa-panel');
    await panel.evaluate((element) => {
      element.scrollTop = Math.min(24, Math.max(0, element.scrollHeight - element.clientHeight));
      element.dispatchEvent(new Event('scroll', { bubbles: true }));
    });
    await page.waitForTimeout(180);

    await page.locator('.bqa-rail-settings').click();
    const customizer = page.locator('.bqa-customizer');
    await expect(customizer).toBeVisible();
    const contextControl = customizer.locator('.bqa-context-memory-control');
    await expect(contextControl).toBeVisible();
    const contextCheckbox = contextControl.locator('input[type="checkbox"]');
    await expect(contextCheckbox).toBeChecked();
    await contextCheckbox.uncheck();

    const spatialControl = customizer.locator('.bqa-spatial-control');
    await expect(spatialControl).toBeVisible();
    await expect(spatialControl.locator('input[type="checkbox"]')).toBeChecked();

    await expect(customizer.getByRole('button', { name: 'Phải', exact: true })).toHaveCount(0);
    await expect(root).toHaveAttribute('data-side', 'left');
    await page.locator('.bqa-done').click();

    await page.locator('.bqa-rail-button[aria-label="Hôm nay"]').click();
    await expect(page).toHaveURL(/#\/dashboard/);
    await page.waitForTimeout(180);

    const stored = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((candidate) => candidate.startsWith('bes-quick-access-spatial-v1:'));
      return key ? JSON.parse(localStorage.getItem(key) || 'null') : null;
    });
    expect(stored?.workspace).toBe('homeroom');
    expect(stored?.side).toBe('left');
    expect(stored?.lastItemId).toBe('action:today');
    expect(Object.keys(stored?.scroll || {}).length).toBeGreaterThan(0);

    await page.reload();
    await expect(page.locator('.bqa-root')).toBeVisible();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'homeroom');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-side', 'left');

    await page.locator('.bqa-edge-trigger').hover({ force: true });
    await page.waitForTimeout(420);
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);
    await page.locator('.bqa-rail-settings').click();
    const resetSpatial = page.locator('.bqa-spatial-control').getByRole('button', { name: 'Quên bố cục thiết bị' });
    await resetSpatial.click();
    // V4.13 preserves the current workspace as the account fallback when
    // route-context memory is disabled, so clearing device spatial state must
    // reset side/scroll without unexpectedly jumping workspace tabs.
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'homeroom');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-side', 'left');
  });

  test('V4.13: route workspace memory restores a different workspace for each page context', async ({ page }) => {
    await page.goto('/#/apps');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-context-memory', 'true');
    await expect(root).toHaveAttribute('data-context-key', 'apps');

    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-workspace-tabs').getByRole('button', { name: 'Chủ nhiệm', exact: true }).click();
    await expect(root).toHaveAttribute('data-workspace', 'homeroom');

    await page.goto('/#/dashboard');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-context-key', 'dashboard');
    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-workspace-tabs').getByRole('button', { name: 'Giảng dạy', exact: true }).click();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'teaching');

    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-context-key', 'apps');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'homeroom');

    await page.goto('/#/dashboard');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-context-key', 'dashboard');
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'teaching');

    const stored = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((candidate) => candidate.startsWith('bes-quick-access-context-v1:'));
      return key ? JSON.parse(localStorage.getItem(key) || '{}') : {};
    });
    expect(stored.apps).toBe('homeroom');
    expect(stored.dashboard).toBe('teaching');

    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-rail-settings').click();
    const control = page.locator('.bqa-context-memory-control');
    await expect(control).toBeVisible();
    await expect(control.locator('input[type="checkbox"]')).toBeChecked();
    await control.getByRole('button', { name: 'Quên ngữ cảnh đã nhớ' }).click();

    const cleared = await page.evaluate(() => {
      const key = Object.keys(localStorage).find((candidate) => candidate.startsWith('bes-quick-access-context-v1:'));
      return key ? JSON.parse(localStorage.getItem(key) || '{}') : {};
    });
    expect(cleared).toEqual({});
  });

  test('V4.13.1: Quick Access is permanently locked to the left edge', async ({ page }) => {
    await page.goto('/#/dashboard');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();
    await expect(root).toHaveAttribute('data-side', 'left');

    await page.locator('.bqa-rail').hover();
    await page.locator('.bqa-rail-settings').click();
    const customizer = page.locator('.bqa-customizer');
    await expect(customizer).toBeVisible();
    await expect(customizer.getByText('Vị trí', { exact: true })).toHaveCount(0);
    await expect(customizer.getByRole('button', { name: 'Phải', exact: true })).toHaveCount(0);
    await page.locator('.bqa-done').click();

    // Even legacy saved "right" values must be normalized back to left.
    await page.evaluate(() => {
      const key = Object.keys(localStorage).find((candidate) => candidate.startsWith('bes-quick-access-v1:'));
      if (!key) return;
      const value = JSON.parse(localStorage.getItem(key) || '{}');
      localStorage.setItem(key, JSON.stringify({ ...value, side: 'right', updatedAt: Date.now() + 1000 }));
    });
    await page.reload();
    await expect(page.locator('.bqa-root')).toBeVisible();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-side', 'left');

    await page.locator('.bqa-edge-trigger').hover({ force: true });
    await page.waitForTimeout(420);
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);

    const geometry = await page.evaluate(() => {
      const rail = document.querySelector('.bqa-rail')?.getBoundingClientRect();
      const panel = document.querySelector('.bqa-panel')?.getBoundingClientRect();
      const trigger = document.querySelector('.bqa-edge-trigger')?.getBoundingClientRect();
      return {
        rail: rail ? { left: rail.left, right: rail.right } : null,
        panel: panel ? { left: panel.left, right: panel.right } : null,
        trigger: trigger ? { left: trigger.left, right: trigger.right } : null,
      };
    });

    expect(geometry.rail).not.toBeNull();
    expect(geometry.panel).not.toBeNull();
    expect(geometry.trigger).not.toBeNull();
    expect(geometry.rail.left).toBeGreaterThanOrEqual(6);
    expect(geometry.rail.left).toBeLessThanOrEqual(10);
    expect(geometry.panel.left).toBeGreaterThanOrEqual(geometry.rail.right - 1);
    expect(geometry.trigger.left).toBeLessThanOrEqual(1);
    expect(geometry.trigger.right).toBeLessThan(30);
  });

  test('compact panel hides inline search, current context and Working Now', async ({ page }) => {
    await page.goto('/#/settings');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();

    await page.locator('.bqa-rail').hover();
    await expect(root).toHaveClass(/is-open/);

    await expect(page.locator('.bqa-command-search')).toHaveCount(0);
    await expect(page.locator('.bqa-context-banner')).toHaveCount(0);
    await expect(page.locator('.bqa-smart-section.is-working')).toHaveCount(0);
    await expect(page.getByText('Đang làm', { exact: true })).toHaveCount(0);

    // The compact panel still keeps the core shortcut list.
    await expect(page.locator('.bqa-panel-list')).toBeVisible();

    // Search remains available only through the full-screen command palette.
    await page.keyboard.press(process.platform === 'darwin' ? 'Meta+K' : 'Control+K');
    await expect(page.locator('.global-command-palette.command-v21')).toBeVisible();
  });

  test('global footer follows the same Quick Access safe area', async ({ page }) => {
    await page.goto('/#/apps');
    const root = page.locator('.bqa-root');
    const shell = page.locator('.app-shell');
    const rail = page.locator('.bqa-rail');
    const footer = page.locator('footer[data-app-shell-footer="true"]');

    await expect(root).toBeVisible();
    await expect(footer).toBeVisible();
    await page.waitForTimeout(950);

    const restGeometry = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell');
      const rail = document.querySelector('.bqa-rail');
      const footer = document.querySelector('footer[data-app-shell-footer="true"]');
      if (!shell || !rail || !footer) return null;
      const railRect = rail.getBoundingClientRect();
      const footerRect = footer.getBoundingClientRect();
      return {
        safeMode: shell.dataset.quickAccessSafeMode || '',
        shift: Number(shell.dataset.quickAccessSafeShift || 0),
        railRight: railRect.right,
        footerLeft: footerRect.left,
      };
    });

    expect(restGeometry).toBeTruthy();
    if (restGeometry.safeMode === 'reserve') {
      expect(restGeometry.shift).toBeGreaterThan(0);
      expect(restGeometry.footerLeft).toBeGreaterThanOrEqual(restGeometry.railRight + 8);
    }

    await rail.hover();
    await expect(root).toHaveClass(/is-open/);
    await page.locator('.bqa-mode-switch button').nth(1).click();
    await expect(root).toHaveClass(/is-pinned/);
    await expect(shell).toHaveAttribute('data-quick-access-state', 'pinned');
    await page.waitForTimeout(900);

    const pinnedGeometry = await page.evaluate(() => {
      const shell = document.querySelector('.app-shell');
      const panel = document.querySelector('.bqa-panel');
      const footer = document.querySelector('footer[data-app-shell-footer="true"]');
      if (!shell || !panel || !footer) return null;
      const panelRect = panel.getBoundingClientRect();
      const footerRect = footer.getBoundingClientRect();
      return {
        safeMode: shell.dataset.quickAccessSafeMode || '',
        shift: Number(shell.dataset.quickAccessSafeShift || 0),
        panelRight: panelRect.right,
        footerLeft: footerRect.left,
      };
    });

    expect(pinnedGeometry).toBeTruthy();
    expect(pinnedGeometry.safeMode).toBe('reserve');
    expect(pinnedGeometry.shift).toBeGreaterThan(0);
    expect(pinnedGeometry.footerLeft).toBeGreaterThanOrEqual(pinnedGeometry.panelRight + 8);
  });

  test('Action Dock: untouched legacy defaults migrate to task-first teacher actions', async ({ page }) => {
    await page.addInitScript(() => {
      localStorage.setItem('bes-quick-access-v1:quick-access-safe-area-admin', JSON.stringify({
        version: 10,
        items: [
          'route:dashboard',
          'route:apps',
          'route:homeroom',
          'tool:gradebook-studio',
          'action:reports',
          'action:ttcm',
          'action:attendance',
          'action:schedule',
          'route:assessment-core',
          'route:resource-library',
        ],
        recent: [],
        workspace: 'all',
        mode: 'auto',
        size: 'm',
        motion: 'fluid',
        density: 'comfortable',
        side: 'left',
        theme: 'glass',
        hoverDelay: 220,
        labels: true,
        workflows: [],
        timeAware: true,
        spatialMemory: true,
        contextMemory: true,
        pinned: false,
        updatedAt: Date.now() + 60_000,
      }));
    });

    await page.goto('/#/dashboard');
    const rail = page.locator('.bqa-rail');
    await expect(rail).toBeVisible();

    for (const label of [
      'Hôm nay',
      'Điểm danh nhanh',
      'Soạn đề nhanh',
      'Ngân hàng câu hỏi',
      'Học sinh cần chú ý',
      'Sổ điểm nhanh',
      'TTCM hôm nay',
      'Kho học liệu',
      'TextLab / Công cụ',
    ]) {
      await expect(rail.locator(`.bqa-rail-button[title="${label}"]`)).toBeVisible();
    }

    await expect(rail.locator('.bqa-rail-button[title="Ứng dụng"]')).toHaveCount(0);
    await expect(rail.locator('.bqa-rail-button[title="Chủ nhiệm"]')).toHaveCount(0);

    await revealQuickAccess(page);
    await expect(page.locator('.bqa-panel-header')).toContainText(/(?:Brian|AUGUSTVERSE|@augustophile) Action Dock/i);

    await rail.locator('.bqa-rail-button[title="Soạn đề nhanh"]').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'assessment-core');
  });

  test('Action Dock: native teacher intents land on the exact working surfaces', async ({ page }) => {
    await page.goto('/#/apps');
    const rail = page.locator('.bqa-rail');
    await expect(rail).toBeVisible();

    await rail.locator('.bqa-rail-button[title="Hôm nay"]').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'dashboard');
    await expect(page.locator('#dashboard-calendar')).toBeVisible();
    await expect.poll(async () => page.evaluate(() => sessionStorage.getItem('bes-dashboard-focus-on-load'))).toBeNull();

    await page.goto('/#/apps');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'apps');
    await page.locator('.bqa-rail-button[title="Soạn đề nhanh"]').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'assessment-core');
    await expect(page.locator('.qb-builder')).toBeVisible({ timeout: 15000 });
    await expect(page.locator('.qb-builder')).toContainText('Tạo đề từ ngân hàng');
    await expect.poll(async () => page.evaluate(() => sessionStorage.getItem('bes-assessment-quick-create-on-load'))).toBeNull();

    await page.goto('/#/apps');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'apps');
    await page.locator('.bqa-rail-button[title="Học sinh cần chú ý"]').click();
    await expect(page).toHaveURL(/#\/student-support\?tab=alerts/);
    await expect(page.locator('.student-support-tabs button.is-active')).toContainText('Cảnh báo');

    await page.goto('/#/apps');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'apps');
    await page.locator('.bqa-rail-button[title="Điểm danh nhanh"]').click();
    // The route canonicalizes the default quick tab to #/attendance.
    await expect(page).toHaveURL(/#\/attendance(?:\?tab=quick)?$/);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'attendance');
    await expect(page.locator('.attendance-shell.is-standalone')).toBeVisible();
    await expect(page.locator('.attendance-tabs button.is-active')).toContainText('Điểm danh');
    await expect(page.locator('html')).not.toHaveClass(/bes-attendance-open/);
  });

  test('V6: active app exposes contextual quick actions without changing the fixed-left rail', async ({ page }) => {
    await page.goto('/#/dashboard');
    const active = page.locator('.bqa-rail-button.is-active').first();
    await expect(active).toBeVisible();
    await active.hover();
    await expect(page.locator('.bqa-active-actions')).toBeVisible();
    await expect(page.locator('.bqa-active-actions button')).toHaveCount(2);
    const rootSide = await page.locator('.bqa-root').getAttribute('data-side');
    expect(rootSide || 'left').toBe('left');
  });

  test('V6: Progress Ring reflects app progress from the existing capsule API', async ({ page }) => {
    await page.goto('/#/dashboard');
    const active = page.locator('.bqa-rail-button.is-active').first();
    await expect(active).toBeVisible();
    await expect.poll(async () => page.evaluate(() => typeof window.BrianQuickAccessCapsules?.set)).toBe('function');
    await page.evaluate(() => {
      window.BrianQuickAccessCapsules.set({
        itemId: 'route:dashboard',
        label: 'Dashboard',
        text: 'Đang đồng bộ',
        progress: 64,
      });
    });
    await expect(active).toHaveClass(/has-progress/);
    await expect(active.locator('.bqa-progress-ring')).toHaveAttribute('aria-label', '64%');
  });

  test('V6: Smart Overflow keeps active app visible on short desktop viewports', async ({ page }) => {
    await page.setViewportSize({ width: 1280, height: 640 });
    await page.goto('/#/dashboard');
    const root = page.locator('.bqa-root');
    await expect(root).toBeVisible();
    const overflowCount = Number(await root.getAttribute('data-overflow-count') || 0);
    expect(overflowCount).toBeGreaterThan(0);
    await expect(page.locator('.bqa-rail-button.is-active')).toBeVisible();
    await page.locator('.bqa-rail-overflow').click();
    await expect(page.locator('.bqa-overflow-popover')).toBeVisible();
  });

  test('V6: Workspace Switcher changes rail workspace without moving the sidebar', async ({ page }) => {
    await page.goto('/#/apps');
    await page.locator('.bqa-rail-workspace').click();
    await expect(page.locator('.bqa-workspace-popover')).toBeVisible();
    const teaching = page.locator('.bqa-workspace-popover button').filter({ hasText: 'Giảng dạy' });
    await teaching.click();
    await expect(page.locator('.bqa-root')).toHaveAttribute('data-workspace', 'teaching');
    const left = await page.locator('.bqa-rail').evaluate((rail) => Math.round(rail.getBoundingClientRect().left));
    expect(left).toBeLessThanOrEqual(20);
  });

  test('V6: Drag-to-App Handoff publishes a consumable packet', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-rail-button').first()).toBeVisible();
    await expect.poll(async () => page.evaluate(() => typeof window.BrianQuickAccessHandoff?.peek)).toBe('function');
    await page.evaluate(() => {
      window.__v6HandoffSeen = null;
      window.addEventListener('bes-quick-access-handoff', (event) => {
        window.__v6HandoffSeen = {
          targetItemId: event.detail?.targetItemId || '',
          kind: event.detail?.kind || '',
          text: event.detail?.text || '',
        };
      }, { once: true });
      const target = document.querySelector('.bqa-rail-button');
      const transfer = new DataTransfer();
      transfer.setData('text/plain', 'https://example.com/brian-v6');
      transfer.setData('text/uri-list', 'https://example.com/brian-v6');
      target.dispatchEvent(new DragEvent('dragover', { bubbles: true, cancelable: true, dataTransfer: transfer }));
      target.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    });
    await expect.poll(async () => page.evaluate(() => window.__v6HandoffSeen?.kind || '')).toBe('url');
    const packet = await page.evaluate(() => window.BrianQuickAccessHandoff.peek());
    expect(packet?.targetItemId).toBeTruthy();
    expect(packet?.url).toBe('https://example.com/brian-v6');
  });

  test('V6: Attention Halo escalates independently from numeric badges', async ({ page }) => {
    await page.goto('/#/dashboard');
    const active = page.locator('.bqa-rail-button.is-active').first();
    await expect(active).toBeVisible();
    await expect.poll(async () => page.evaluate(() => typeof window.BrianQuickAccessHealth?.set)).toBe('function');
    await page.evaluate(() => window.BrianQuickAccessHealth.set('route:dashboard', 'error', 'Regression attention test'));
    await expect(active).toHaveAttribute('data-attention-level', '3');
    await expect(active.locator('.bqa-attention-halo.level-3')).toBeVisible();
  });

  test('V6: App State Bookmark saves exact app state and restores it from the rail mark', async ({ page }) => {
    await page.goto('/#/dashboard');
    const todayButton = page.locator('.bqa-rail-button[title="Hôm nay"]');
    await expect(todayButton).toBeVisible();
    await page.keyboard.press('Control+Shift+S');
    await expect.poll(async () => Number(await page.locator('.bqa-root').getAttribute('data-bookmark-count') || 0)).toBeGreaterThan(0);
    await expect(todayButton.locator('.bqa-bookmark-mark')).toBeVisible();

    await page.goto('/#/apps');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'apps');
    await todayButton.locator('.bqa-bookmark-mark').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'dashboard');
  });

  test('V6: configurable double-click action keeps single click semantics separate', async ({ page }) => {
    await page.goto('/#/dashboard');
    const todayButton = page.locator('.bqa-rail-button[title="Hôm nay"]');
    await expect(todayButton).toBeVisible();
    await todayButton.click({ button: 'right' });
    const config = page.locator('.bqa-double-click-config select');
    await expect(config).toBeVisible();
    await config.selectOption('today-gradebook');
    await page.keyboard.press('Escape');
    await revealQuickAccess(page);
    await todayButton.dblclick();
    await expect.poll(async () => page.evaluate(() => window.location.hash)).toBe('#/tool/gradebook-studio');
  });

  test('V6: Command Drop Zone adds an allowed shortcut while Alt precision mode is held', async ({ page }) => {
    await page.addInitScript(() => {
      const key = 'bes-quick-access-v1:quick-access-safe-area-admin';
      localStorage.setItem(key, JSON.stringify({
        version: 10,
        items: ['route:dashboard', 'route:apps', 'route:homeroom'],
        recent: [],
        workspace: 'all',
        mode: 'auto',
        size: 'm',
        motion: 'fluid',
        density: 'comfortable',
        side: 'left',
        theme: 'glass',
        hoverDelay: 220,
        labels: true,
        workflows: [],
        timeAware: true,
        spatialMemory: true,
        contextMemory: true,
        pinned: false,
        updatedAt: 0,
      }));
    });
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();
    await page.keyboard.down('Alt');
    const zone = page.locator('.bqa-command-drop-zone');
    await expect(zone).toBeVisible();
    await zone.dispatchEvent('dragover', {
      dataTransfer: { dropEffect: 'copy', effectAllowed: 'copy', types: ['text/plain'] },
    }).catch(() => {});
    await page.evaluate(() => {
      const zone = document.querySelector('.bqa-command-drop-zone');
      const transfer = new DataTransfer();
      transfer.setData('text/plain', 'tool:gradebook-studio');
      zone?.dispatchEvent(new DragEvent('drop', { bubbles: true, cancelable: true, dataTransfer: transfer }));
    });
    await page.keyboard.up('Alt');
    await expect(page.locator('.bqa-rail-button[title="Sổ điểm"]')).toBeVisible();
  });

  test('V6: Visual Session Trail connects recent Action Dock navigation and can jump backward', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'apps');

    await page.locator('.bqa-rail-button[title="Hôm nay"]').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'dashboard');
    await page.locator('.bqa-rail-button[title="Ngân hàng câu hỏi"]').click();
    await expect(page.locator('.app-shell')).toHaveAttribute('data-route', 'assessment-core');

    const root = page.locator('.bqa-root');
    await expect.poll(async () => Number(await root.getAttribute('data-session-trail-count') || 0)).toBeGreaterThanOrEqual(2);
    const trail = page.locator('.bqa-session-trail');
    await expect(trail).toBeVisible();
    const previous = trail.locator('button:not(.is-current)').first();
    await previous.click();
    await expect(page.locator('.app-shell')).not.toHaveAttribute('data-route', 'assessment-core');
  });


  test('YouTube Quick stays visibly mounted as a fixed rail control on desktop', async ({ page }) => {
    await page.goto('/#/dashboard');
    const root = page.locator('.bqa-root');
    const rail = page.locator('.bqa-rail');
    const youtube = page.locator('.bqa-youtube-fixed-control');

    await expect(root).toBeVisible();
    await expect(youtube).toBeVisible();
    await expect(youtube).toHaveCount(1);

    const placement = await youtube.evaluate((button) => {
      const rail = button.closest('.bqa-rail');
      const scrollList = button.closest('.bqa-rail-items');
      const buttonRect = button.getBoundingClientRect();
      const railRect = rail?.getBoundingClientRect();
      return {
        insideRail: Boolean(rail),
        insideScrollableItems: Boolean(scrollList),
        buttonTop: buttonRect.top,
        buttonBottom: buttonRect.bottom,
        railTop: railRect?.top ?? 0,
        railBottom: railRect?.bottom ?? 0,
      };
    });

    expect(placement.insideRail).toBe(true);
    expect(placement.insideScrollableItems).toBe(false);
    expect(placement.buttonTop).toBeGreaterThanOrEqual(placement.railTop - 1);
    expect(placement.buttonBottom).toBeLessThanOrEqual(placement.railBottom + 1);
  });


  test('YouTube Quick plays a pasted video inside Brian instead of opening a new tab', async ({ page }) => {
    await page.goto('/#/dashboard');
    const youtube = page.locator('.bqa-youtube-fixed-control');
    await expect(youtube).toBeVisible();

    const pagesBefore = page.context().pages().length;
    await youtube.click();
    const panel = page.locator('.bqa-youtube-panel');
    await expect(panel).toBeVisible();

    const input = panel.locator('.bqa-youtube-search input');
    await expect(input).toBeVisible();
    await input.fill('https://www.youtube.com/watch?v=dQw4w9WgXcQ');
    await panel.locator('.bqa-youtube-search button[type="submit"]').click();

    const frame = panel.locator('.bqa-youtube-player-frame iframe');
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    await expect(frame).toHaveAttribute('src', /enablejsapi=1/);
    expect(page.context().pages().length).toBe(pagesBefore);

    const srcBeforeClose = await frame.getAttribute('src');
    await panel.locator('.bqa-youtube-panel-header > button').click();

    await expect(panel).toBeVisible();
    await expect(panel).toHaveClass(/is-background-player/);
    await expect(panel).toHaveAttribute('data-background-player', 'true');
    await expect(panel.locator('.bqa-youtube-search')).toBeHidden();

    const floatingFrame = panel.locator('.bqa-youtube-player-frame iframe');
    await expect(floatingFrame).toBeVisible();
    await expect(floatingFrame).toHaveAttribute('src', srcBeforeClose);
    await expect(panel.locator('.bqa-youtube-player > header button')).toHaveCount(3);

    await panel.locator('.bqa-youtube-player > header button').first().click();
    await expect(panel).not.toHaveClass(/is-background-player/);
    await expect(panel.locator('.bqa-youtube-search')).toBeVisible();
  });

  test('YouTube Quick keyword search renders results and plays the selected video inline', async ({ page }) => {
    await page.route('**/api/youtube-search?**', async (route) => {
      const url = new URL(route.request().url());
      expect(url.searchParams.get('q')).toBe('relative clauses');
      await route.fulfill({
        status: 200,
        contentType: 'application/json',
        body: JSON.stringify({
          ok: true,
          query: 'relative clauses',
          results: [
            {
              videoId: 'dQw4w9WgXcQ',
              title: 'Relative Clauses for English Learners',
              channelTitle: 'English QA Channel',
              thumbnail: 'https://i.ytimg.com/vi/dQw4w9WgXcQ/mqdefault.jpg',
              url: 'https://www.youtube.com/watch?v=dQw4w9WgXcQ',
            },
            {
              videoId: 'M7lc1UVf-VE',
              title: 'Defining and Non-defining Relative Clauses',
              channelTitle: 'English Grammar Lab',
              thumbnail: 'https://i.ytimg.com/vi/M7lc1UVf-VE/mqdefault.jpg',
              url: 'https://www.youtube.com/watch?v=M7lc1UVf-VE',
            },
          ],
        }),
      });
    });

    await page.goto('/#/dashboard');
    const youtube = page.locator('.bqa-youtube-fixed-control');
    await expect(youtube).toBeVisible();
    await youtube.click();

    const panel = page.locator('.bqa-youtube-panel');
    const input = panel.locator('.bqa-youtube-search input');
    await expect(input).toHaveAttribute('placeholder', /Tìm video/);
    await input.fill('relative clauses');
    await panel.locator('.bqa-youtube-search button[type="submit"]').click();

    const results = panel.locator('.bqa-youtube-result');
    await expect(results).toHaveCount(2);
    await expect(results.first()).toContainText('Relative Clauses for English Learners');
    await expect(results.first()).toContainText('English QA Channel');

    const pagesBefore = page.context().pages().length;
    await results.first().click();

    const frame = panel.locator('.bqa-youtube-player-frame iframe');
    await expect(frame).toBeVisible();
    await expect(frame).toHaveAttribute('src', /youtube-nocookie\.com\/embed\/dQw4w9WgXcQ/);
    expect(page.context().pages().length).toBe(pagesBefore);
  });

  test('pinned panel reflows content instead of covering it', async ({ page }) => {
    await page.goto('/#/apps');
    await expect(page.locator('.bqa-root')).toBeVisible();

    await page.locator('.bqa-rail').hover();
    await expect(page.locator('.bqa-root')).toHaveClass(/is-open/);

    // V2 uses the three-state mode switch. Select Pin directly so this case
    // remains about pinned-layout geometry rather than hover hit-testing.
    await page.locator('.bqa-mode-switch button').nth(1).click();

    await expect(page.locator('.bqa-root')).toHaveClass(/is-pinned/);
    await expect(page.locator('.app-shell')).toHaveAttribute('data-quick-access-state', 'pinned');
    await page.waitForTimeout(850);

    const report = await getOcclusionReport(page, '.bqa-panel');
    expect(report.missing, JSON.stringify(report, null, 2)).toBe(false);
    expect(report.shift, JSON.stringify(report, null, 2)).toBeGreaterThan(0);
    expect(report.overlaps, JSON.stringify(report, null, 2)).toEqual([]);
  });
});


test.describe('Global right-edge containment audit', () => {
  const auditRoutes = [
    ['Apps', '#/apps'],
    ['Dashboard', '#/dashboard'],
    ['Homeroom', '#/homeroom'],
    ['Brian Team', '#/tool/brian-team'],
    ['Gradebook', '#/tool/gradebook-studio'],
    ['Resource Library', '#/resource-library'],
    ['Question Bank', '#/assessment-core'],
    ['Settings', '#/settings'],
  ];

  async function viewportOverflowReport(page) {
    return page.evaluate(() => {
      const root = document.querySelector('#bes-main-content');
      if (!root) return { missing: true, offenders: [] };
      const viewportWidth = window.innerWidth;
      const offenders = [];

      const isInsideIntentionalScroller = (element) => {
        let node = element.parentElement;
        while (node && node !== root) {
          const style = getComputedStyle(node);
          const overflowX = style.overflowX;
          if ((overflowX === 'auto' || overflowX === 'scroll') && node.scrollWidth > node.clientWidth + 2) return true;
          node = node.parentElement;
        }
        return false;
      };

      root.querySelectorAll('*').forEach((element) => {
        if (element instanceof SVGElement) return;
        const style = getComputedStyle(element);
        if (style.display === 'none' || style.visibility === 'hidden' || Number(style.opacity || 1) <= 0.01) return;
        if (style.position === 'fixed') return;
        const rect = element.getBoundingClientRect();
        if (rect.width < 2 || rect.height < 2) return;
        if (rect.right <= viewportWidth + 1) return;
        if (isInsideIntentionalScroller(element)) return;

        offenders.push({
          tag: element.tagName,
          className: String(element.className || '').slice(0, 140),
          right: Math.round(rect.right),
          left: Math.round(rect.left),
          width: Math.round(rect.width),
          viewportWidth,
          text: String(element.textContent || '').replace(/\s+/g, ' ').trim().slice(0, 90),
        });
      });

      const safeFrame = document.querySelector('.bqa-content-safe-frame');
      const safeRect = safeFrame?.getBoundingClientRect();
      return {
        missing: false,
        route: document.querySelector('.app-shell')?.dataset?.route || '',
        tool: document.querySelector('.app-shell')?.dataset?.tool || '',
        viewportWidth,
        documentScrollWidth: document.documentElement.scrollWidth,
        mainScrollWidth: root.scrollWidth,
        safeFrame: safeRect ? {
          left: Math.round(safeRect.left),
          right: Math.round(safeRect.right),
          width: Math.round(safeRect.width),
        } : null,
        offenders: offenders.slice(0, 20),
      };
    });
  }

  for (const [label, route] of auditRoutes) {
    test(`${label}: desktop content never crosses the right viewport edge`, async ({ page }) => {
      await page.setViewportSize({ width: 1536, height: 960 });
      await installDemoSession(page);
      await page.goto('/' + route);
      await expect(page.locator('#bes-main-content')).toBeVisible();
      await page.waitForTimeout(1200);

      const report = await viewportOverflowReport(page);
      expect(report.missing, JSON.stringify(report, null, 2)).toBe(false);
      expect(report.offenders, JSON.stringify(report, null, 2)).toEqual([]);
    });
  }

  test('Gradebook: remains contained with Quick Access pinned', async ({ page }) => {
    await page.setViewportSize({ width: 1536, height: 960 });
    await installDemoSession(page);
    await page.goto('/#/tool/gradebook-studio');
    await revealQuickAccess(page);
    await page.locator('.bqa-mode-switch button').nth(1).click();
    await expect(page.locator('.bqa-root')).toHaveClass(/is-pinned/);
    await page.waitForTimeout(1000);

    const report = await viewportOverflowReport(page);
    expect(report.offenders, JSON.stringify(report, null, 2)).toEqual([]);
  });
});
