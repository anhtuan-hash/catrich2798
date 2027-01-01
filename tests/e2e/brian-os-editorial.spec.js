import {test,expect} from '@playwright/test';
const fixture='/tests/fixtures/brian-os-surface.html';
const action=async(page,id)=>expect(page.locator('html')).toHaveAttribute('data-last-action',id);
test('all existing workspace shortcuts still dispatch the same actions',async({page})=>{
 await page.goto(fixture);
 const os=page.locator('.bos');
 await expect(os).toHaveClass(/bos-v4/);
 for(const [id,label] of [['dashboard','Mở Dashboard'],['timetable','Mở TKB']]){
   await os.getByRole('button',{name:label,exact:true}).click();await action(page,id);
 }
 for(const id of ['command','knowledge','focus','koi']){
   await os.locator('.bos-small-'+id).click();await action(page,id);
 }
 const dock=os.locator('.bos-dock');
 for(const [id,label] of [['apps','Ứng dụng'],['command','Command'],['timetable','TKB'],['board','Board'],['focus','Focus'],['admin','Cài đặt']]){
  await dock.getByRole('button',{name:label,exact:true}).click();await action(page,id);
 }
 await os.getByRole('button',{name:'Mở Brian Focus',exact:true}).click();await action(page,'focus');
 await os.getByRole('button',{name:'Xem lịch làm việc',exact:true}).click();await action(page,'timetable');
 const nav=os.locator('.bos-nav');
 for(const [id,label] of [['dashboard','Dashboard'],['timetable','TKB'],['homeroom','Chủ nhiệm'],['gradebook','Sổ điểm'],['assessment','Kiểm tra'],['reports','Báo cáo'],['team','Tổ trưởng'],['admin','Cài đặt']]){
  await nav.getByRole('button',{name:label,exact:true}).click();await action(page,id);
 }
 await os.locator('.bos-legacy').click();await action(page,'home');
});
test('calendar, dropdown dismissal, keyboard and restricted actions',async({page})=>{
 await page.goto(fixture);
 const os=page.locator('.bos');
 await expect(os.locator('[aria-current="date"]')).toHaveText('1');
 await os.getByRole('button',{name:'Tháng sau'}).click();
 await expect(os.locator('[aria-current="date"]')).toHaveCount(0);
 await os.getByRole('button',{name:'Tháng này'}).click();
 await expect(os.locator('[aria-current="date"]')).toHaveText('1');
 await os.getByRole('button',{name:'Tháng trước'}).click();
 await expect(os.locator('[aria-current="date"]')).toHaveCount(0);
 await os.getByRole('button',{name:'Tháng này'}).click();
 const avatar=os.getByRole('button',{name:'Tài khoản',exact:true});
 await avatar.click();await expect(avatar).toHaveAttribute('aria-expanded','true');
 await page.keyboard.press('Escape');await expect(avatar).toHaveAttribute('aria-expanded','false');await expect(avatar).toBeFocused();
 await avatar.click();await os.locator('h1').click();await expect(avatar).toHaveAttribute('aria-expanded','false');
 await avatar.click();await os.locator('.bos-account-menu').getByRole('button',{name:'Hồ sơ'}).click();await action(page,'profile');
 await avatar.click();await os.locator('.bos-account-menu').getByRole('button',{name:'Đăng xuất'}).click();await action(page,'logout');
 await page.goto(fixture+'?hide=timetable,koi,admin&lang=en&noWeather=1');
 await expect(os.locator('.bos-main-timetable')).toHaveCount(0);
 await expect(os.locator('.bos-small-koi')).toHaveCount(0);
 await expect(os.getByRole('button',{name:'Schedule',exact:true})).toHaveCount(0);
 await expect(os.locator('.bos-legacy')).toHaveText('Classic interface');
 await expect(os.locator('.bos-weather-clock')).toContainText('—');
});
for(const [width,height] of [[1440,900],[1280,720],[1024,768],[768,1024],[390,844],[320,700],[3840,2160]]){
 test(`responsive layout ${width}×${height}`,async({page})=>{
  await page.setViewportSize({width,height});await page.goto(fixture);
  await expect(page.locator('.bos-main-dashboard')).toBeVisible();
  const bounds=await page.locator('.bos').evaluate(root=>{
   const rect=root.getBoundingClientRect();
   return {scroll:document.documentElement.scrollWidth,viewport:innerWidth,dockBottom:root.querySelector(".bos-dock").getBoundingClientRect().bottom,
    clipped:[...root.querySelectorAll('.bos-main-card,.bos-small-card,.bos-widget,.bos-dock')].filter(el=>{const r=el.getBoundingClientRect();return r.left<rect.left-1||r.right>rect.right+1||r.width<=0||r.height<=0;}).map(el=>el.className),
    invalidButtons:[...root.querySelectorAll('.bos-main-card,.bos-small-card,.bos-month button,.bos-focus-timer,.bos-dock button')].filter(el=>el.getBoundingClientRect().height<30).map(el=>el.className)};
  });
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.viewport+1);
  expect(bounds.clipped).toEqual([]);
  expect(bounds.invalidButtons).toEqual([]);
  if(width>=1151)expect(bounds.dockBottom).toBeLessThanOrEqual(height+1);
  await page.screenshot({path:test.info().outputPath('workspace.png'),animations:'disabled',fullPage:true});
 });
}
test('reduced motion keeps workspace controls still',async({page})=>{
 await page.emulateMedia({reducedMotion:'reduce'});await page.goto(fixture);
 const card=page.locator('.bos-main-dashboard');await expect(card).toBeVisible();
 await expect(card).toHaveCSS('transition-duration','0s');
});
