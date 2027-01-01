import {test,expect} from '@playwright/test';
const fixture='/tests/fixtures/brian-os-liquid.html';
const acted=async(page,id)=>expect(page.locator('html')).toHaveAttribute('data-last-action',id);
test('default Hue, switch both Liquid themes, persist per account and reset',async({page})=>{
 await page.goto(fixture+'?settings=1');
 const os=page.locator('.bos');await expect(os).toHaveAttribute('data-bos-theme','hue');
 await page.locator('label[data-theme-option=liquid]').click();await expect(page.locator('input[value=liquid]')).toBeChecked();
 await expect(os).toHaveAttribute('data-bos-theme','liquid');
 await page.reload();await expect(os).toHaveAttribute('data-bos-theme','liquid');
 await page.locator('label[data-theme-option=liquid-night]').click();await expect(os).toHaveAttribute('data-bos-theme','liquid-night');
 await page.getByLabel('Chuyển động kính 3D').uncheck();await expect(os).toHaveAttribute('data-liquid-motion','off');
 await page.reload();await expect(os).toHaveAttribute('data-liquid-motion','off');
 await page.goto(fixture+'?settings=1&user=other');await expect(os).toHaveAttribute('data-bos-theme','hue');
 await page.goto(fixture+'?settings=1');await expect(os).toHaveAttribute('data-bos-theme','liquid-night');
 await page.locator('label[data-theme-option=hue]').click();await expect(os).toHaveAttribute('data-bos-theme','hue');
});
test('all workspace, header, dock, calendar and account bridges preserved',async({page})=>{
 await page.goto(fixture+'?theme=liquid');const os=page.locator('.bos');
 for(const id of ['dashboard','timetable','command','knowledge','focus','koi']){await os.locator('[data-liquid-id="'+id+'"]').click();await acted(page,id)}
 const nav=os.locator('.bos-nav');for(const [id,label] of [['dashboard','Dashboard'],['timetable','TKB'],['homeroom','Chủ nhiệm'],['gradebook','Sổ điểm'],['assessment','Kiểm tra'],['reports','Báo cáo'],['team','Tổ trưởng'],['admin','Cài đặt']]){await nav.getByRole('button',{name:label,exact:true}).click();await acted(page,id)}
 const dock=os.locator('.bos-dock');for(const [id,label] of [['apps','Ứng dụng'],['command','Command'],['timetable','TKB'],['board','Board'],['focus','Focus'],['admin','Cài đặt']]){await dock.getByRole('button',{name:label,exact:true}).click();await acted(page,id)}
 await os.locator('.bos-focus-timer').click();await acted(page,'focus');
 await os.locator('.bos-calendar-footer button').click();await acted(page,'timetable');
 await expect(os.locator('[aria-current=date]')).toHaveText('1');
 await os.getByRole('button',{name:'Tháng sau'}).click();await expect(os.locator('[aria-current=date]')).toHaveCount(0);
 await os.getByRole('button',{name:'Tháng trước'}).click();await expect(os.locator('[aria-current=date]')).toHaveText('1');
 const avatar=os.getByRole('button',{name:'Tài khoản',exact:true});await avatar.click();await os.locator('.bos-account-menu').getByRole('button',{name:'Hồ sơ'}).click();await acted(page,'profile');
 await os.locator('.bos-greeting-actions').getByRole('button',{name:'Về giao diện cũ',exact:true}).click();await acted(page,'home');
 await avatar.click();await os.locator('.bos-account-menu').getByRole('button',{name:'Đăng xuất'}).click();await acted(page,'logout');
});
test('restricted modules hidden and English layout remains readable',async({page})=>{
 await page.goto(fixture+'?theme=liquid&hide=timetable,koi,admin,dashboard&lang=en&noWeather=1');const os=page.locator('.bos');
 await expect(os.locator('[data-liquid-id]')).toHaveCount(3);
 await expect(os.locator('[data-liquid-id=timetable]')).toHaveCount(0);
 await expect(os.locator('.bos-nav').getByRole('button',{name:'Settings',exact:true})).toHaveCount(0);
 await expect(os.locator('.bos-weather-clock')).toContainText('—');
 await expect(os.locator('h1')).toHaveText('Hello, Nguyễn Minh An.');
 await os.locator('.bos-v2-launch').click();
 const center=page.getByRole('dialog',{name:'Brian OS Control Center'});
 await center.getByRole('button',{name:'Personalize',exact:true}).click();
 await expect(center.getByRole('option',{name:'Hue Original',exact:true})).toHaveCount(1);
 await expect(center.getByRole('option',{name:'Huế Original',exact:true})).toHaveCount(0);
});
test('motion preference and reduced motion disable tilting',async({page})=>{
 await page.goto(fixture+'?theme=liquid&motion=off');await expect(page.locator('[data-liquid-id=dashboard]')).toHaveCSS('transform','none');
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(fixture+'?theme=liquid&motion=on');const el=page.locator('[data-liquid-id=dashboard]');await el.hover();await expect(el).toHaveCSS('transform','none');
});
for(const [width,height,theme] of [[1920,1080,'liquid'],[1440,900,'liquid'],[1280,720,'liquid'],[1024,768,'liquid'],[768,1024,'liquid'],[390,844,'liquid'],[320,700,'liquid'],[1440,900,'liquid-night'],[1440,900,'hue']]){
 test(`responsive ${theme} ${width}x${height}`,async({page})=>{
 await page.setViewportSize({width,height});await page.goto(fixture+'?theme='+theme);
 const os=page.locator('.bos');await expect(os).toHaveAttribute('data-bos-theme',theme);
 await expect(os.locator('.bos-dock')).toBeVisible();
 const sizes=await os.evaluate(root=>{
  const r=root.getBoundingClientRect();
  const elements=[...root.querySelectorAll('.bos-liquid-object,.bos-widget,.bos-dock,.bos-main-card,.bos-small-card')];
  const nav=[...root.querySelectorAll('.bos-nav button')].map(el=>el.getBoundingClientRect());
  const navOverlap=nav.some((rect,i)=>i>0&&rect.left<nav[i-1].right-1);
  const dockWrap=[...root.querySelectorAll('.bos-dock button span')].some(el=>el.getBoundingClientRect().height>parseFloat(getComputedStyle(el).lineHeight)+2);
  return {navOverlap,dockWrap,scroll:document.documentElement.scrollWidth,width:innerWidth,invalid:elements.filter(el=>{const x=el.getBoundingClientRect();return x.width<30||x.height<30||x.left<r.left-1||x.right>r.right+1}).map(el=>el.className),dockBottom:root.querySelector('.bos-dock').getBoundingClientRect().bottom};
 });
 expect(sizes.scroll).toBeLessThanOrEqual(sizes.width+1);expect(sizes.invalid).toEqual([]);
 if(theme!=='hue'){expect(sizes.navOverlap).toBe(false);expect(sizes.dockWrap).toBe(false);}
 await page.screenshot({path:test.info().outputPath('workspace.png'),animations:'disabled',fullPage:true});
 if(width>=1280&&theme!=='hue')expect(sizes.dockBottom).toBeLessThanOrEqual(height+3);
 });
}

