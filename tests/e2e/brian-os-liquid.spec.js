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
for(const [width,height,theme] of [[3840,2160,'liquid'],[2048,1280,'liquid'],[1920,1080,'liquid'],[1440,900,'liquid'],[1280,720,'liquid'],[1024,768,'liquid'],[768,1024,'liquid'],[390,844,'liquid'],[320,700,'liquid'],[1440,900,'liquid-night'],[1440,900,'hue']]){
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
 if(theme!=='hue'){await os.locator('.bos-dock').scrollIntoViewIfNeeded();await expect(os.locator('.bos-dock')).toBeInViewport();}
 });
}

test('greeting uses account identity, light font and fits narrow screens',async({page})=>{
 await page.setViewportSize({width:390,height:844});
 await page.goto(fixture+'?theme=liquid&name='+encodeURIComponent('Nguyễn Thị Minh Anh'));
 const heading=page.locator('.bos-greeting h1');
 await expect(heading).toHaveText('Chào Nguyễn Thị Minh Anh.');
 await expect(heading).toHaveCSS('font-weight','400');
 await expect(heading).toHaveCSS('font-family',/Brian OS Inter/);
 const visible=await heading.evaluate(el=>{const r=el.getBoundingClientRect(),button=el.closest('.bos-greeting').querySelector('.bos-legacy').getBoundingClientRect();return (r.right<=button.left+1||r.bottom<=button.top+1)&&el.scrollWidth<=el.clientWidth+1;});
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

test('Brian OS spatial toggle preserves route, unsaved draft, scroll, selection and underlying native dialog',async({page})=>{
 await page.goto('/tests/fixtures/brian-os-shortcut.html#/dashboard?draft=42');
 await page.waitForFunction(()=>!!window.testShortcut);
 const space=page.locator('dialog.bos-spatial-dialog'),draft=page.locator('#draft'),url=page.url();
 await draft.fill('Unsaved text - keep me');await draft.evaluate(el=>{el.setSelectionRange(2,8);window.scrollTo(0,730)});
 const scroll=await page.evaluate(()=>window.scrollY);
 await page.keyboard.press('Meta+b');
 await expect(space).toHaveAttribute('open','');
 await expect(space).toHaveAttribute('data-spatial-visible','');
 await expect(page).toHaveURL(url);await expect(draft).toHaveValue('Unsaved text - keep me');
 await page.waitForTimeout(750);
 expect(await space.evaluate(el=>new DOMMatrix(getComputedStyle(el).transform).m42)).toBeCloseTo(0,0);
 await page.keyboard.press('Meta+b');
 // Two separate tests below sample the entire motion timeline.
 await expect(space).not.toHaveAttribute('data-spatial-visible','');
 await expect(space).toHaveCount(0);
 await expect(page).toHaveURL(url);await expect(draft).toHaveValue('Unsaved text - keep me');
 await expect(draft).toBeFocused();
 expect(await draft.evaluate(e=>[e.selectionStart,e.selectionEnd])).toEqual([2,8]);
 expect(await page.evaluate(()=>window.scrollY)).toBe(scroll);
 await page.evaluate(()=>window.testShortcut.openModal());await page.locator('#modalDraft').fill('modal unsaved');
 await page.keyboard.press('Control+b');await expect(space).toHaveAttribute('open','');
 await page.keyboard.press('Control+b');await expect(space).toHaveCount(0);
 await expect(page.locator('#backgroundModal')).toHaveAttribute('open','');
 await expect(page.locator('#modalDraft')).toHaveValue('modal unsaved');await expect(page.locator('#modalDraft')).toBeFocused();
 await page.evaluate(()=>window.testShortcut.closeModal());
 await page.frameLocator('iframe').locator('#frameDraft').focus();
 await page.keyboard.press('Control+b');await expect(space).toHaveAttribute('open','');
 await page.keyboard.press('Control+b');await expect(space).toHaveCount(0);
 await expect(page.frameLocator('iframe').locator('#frameDraft')).toBeFocused();
 await page.locator('#outside').focus();await page.keyboard.press('Control+Shift+b');await expect(space).toHaveCount(0);
 await page.keyboard.press('Meta+b');await expect(space).toHaveAttribute('open','');
 await page.keyboard.press('Meta+b');await page.keyboard.press('Meta+b');await expect(space).toHaveAttribute('data-spatial-visible','');
 await space.locator('#launch').click();await expect(space).toHaveCount(0);await expect(page).toHaveURL(/#\/reports\?open=123$/);
 await page.keyboard.press('Meta+b');await expect(space).toHaveAttribute('open','');
 await page.evaluate(()=>{const gate=document.createElement('div');gate.className='bes-mfa-shield';document.body.append(gate)});
 await expect(space).toHaveCount(0);await page.keyboard.press('Meta+b');await expect(space).toHaveCount(0);
 await page.evaluate(()=>document.querySelector('.bes-mfa-shield').remove());
 await page.evaluate(()=>window.testShortcut.setAllowed(false));await page.keyboard.press('Meta+b');await expect(space).toHaveCount(0);
});

test('Brian OS spatial overlay renders full workspace with existing actions and respects reduced motion',async({page})=>{
 await page.goto('/tests/fixtures/brian-os-shortcut.html?real=1#/dashboard');
 await page.waitForFunction(()=>!!window.testShortcut);
 await page.keyboard.press('Meta+b');const space=page.locator('dialog.bos-spatial-dialog');
 await expect(space.locator('.bos-greeting h1')).toHaveText('Chào Nguyễn Anh Tuấn.');
 await expect(space.getByText('Thu Brian OS',{exact:true})).toBeVisible();
 await page.waitForTimeout(750);await page.screenshot({path:test.info().outputPath('spatial-open.png')});
 await space.getByRole('button',{name:'Điều hành',exact:true}).click();await expect(page.getByRole('dialog',{name:'Brian OS Control Center'})).toBeVisible();
 await page.keyboard.press('Meta+b');await expect(space).toHaveCount(0);
 await expect(page).toHaveURL(/#\/dashboard$/);
 await page.emulateMedia({reducedMotion:'reduce'});
 await page.keyboard.press('Control+b');await expect(space).toHaveAttribute('data-spatial-visible','');
 await expect(space.locator('.bos-greeting h1')).toBeVisible();
 expect(await space.evaluate(el=>getComputedStyle(el).transitionDuration)).toBe('0s');
 await page.keyboard.press('Control+b');await expect(space).toHaveCount(0);
});

// Sample actual screen position on successive display frames, not merely the
// final transform: an instant jump to an offscreen endpoint must fail.
async function startSpatialTrace(page){
 await page.evaluate(()=>{
  window.bosTravel=[];window.bosTransitionEvents=[];
  const measure=()=>{
   const el=document.querySelector('dialog.bos-spatial-dialog[open]');
   if(el){const rect=el.getBoundingClientRect();const top=rect.top/innerHeight;window.bosTravel.push({top,width:rect.width/innerWidth,height:rect.height/innerHeight,center:(rect.left+rect.width/2)/innerWidth,time:performance.now(),duration:getComputedStyle(el).transitionDuration});}
  };
  const sample=()=>{measure();window.bosTraceId=requestAnimationFrame(sample)};
  window.bosTraceEvent=e=>{
   if(e.target.matches('dialog.bos-spatial-dialog')&&e.propertyName==='transform'){
    window.bosTransitionEvents.push({type:e.type,elapsed:e.elapsedTime});
    measure();
   }
  };
  for(const type of ['transitionrun','transitionend'])document.addEventListener(type,window.bosTraceEvent,true);
  window.bosTraceId=requestAnimationFrame(sample);
 });
}
async function stopSpatialTrace(page){
 return page.evaluate(()=>{
  cancelAnimationFrame(window.bosTraceId);
  for(const type of ['transitionrun','transitionend'])document.removeEventListener(type,window.bosTraceEvent,true);
  return {frames:window.bosTravel,events:window.bosTransitionEvents};
 });
}
function assertSpatialTravel({frames,events},direction){
 // Headless Chromium may miss display frames under CPU contention; two
 // distinct intermediate positions plus a completed native transform
 // transition prove real travel, rather than a jump between endpoints.
 const mid=frames.filter(f=>f.top>.02&&f.top<.98);
 const distinct=new Set(mid.map(f=>Math.round(f.top*40)));
 expect(distinct.size,JSON.stringify(frames.slice(0,15))).toBeGreaterThanOrEqual(2);
 expect(Math.max(...frames.map(f=>f.top))).toBeGreaterThan(.82);
 expect(Math.min(...frames.map(f=>f.top))).toBeLessThan(.06);
 // A full-width slide must fail: the live workspace genuinely pinches
 // toward the centre of the screen, remains symmetric and covers the
 // original viewport when settled.
 expect(Math.min(...frames.map(f=>f.width))).toBeLessThan(.10);
 expect(Math.max(...frames.map(f=>f.width))).toBeGreaterThan(.97);
 expect(frames.some(f=>f.width>.18&&f.width<.8&&f.height>f.width)).toBe(true);
 expect(Math.max(...frames.map(f=>Math.abs(f.center-.5)))).toBeLessThan(.025);
 const widthDelta=frames.at(-1).width-frames[0].width;
 expect(direction==='up'?widthDelta>.7:widthDelta<-.7).toBe(true);
 const delta=frames.at(-1).top-frames[0].top;
 expect(direction==='up'?delta<-.7:delta>.7).toBe(true);
 expect(events.some(e=>e.type==='transitionrun')).toBe(true);
 const ended=events.find(e=>e.type==='transitionend');
 expect(ended,'Expected actual CSS transform transition completion').toBeTruthy();
 expect(ended.elapsed).toBeCloseTo(direction==='up'?.48:.42,2);
}
for(const motion of ['on','off']){
 test('Brian OS spatial motion under production CSS: '+motion,async({page})=>{
  await page.goto('/tests/fixtures/brian-os-shortcut.html?real=1&motion='+motion+'#/dashboard');
  await page.waitForFunction(()=>!!window.testShortcut);
  const space=page.locator('dialog.bos-spatial-dialog');
  await startSpatialTrace(page);
  await page.keyboard.press('Meta+b');
  await expect(space.locator('.bos-greeting h1')).toBeVisible();
  await expect(space).toHaveAttribute('data-spatial-visible','');
  expect(await space.evaluate(el=>getComputedStyle(el).transitionProperty)).toBe('transform');
  await page.waitForTimeout(750);
  await expect(space).not.toHaveAttribute('data-spatial-moving','enter');
  assertSpatialTravel(await stopSpatialTrace(page),'up');
  await startSpatialTrace(page);
  await page.keyboard.press('Meta+b');
  await expect(space).toHaveCount(0);
  assertSpatialTravel(await stopSpatialTrace(page),'down');
  await expect(page).toHaveURL(/#\/dashboard$/);
 });
}


for (const [width,height] of [[3840,2160],[2048,1280],[1363,936],[1366,768],[1024,640],[390,844]]) {
 test(`refinement all widgets ${width}x${height}`,async({page})=>{
  await page.setViewportSize({width,height});
  await page.goto(fixture+'?theme=liquid');
  const os=page.locator('.bos');
  await os.locator('.bos-v2-launch').click();
  const center=page.getByRole('dialog',{name:'Brian OS Control Center'});
  await center.getByRole('button',{name:'Cá nhân hóa',exact:true}).click();
  for(const name of ['Smart Today','Thông báo','Focus Insights']) await center.getByRole('checkbox',{name,exact:true}).check();
  await page.keyboard.press('Escape');
  await expect(os.locator('.bos-v2-mini')).toHaveCount(3);
  const layout=await os.evaluate(root=>{
   const rect=e=>e.getBoundingClientRect(),visible=e=>getComputedStyle(e).display!=='none';
   const widgets=[...root.querySelectorAll('.bos-widget')].filter(visible);
   const contains=(a,b)=>b.top>=a.top-1&&b.bottom<=a.bottom+1&&b.left>=a.left-1&&b.right<=a.right+1;
   const overlap=(a,b)=>Math.min(a.right,b.right)-Math.max(a.left,b.left)>1&&Math.min(a.bottom,b.bottom)-Math.max(a.top,b.top)>1;
   const outside=widgets.flatMap(w=>[...w.querySelectorAll('h2,p,button,.bos-month,.bos-calendar-grid,.bos-date-label')].filter(e=>visible(e)&&!contains(rect(w),rect(e))).map(e=>e.textContent));
   return {outside,overlap:widgets.some((w,i)=>widgets.slice(i+1).some(v=>overlap(rect(w),rect(v)))),clipped:root.querySelector('.bos-widgets').scrollHeight>root.querySelector('.bos-widgets').clientHeight+2,horizontal:document.documentElement.scrollWidth>innerWidth+1};
  });
  expect(layout).toEqual({outside:[],overlap:false,clipped:false,horizontal:false});
  if(width>=900&&width<2500&&height<=1500){
   const dock=await os.locator('.bos-dock').boundingBox();
   expect(dock.y+dock.height).toBeLessThanOrEqual(height+2);
   const work=await os.locator('.bos-liquid-workspace').boundingBox();
   const column=await os.locator('.bos-widgets').boundingBox();
   expect(Math.abs(work.y-column.y)).toBeLessThanOrEqual(2);
   // With five widgets enabled, even the last card remains reachable.
   await os.locator('.bos-v2-mini').last().scrollIntoViewIfNeeded();
   await expect(os.locator('.bos-v2-mini').last()).toBeInViewport();
   await expect(os.locator('.bos-dock')).toBeInViewport();
  }else{
   await os.locator('.bos-dock').scrollIntoViewIfNeeded();
   await expect(os.locator('.bos-dock')).toBeInViewport();
  }
  await page.screenshot({path:test.info().outputPath('all-widgets.png'),fullPage:true,animations:'disabled'});
 });
}


test('Spatial fold retains glass material and retargets without replacing the workspace',async({page})=>{
 await page.goto('/tests/fixtures/brian-os-shortcut.html?real=1#/dashboard');
 await page.waitForFunction(()=>!!window.testShortcut);
 const space=page.locator('dialog.bos-spatial-dialog');
 await page.keyboard.press('Meta+b');
 await expect(space).toHaveAttribute('data-spatial-visible','');
 await expect(space).not.toHaveAttribute('data-spatial-moving','enter');
 const material=()=>space.evaluate(el=>{
  const style=selector=>getComputedStyle(el.querySelector(selector));
  return {filter:style('.bos-liquid-koi .bos-liquid-material').filter,
   backdrop:style('.bos-header').backdropFilter,
   layer:getComputedStyle(el).willChange,contain:getComputedStyle(el).contain};
 });
 const settled=await material();
 await page.keyboard.press('Meta+b');
 await expect(space).toHaveAttribute('data-spatial-moving','exit');
 expect(await material()).toEqual(settled);
 await page.keyboard.press('Meta+b');
 await expect(space).toHaveAttribute('data-spatial-visible','');
 await expect(space).not.toHaveAttribute('data-spatial-moving','enter');
 expect(await material()).toEqual(settled);
 await page.keyboard.press('Meta+b');
 await expect(space).toHaveCount(0);
 await expect(page).toHaveURL(/#\/dashboard$/);
});
