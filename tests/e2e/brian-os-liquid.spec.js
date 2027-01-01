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
 await os.locator('.bos-legacy').click();await acted(page,'home');
 await avatar.click();await os.locator('.bos-account-menu').getByRole('button',{name:'Đăng xuất'}).click();await acted(page,'logout');
});
test('restricted modules hidden and English layout remains readable',async({page})=>{
 await page.goto(fixture+'?theme=liquid&hide=timetable,koi,admin,dashboard&lang=en&noWeather=1');const os=page.locator('.bos');
 await expect(os.locator('[data-liquid-id]')).toHaveCount(3);
 await expect(os.locator('[data-liquid-id=timetable]')).toHaveCount(0);
 await expect(os.locator('.bos-nav').getByRole('button',{name:'Settings',exact:true})).toHaveCount(0);
 await expect(os.locator('.bos-weather-clock')).toContainText('—');
 await expect(os.locator('h1')).toHaveText('Hello, Nguyễn Minh An.');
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
 await expect(heading).toHaveCSS('font-weight','350');
 await expect(heading).toHaveCSS('font-family',/Brian OS Inter/);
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
