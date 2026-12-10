import {unionDuration} from './insights.js';
const escapeHtml=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
export function evidenceHtml(events,{from='',to='',project='',language='vi'}={}){
 const en=language==='en', tr=(vi,e)=>en?e:vi;
 const esc=escapeHtml;
 const total=unionDuration(events.map(e=>({action:e.event,createdAt:e.timestamp,durationMs:e.durationMs})));
 const minutes=Math.floor(total/60000);
 const items=events.filter(e=>e.event!=='active.sample');
 const safeLink=url=>/^https:\/\/drive\.google\.com\/open\?id=[A-Za-z0-9_-]+$/.test(url||'')?'<a href="'+esc(url)+'" rel="noopener noreferrer">Drive</a>':'';
 const table=items.map(e=>'<tr><td>'+esc(e.timestamp)+'</td><td>'+esc(e.event)+'</td><td>'+esc(e.document)+'</td><td>'+esc(e.project)+'</td><td>'+safeLink(e.driveLink)+'</td></tr>').join('');
 return '<!doctype html><html lang="'+(en?'en':'vi')+'"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'; style-src \'unsafe-inline\';"><title>'+tr('Hồ sơ minh chứng công việc','Work evidence report')+'</title><style>@page{size:A4;margin:15mm}*{box-sizing:border-box}body{font:13px/1.5 Arial,sans-serif;color:#173644;max-width:1000px;margin:30px auto;padding:12px}h1{font:30px Georgia,serif;margin:12px 0;color:#a2242d}header{border-bottom:2px solid #a2242d;padding-bottom:14px}.metrics{display:flex;gap:24px;padding:18px 0}.metrics div{flex:1;border-bottom:1px solid #d8d1c3;padding:8px}.metrics b{display:block;font-size:24px}table{width:100%;border-collapse:collapse;font-size:11px}th,td{text-align:left;padding:7px;border-bottom:1px solid #d8d1c3;overflow-wrap:anywhere}th{background:#f0e8d8}tr{break-inside:avoid}thead{display:table-header-group}footer{margin-top:20px;color:#66716d}@media print{body{margin:0;padding:0}}</style></head><body><header><small>AUGUSTOPHILE / WORKSPACE STUDIO</small><h1>'+tr('Hồ sơ minh chứng công việc','Work evidence report')+'</h1><div>'+esc(from||'—')+' → '+esc(to||'—')+' · '+esc(project||tr('Tất cả dự án','All projects'))+'</div></header><div class="metrics"><div><b>'+minutes+'</b>'+tr('Phút hoạt động ước tính','Estimated active minutes')+'</div><div><b>'+items.length+'</b>'+tr('Sự kiện công việc','Work events')+'</div><div><b>'+new Set(events.filter(e=>e.documentId).map(e=>e.documentId)).size+'</b>'+tr('Tài liệu','Documents')+'</div></div><h2>'+tr('Nhật ký hoạt động','Activity log')+'</h2><table><thead><tr>'+[tr('Thời gian (UTC)','Timestamp (UTC)'),tr('Sự kiện','Event'),tr('Nội dung','Item'),tr('Dự án','Project'),'Drive'].map(x=>'<th>'+x+'</th>').join('')+'</tr></thead><tbody>'+table+'</tbody></table><footer>'+tr('Dữ liệu từ nhật ký Workspace. Thời gian chỉ là ước tính, đã loại khoảng trùng lặp trong phạm vi báo cáo; không chứng minh mức độ tập trung. Có thể in hoặc lưu PDF bằng trình duyệt.','Workspace log data. Time is an estimate with overlapping intervals removed within this report; it does not measure attention. Print or save as PDF in your browser.')+'</footer></body></html>';
}
export function reorderTabs(tabs,from,to){if(from===to||!tabs.includes(from)||!tabs.includes(to))return tabs;const next=tabs.filter(id=>id!==from);next.splice(tabs.indexOf(to),0,from);return next;}
export function splitRatio(value){return Math.min(75,Math.max(25,Number(value)||50));}

export function closeWorkbenchTabs(tabs,active,closing){
 const removed=new Set(closing),next=tabs.filter(id=>!removed.has(id));
 if(next.includes(active))return {tabs:next,active};
 const index=tabs.indexOf(active);
 return {tabs:next,active:tabs.slice(index+1).find(id=>!removed.has(id))||tabs.slice(0,Math.max(0,index)).reverse().find(id=>!removed.has(id))||next[0]||null};
}
export const workbenchDirection=value=>value==='vertical'?'vertical':'horizontal';
