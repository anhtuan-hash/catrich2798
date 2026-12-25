import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {chromium} from 'playwright';
const browser=await chromium.launch({executablePath:process.env.CHROME_BIN||undefined,headless:true,args:['--no-sandbox']});
const page=await browser.newPage({acceptDownloads:true,viewport:{width:1280,height:850}});
const html=`<!doctype html><html><body>
<a href="#giaovien">Giáo viên</a> <a href="#hocsinh">Lớp</a>
<select id="cbo_giaovien"><option value="a">Test teacher</option><option value="b">Second teacher</option></select><select id="cbo_tkb_tc"><option value="18">Week 18</option></select><div id="divMyText"></div>
<select id="cbo_lop"><option value="12">12.6</option></select><select id="cbo_tkbhs"><option value="18">Week 18</option></select><div id="divMyTextHS"></div>
<script>
function render(id,container,name) {const r=document.getElementById(container);r.innerHTML='<table id="'+id+'"><tr>'+['Buổi','Tiết','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'].map(s=>'<th>'+s+'</th>').join('')+'</tr>'+['S','C'].map(sess=>[1,2,3,4,5].map(p=>'<tr>'+(p===1?'<td rowspan="5">'+sess+'</td>':'')+'<td>'+p+'</td>'+Array.from({length:6},(_,i)=>'<td>'+(p===1&&i===0?name:'-')+'</td>').join('')+'</tr>').join('')).join('')+'</table>';}
render('printTable','divMyText','STALE');render('printTableHS','divMyTextHS','STALE');
window.loadTKB_GV=()=>{const x=gvid;setTimeout(()=>render('printTable','divMyText',x==='a'?'12.6 - Tiếng Anh':'12.6 - Ngữ văn'),300)};
window.loadTKB_HS=()=>{setTimeout(()=>render('printTableHS','divMyTextHS','Tiếng Anh'),300)};
</script></body></html>`;
try{
 await page.route('https://cm.pek.edu.vn/**',r=>r.fulfill({body:html,contentType:'text/html'}));
 await page.goto('https://cm.pek.edu.vn/vi/thoikhoabieu/main/frame/3/');
 for(const f of ['workbook.js','exporter.js'])await page.addScriptTag({content:await readFile(new URL('../tools/brian-sync-extension/'+f,import.meta.url),'utf8')});
 await page.locator('#brian-sync-panel').screenshot({path:'/tmp/brian-sync-desktop.png'});
 await page.getByRole('button',{name:'Xuất toàn bộ TKB'}).click();
 await page.getByText('Hoàn tất: 3 bảng, 180 ô.',{exact:false}).waitFor({timeout:15000});
 let [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'JSON',exact:true}).click()]);await download.saveAs('/tmp/brian-sync-test.json');
 const json=JSON.parse(await readFile('/tmp/brian-sync-test.json','utf8'));assert(json.complete);assert.equal(json.records.length,180);assert(!json.records.some(r=>r.raw==='STALE'));assert(json.records.some(r=>r.raw==='12.6 - Ngữ văn'));
 [download]=await Promise.all([page.waitForEvent('download'),page.getByRole('button',{name:'Excel (.xlsx)',exact:true}).click()]);await download.saveAs('/tmp/brian-sync-test.xlsx');
 await page.setViewportSize({width:390,height:844});await page.locator('#brian-sync-panel').screenshot({path:'/tmp/brian-sync-mobile.png'});
 await page.evaluate(()=>{window.loadTKB_GV=()=>{};});
 await page.getByRole('button',{name:'Xuất toàn bộ TKB'}).click();
 await page.getByRole('button',{name:'Dừng',exact:true}).click();
 await page.getByText('Chưa hoàn tất:',{exact:false}).waitFor({timeout:5000});assert(await page.getByRole('button',{name:'Xuất toàn bộ TKB'}).isDisabled());
 console.log('PASS: sequential loads, no stale data, downloads, cancellation, mobile layout screenshot');
}finally{await browser.close();}