test('greeting uses account identity, light font and fits narrow screens',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(fixture+'?theme=liquid&name='+encodeURIComponent('Nguyễn Thị Minh Anh'));
 const heading=page.locator('.bos-greeting h1');
 await expect(heading).toHaveText('Chào Nguyễn Thị Minh Anh.');
 await expect(heading).toHaveCSS('font-weight','400');
 await expect(heading).toHaveCSS('font-family',/Georgia/);
 const visible=await heading.evaluate(el=>{const r=el.getBoundingClientRect(),button=el.closest('.bos-greeting').querySelector('.bos-legacy').getBoundingClientRect();return r.right<=button.left+1&&el.scrollWidth<=el.clientWidth+1;});
 expect(visible).toBe(true);
 await page.goto(fixture+'?theme=liquid&user=second&name='+encodeURIComponent('Trần Văn Bình'));
 await expect(heading).toHaveText('Chào Trần Văn Bình.');
});

for (const theme of ['hue','liquid','liquid-night']) {
 test(`regional font overrides only Brian OS in ${theme}`, async ({page}) => {
  await page.goto(fixture+'?theme='+theme+'&font=be-vietnam-pro');
  await expect(page.locator('html')).toHaveAttribute('data-font-region-brian-os','be-vietnam-pro');
  for (const selector of ['.bos-greeting h1','.bos-nav button','.bos-widget-heading h2','.bos-dock button span']) {
   await expect(page.locator(selector).first()).toHaveCSS('font-family',/Be Vietnam Pro/);
  }
  await expect(page.locator('[data-font-probe]')).not.toHaveCSS('font-family',/Be Vietnam Pro/);
  await page.goto(fixture+'?theme='+theme+'&font=inherit');
  await expect(page.locator('html')).not.toHaveAttribute('data-font-region-brian-os', /.+/);
  await expect(page.locator('.bos-greeting h1')).not.toHaveCSS('font-family',/Be Vietnam Pro/);
 });
}

