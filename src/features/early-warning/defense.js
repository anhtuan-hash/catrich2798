// v9 council mode: read-only, fixed synthetic inputs only. No cloud, storage or user notes.
import {STUDENTS, CLASSES, WEEKS, SKILLS, LEVELS, VALIDATION, summarize, csvCell} from './model.js';

export const DEFENSE_VERSION = 'v9';
const LOCKED = Object.freeze({
  PILOT:'693daae2551ef40ed45b52a6131480674e2ae4ba79c92dbcb0fcf45629a0ee75',
  VAL:'1aa735260aeff04741c3fdc6cd289556c59b1b38290146d7fb7e163e99e6881b'
});
const expected = {'10.1':26,'10.2':26,'10.3':26,'10.4':25,'10.5':25,'10.6':27,'10.7':26,'10.8':26,'10.9':27,'10.10':28,'10.11':28,'10.12':25,'11.1':27,'11.2':27,'11.3':27,'11.4':27,'11.5':17,'11.6':18};
const r2 = x => Math.round(x*100)/100;
const pct = (a,b) => b?r2(100*a/b):null;
const fmt = x => x===null?'—':new Intl.NumberFormat('vi-VN',{maximumFractionDigits:2}).format(x);
const esc = x => String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const aggregate = (rows,label) => {
  const s=summarize(rows);
  return {scope:label,n:s.n,alerts:s.flagged,veryHigh:s.levels[3],levels:s.levels,
    achievedT0:s.before,achievedT8:s.after,rateT0:pct(s.before,s.n),rateT8:pct(s.after,s.n),
    deltaPP:pct(s.after-s.before,s.n),meanT0:r2(s.pre),meanT8:r2(s.post),
    weeks:s.progress.map((w,i)=>({week:WEEKS[i],mean:r2(w.mean),achieved:w.mastered,rate:pct(w.mastered,s.n)})),
    skills:s.skills.map((v,i)=>({skill:SKILLS[i],T0:r2(v.pre),T8:r2(v.post)}))};
};
export function evidenceBundle(at = new Date().toISOString()) {
  if(STUDENTS.length!==458 || new Set(STUDENTS.map(s=>s.id)).size!==458 || CLASSES.length!==18 ||
      STUDENTS.some(s=>!/^PILOT-\d{3}$/.test(s.id)||!Object.hasOwn(expected,s.cls)) ||
      CLASSES.some(c=>STUDENTS.filter(s=>s.cls===c).length!==expected[c])) throw Error('Dữ liệu mô phỏng không đúng cơ cấu khóa.');
  const pilot=aggregate(STUDENTS,'Toàn bộ 18 lớp'), classes=CLASSES.map(c=>aggregate(STUDENTS.filter(s=>s.cls===c),c));
  if(pilot.alerts!==224 || pilot.veryHigh!==46 || pilot.achievedT0!==236 || pilot.achievedT8!==309)throw Error('Không khớp số liệu hồ sơ mô phỏng khóa.');
  const v=VALIDATION.ari;
  if(v.TP!==166 || v.FN!==34 || v.FP!==76 || v.TN!==182 || VALIDATION.n!==458) throw Error('Không khớp đối chứng VAL đã lưu.');
  return {version:DEFENSE_VERSION,source:'MO_PHONG',generatedAt:at,scope:'458 hồ sơ mô phỏng; 18 lớp khối 10–11',
    sourceCsvSha256Reference:LOCKED,hashNote:'SHA-256 của hai CSV gốc trong hồ sơ v7; trang này không tải hoặc băm lại CSV. PILOT thống kê trực tiếp từ bộ nhúng; VAL là đối chứng tổng hợp khóa.',
    warning:'VAL và PILOT là hai kịch bản mô phỏng độc lập cùng cơ cấu 458; không phải 916 học sinh thực. Không kết luận tác động thật, không phải minh chứng nghiệm thu.',
    pilot, grades:['10','11'].map(g=>aggregate(STUDENTS.filter(s=>s.grade===g),'Khối '+g)),classes,
    val:{n:VALIDATION.n,TP:v.TP,FN:v.FN,FP:v.FP,TN:v.TN,sensitivity:pct(v.TP,v.TP+v.FN),specificity:pct(v.TN,v.TN+v.FP),precision:pct(v.TP,v.TP+v.FP),accuracy:pct(v.TP+v.TN,VALIDATION.n)},
    realPilot:'Chưa có kết quả thực tế trong gói; chế độ chuẩn bị thực tế tách riêng.'};
}
const rowValues=s=>[s.scope,s.n,s.alerts,s.veryHigh,s.achievedT0,s.achievedT8,s.rateT0,s.rateT8,s.deltaPP,s.meanT0,s.meanT8];
const HEAD=['Phạm vi','n','Cảnh báo','Rất cao','Đạt T0 (n)','Đạt T8 (n)','T0 (%)','T8 (%)','Chênh (điểm %)','M T0/100','M T8/100'];
export function evidenceCSV(e) {
  // Entire class/grade scope; contains no learner ID, plan, notes, account or real data.
  return '\uFEFF'+[['Nguồn','Phiên bản',...HEAD],...[e.pilot,...e.grades,...e.classes].map(s=>[e.source,e.version,...rowValues(s)])].map(a=>a.map(csvCell).join(',')).join('\r\n');
}
function tableHTML(rows) {return '<table><thead><tr>'+HEAD.map(x=>'<th scope="col">'+esc(x)+'</th>').join('')+'</tr></thead><tbody>'+rows.map(s=>'<tr>'+rowValues(s).map((x,i)=>i===0?'<th scope="row">'+esc(x)+'</th>':'<td>'+esc(x)+'</td>').join('')+'</tr>').join('')+'</tbody></table>';}
export function evidenceHTML(e) {
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>Brian – Báo cáo tổng hợp MÔ PHỎNG v9</title><style>body{font:15px/1.5 system-ui;color:#132c3b;max-width:1050px;margin:32px auto;padding:0 20px}h1{font-size:28px}table{border-collapse:collapse;width:100%;font-size:12px}th,td{padding:7px;border:1px solid #cbd5df;text-align:right}th:first-child{text-align:left}thead{background:#eef4f4}aside{border-left:4px solid #b52a32;padding:10px;background:#fff4f2}code{overflow-wrap:anywhere}@media print{body{margin:0;padding:0;font-size:11pt}table{font-size:8pt}tr{break-inside:avoid}thead{display:table-header-group}}</style><main><h1>Brian | Tổng hợp minh chứng mô phỏng v9</h1><p>Trường Trung – Tiểu học Pétrus Ký. '+esc(e.scope)+'</p><aside><strong>MÔ PHỎNG – không phải kết quả thực tế.</strong> '+esc(e.warning)+'</aside><h2>PILOT – Đối chiếu T0/T8</h2><p>'+e.pilot.achievedT0+'/'+e.pilot.n+' đạt T0 ('+fmt(e.pilot.rateT0)+'%), '+e.pilot.achievedT8+'/'+e.pilot.n+' đạt T8 ('+fmt(e.pilot.rateT8)+'%); chênh +'+fmt(e.pilot.deltaPP)+' điểm phần trăm.</p>'+tableHTML([e.pilot,...e.grades,...e.classes])+'<h2>VAL – Đối chứng tổng hợp khóa</h2><p>TP '+e.val.TP+' · FN '+e.val.FN+' · FP '+e.val.FP+' · TN '+e.val.TN+'; độ nhạy '+fmt(e.val.sensitivity)+'%; độ đặc hiệu '+fmt(e.val.specificity)+'%.</p><h2>Nguồn và giới hạn</h2><p>'+esc(e.hashNote)+'</p><p>PILOT: <code>'+LOCKED.PILOT+'</code><br>VAL: <code>'+LOCKED.VAL+'</code></p><p>'+esc(e.realPilot)+'</p><p>Tạo lúc (UTC): '+esc(e.generatedAt)+'</p></main></html>';
}
function download(name,data,type) {
  const url=URL.createObjectURL(new Blob([data],{type}));
  const a=document.createElement('a');a.href=url;a.download=name;a.hidden=true;
  document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export function mountDefense(host) {
  let e;try{e=evidenceBundle();}catch(err){host.textContent=err.message;return ()=>host.replaceChildren();}
  const scopeOptions=[['all','Toàn bộ 18 lớp'],['10','Khối 10'],['11','Khối 11']];
  host.innerHTML='<section class="ew-shell ew-defense" aria-label="Trình diễn hội đồng">'+
  '<div class="ew-context"><span class="ew-sim"><i></i>MÔ PHỎNG</span><span>BRIAN / HỒ SƠ SÁNG KIẾN V9</span></div>'+
  '<h1>Trình diễn <span>hội đồng</span></h1><p class="def-sub">Cảnh báo sớm và can thiệp học tập môn Tiếng Anh THPT – Pétrus Ký</p>'+
  '<div class="ew-simulation-note"><span>Chỉ mô phỏng</span>'+esc(e.warning)+'</div>'+
  '<div class="def-toolbar"><label>Phạm vi trình diễn<select data-def-scope>'+scopeOptions.map(([key,label])=>'<option value="'+key+'">'+esc(label)+'</option>').join('')+'</select></label><div class="def-actions"><button type="button" class="ew-btn ew-primary" data-def-download="html">Tải báo cáo in (HTML)</button><button type="button" class="ew-btn" data-def-download="csv">Tải bảng 18 lớp</button><button type="button" class="ew-btn" data-def-download="json">Tải minh chứng JSON</button></div></div><p class="def-help">Tệp tải luôn bao gồm toàn bộ 18 lớp mô phỏng; không chứa ghi chú, mã học sinh hay dữ liệu thật.</p><p role="status" class="def-status"></p><div data-def-body></div>'+
  '<div class="def-bottom"><div><h2>Kiểm định mô phỏng VAL</h2><p>Đối chứng tổng hợp đã khóa; không thay đổi theo bộ lọc PILOT.</p><div class="def-val">'+[['Phát hiện đúng',e.val.TP],['Bỏ sót',e.val.FN],['Cảnh báo nhầm',e.val.FP],['Loại đúng',e.val.TN]].map(([n,v])=>'<div><strong>'+v+'</strong><span>'+n+'</span></div>').join('')+'</div><p>Độ nhạy <strong>'+fmt(e.val.sensitivity)+'%</strong> · Độ đặc hiệu <strong>'+fmt(e.val.specificity)+'%</strong></p></div>'+
  '<div><h2>Quy trình sử dụng</h2><ol><li>Kiểm tra dữ liệu và tín hiệu ARI/cờ kỹ năng.</li><li>Giáo viên xác minh nguyên nhân, chọn tầng hỗ trợ.</li><li>Đặt mục tiêu và theo dõi T0–T8; điều chỉnh khi cần.</li><li>Kiểm chứng, đối chiếu hiệu quả thật trước khi công nhận.</li></ol><p>Không tự kết luận học sinh hụt chuẩn; không dùng kết quả mô phỏng làm kết quả áp dụng thật.</p></div></div></section>';
  const select=host.querySelector('[data-def-scope]'), body=host.querySelector('[data-def-body]'), status=host.querySelector('.def-status');
  function render(){
    const s=e.grades.find(x=>x.scope==='Khối '+select.value)||e.pilot;
    const cl=s===e.pilot?e.classes:e.classes.filter(c=>c.scope.startsWith(select.value+'.'));
    body.innerHTML='<div class="ew-metrics def-metrics">'+[['Hồ sơ',s.n,'Mô phỏng'],['Cảnh báo',s.alerts,s.veryHigh+' mức ARI rất cao'],['Đạt T0',fmt(s.rateT0)+'%',s.achievedT0+'/'+s.n],['Đạt T8',fmt(s.rateT8)+'%','+'+fmt(s.deltaPP)+' điểm %']].map(([k,v,m])=>'<div class="ew-metric"><span>'+esc(k)+'</span><strong>'+esc(v)+'</strong><small>'+esc(m)+'</small></div>').join('')+'</div>'+
    '<div class="def-progress"><h2>Diễn tiến đạt ngưỡng (PILOT)</h2><div class="def-bars">'+s.weeks.map(w=>'<div class="def-bar"><span>T'+w.week+'</span><div class="def-track"><div style="width:'+w.rate+'%"></div></div><strong>'+fmt(w.rate)+'%</strong><small>'+w.achieved+'/'+s.n+'</small></div>').join('')+'</div></div>'+
    '<div class="def-table"><h2>Đối chiếu theo lớp</h2><div class="def-scroll" role="region" aria-label="Bảng tổng hợp lớp, cuộn ngang nếu cần" tabindex="0">'+tableHTML(cl)+'</div></div>';
  }
  function changed(){render();status.textContent='';}
  function clicked(ev){const b=ev.target.closest?.('[data-def-download]');if(!b||!host.contains(b))return;try{const pack=evidenceBundle();const kind=b.dataset.defDownload;const out={html:['Brian_Bao_cao_MO_PHONG_v9.html',evidenceHTML(pack),'text/html;charset=utf-8'],csv:['Brian_18_lop_MO_PHONG_v9.csv',evidenceCSV(pack),'text/csv;charset=utf-8'],json:['Brian_Minh_chung_MO_PHONG_v9.json',JSON.stringify(pack,null,2),'application/json;charset=utf-8']}[kind];if(!out)return;download(...out);status.textContent='Đã yêu cầu tải '+out[0]+'. Kiểm tra thư mục tải xuống.';}catch(err){status.textContent='Không thể tạo tệp: '+err.message;}}
  select.addEventListener('change',changed);host.addEventListener('click',clicked);render();
  return ()=>{select.removeEventListener('change',changed);host.removeEventListener('click',clicked);host.replaceChildren();};
}