test('Liquid Intelligence opens without changing default dock, privacy and typography are reversible',async({page})=>{
 await page.goto(fixture+'?theme=liquid');
 const os=page.locator('.bos');
 await expect(os.locator('.bos-dock button')).toHaveCount(6);
 await os.getByRole('button',{name:'Tài khoản',exact:true}).click();
 await os.getByRole('button',{name:'Liquid Intelligence',exact:true}).click();
 const panel=os.getByRole('dialog',{name:'Liquid Intelligence'});
 await expect(panel).toBeVisible();
 await panel.getByRole('checkbox',{name:/Chế độ riêng tư/}).check();
 await expect(os.locator('.bos-greeting h1')).toHaveText('Chào bạn.');
 await panel.getByRole('checkbox',{name:/Chế độ riêng tư/}).uncheck();
 await panel.getByRole('button',{name:'Typography',exact:true}).click();
 await panel.getByRole('group',{name:'Lời chào'}).getByLabel('Font').selectOption('georgia');
 await expect(os.locator('.bos-greeting h1')).toHaveCSS('font-family',/Georgia/);
 await panel.getByRole('button',{name:'Khôi phục kiểu chữ'}).click();
 await panel.getByRole('button',{name:'Smart Dock'}).click();
 await panel.getByRole('button',{name:'Ứng dụng ↓'}).click();
 await expect(os.locator('.bos-dock button').first()).toHaveText('Command');
 await panel.getByRole('button',{name:'Khôi phục Dock'}).click();
 await panel.getByRole('button',{name:'Đóng Liquid Intelligence'}).click();
 await expect(os.locator('.bos-dock button').first()).toHaveText('Ứng dụng');
 await os.getByRole('button',{name:'Mở Live Agenda'}).click();
 await expect(panel).toContainText('Chưa có lịch cá nhân');
 await page.keyboard.press('Escape');
 await expect(panel).toHaveCount(0);
});

test('Brian OS 2.0: Today, reminders, notifications, command and workspace',async({page})=>{
 await page.goto(fixture+'?theme=liquid&name='+encodeURIComponent('Nguyễn Anh Tuấn'));
 const os=page.locator('.bos');const launch=os.locator('.bos-v2-launch');
 await expect(os.locator('.bos-greeting h1')).toHaveText('Chào Nguyễn Anh Tuấn.');
 await launch.click();const center=page.getByRole('dialog',{name:'Brian OS Control Center'});
 await expect(center).toBeVisible();await expect(center).toContainText('Báo cáo tổ tháng 1');await expect(center).not.toContainText('Other account task');
 await expect(center).toContainText('Họp chuyên môn');
 await center.getByLabel('Nội dung nhắc việc').fill('Chuẩn bị đề kiểm tra');await center.getByLabel('Hạn nhắc việc').fill('2027-01-01T09:00');await center.getByRole('button',{name:'Thêm',exact:true}).click();await expect(center).toContainText('Chuẩn bị đề kiểm tra');
 await center.getByRole('button',{name:/^Thông báo/}).click();await expect(center).toContainText('Nhắc báo cáo');await expect(center).toContainText('Chuẩn bị đề kiểm tra');await expect(center).not.toContainText('Other account notification');
 await center.getByRole('button',{name:'Đánh dấu đã xem'}).click();await expect(center).not.toContainText('Nhắc báo cáo');
 await center.getByRole('checkbox',{name:/Không làm phiền/}).check();
 await center.getByRole('button',{name:'Không gian',exact:true}).click();await center.locator('.bos-v2-workspace').filter({hasText:'Chủ nhiệm'}).first().getByRole('button',{name:'Áp dụng'}).click();
 await expect(os.locator('.bos-dock button').first()).toHaveText('Chủ nhiệm');
 await center.getByLabel('Tên không gian').fill('Không gian riêng');await center.getByRole('button',{name:'Lưu Dock hiện tại'}).click();await expect(center).toContainText('Không gian riêng');
 await center.getByRole('button',{name:'Command Center',exact:true}).click();await center.getByLabel('Tìm lệnh').fill('chu nhiem');await expect(center.getByRole('button',{name:'Chủ nhiệm',exact:true})).toBeVisible();await center.getByRole('button',{name:'Chủ nhiệm',exact:true}).click();await acted(page,'homeroom');
 await page.reload();await expect(os.locator('.bos-dock button').first()).toHaveText('Chủ nhiệm');
 await launch.click();await expect(center).toContainText('Chuẩn bị đề kiểm tra');await page.keyboard.press('Escape');await expect(center).toHaveCount(0);
 await page.goto(fixture+'?theme=liquid&user=v2other&name=Second');
 await launch.click();await expect(center).not.toContainText('Chuẩn bị đề kiểm tra');await expect(os.locator('.bos-dock button').first()).toHaveText('Ứng dụng');
});

test('Brian OS 2.0: widget personalization, actual Focus overview, prompt composer and responsive modal',async({page})=>{
 await page.setViewportSize({width:390,height:844});await page.goto(fixture+'?theme=liquid');
 await page.evaluate(()=>{localStorage.setItem('bfc-timer-v4:qa-user',JSON.stringify({remainingMs:720000,running:false}));localStorage.setItem('bfc-living-atelier-v7:qa-user',JSON.stringify({sessions:[{at:Date.now()-60000,minutes:25}]}));});
 await page.reload();const os=page.locator('.bos');
 await expect(os.locator('.bos-focus-timer')).toContainText('12:00');
 await os.locator('.bos-v2-launch').click();const center=page.getByRole('dialog',{name:'Brian OS Control Center'});
 await center.getByRole('button',{name:'Cá nhân hóa',exact:true}).click();
 await center.getByRole('checkbox',{name:'Smart Today',exact:true}).check();
 await center.getByLabel('Màu kính').selectOption('aurora');await center.getByLabel('Hình nền').selectOption('mist');
 await expect(os).toHaveAttribute('data-bos-accent','aurora');await expect(os).toHaveAttribute('data-bos-wallpaper','mist');
 const size=center.getByLabel('Smart Today kích thước');await size.selectOption('compact');
 await center.getByRole('button',{name:'Smart Today ↑'}).click();
 await expect(os.locator('.bos-v2-mini').filter({hasText:'Smart Today'})).toHaveAttribute('data-bos-widget-size','compact');
 await center.getByRole('button',{name:'Focus 2.0',exact:true}).click();await expect(center.locator('output')).toHaveText('12:00');await expect(center.locator('.bos-v2-metric').nth(1)).toContainText('25');
 await center.getByRole('button',{name:'Intelligence',exact:true}).click();await center.getByLabel('Mẫu lời nhắc').selectOption('analysis');await center.getByLabel('Bối cảnh lời nhắc').fill('10 bài kiểm tra ẩn danh');await expect(center.getByLabel('Lời nhắc đã soạn')).toHaveValue(/10 bài kiểm tra ẩn danh/);
 const bounds=await center.evaluate(el=>({w:el.getBoundingClientRect().width,v:innerWidth,scroll:el.scrollWidth,client:el.clientWidth}));expect(bounds.w).toBeLessThanOrEqual(bounds.v);expect(bounds.scroll).toBeLessThanOrEqual(bounds.client+2);
 await page.screenshot({path:test.info().outputPath('control-mobile.png'),fullPage:true});
 await page.keyboard.press('Escape');await page.reload();await expect(os).toHaveAttribute('data-bos-accent','aurora');await expect(os.locator('.bos-v2-mini').filter({hasText:'Smart Today'})).toBeVisible();
});

test('Brian OS 2.0 does not expose hidden source data or commands',async({page})=>{
 await page.goto(fixture+'?theme=liquid&hide=team,homeroom,timetable');
 await page.locator('.bos-v2-launch').click();const center=page.getByRole('dialog',{name:'Brian OS Control Center'});
 await expect(center).not.toContainText('Báo cáo tổ tháng 1');await expect(center).not.toContainText('Họp chuyên môn');
 await center.getByRole('button',{name:'Command Center',exact:true}).click();
 await expect(center.getByRole('button',{name:'Chủ nhiệm',exact:true})).toHaveCount(0);await expect(center.getByRole('button',{name:'TKB',exact:true})).toHaveCount(0);
 await page.keyboard.press('Escape');await page.locator('.bos-avatar').click();await page.getByRole('button',{name:'Liquid Intelligence',exact:true}).click();
 await page.getByRole('checkbox',{name:/Chế độ riêng tư/}).check();await page.keyboard.press('Escape');await page.locator('.bos-v2-launch').click();await expect(center).toContainText('Đang bật chế độ riêng tư');
});

test('Brian OS global keyboard entry supports Windows and Mac without taking over editing or modals',async({page})=>{
 await page.goto('/tests/fixtures/brian-os-shortcut.html');
 await page.waitForFunction(()=>!!window.testShortcut);
 const count=page.locator('#count');
 await page.locator('#outside').focus();
 await page.keyboard.press('Control+b');await expect(count).toHaveText('1');
 await page.keyboard.press('Meta+b');await expect(count).toHaveText('2');
 await page.keyboard.press('Control+Shift+b');await expect(count).toHaveText('2');
 await page.locator('#input').focus();await page.keyboard.press('Control+b');await expect(count).toHaveText('2');
 await page.locator('#rich').focus();await page.keyboard.press('Meta+b');await expect(count).toHaveText('2');
 await page.evaluate(()=>window.testShortcut.openModal());await page.locator('#dialogButton').focus();
 await page.keyboard.press('Control+b');await expect(count).toHaveText('2');
 await page.evaluate(()=>window.testShortcut.closeModal());await page.locator('#outside').focus();await page.keyboard.press('Control+b');await expect(count).toHaveText('3');
 await page.evaluate(()=>window.testShortcut.remove());await page.keyboard.press('Control+b');await expect(count).toHaveText('3');
});
