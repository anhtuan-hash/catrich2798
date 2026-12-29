import JSZip from 'jszip';
import {analysisSummary,CLASSES,DECISIONS,GROUPS,LEVELS,SKILLS,STATUS,WEEKS,mean,mastery,round,percent} from './model.js';

const NS='http://schemas.openxmlformats.org/';
const enc=s=>String(s??'').replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g,'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
const X='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const note='DỮ LIỆU MÔ PHỎNG PILOT. Không phải kết quả thực nghiệm, không dùng để xếp loại hoặc quyết định về học sinh thật. Các kế hoạch và nhật ký trên Brian độc lập với kết quả tuần 8 mô phỏng.';
const fmt=n=>round(n,2);
const ratio=(n,d)=>d?fmt(percent(n,d)):null;
const date=()=>new Date().toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
const contentType=(overrides)=>X+'<Types xmlns="'+NS+'package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/>'+overrides.map(([p,t])=>'<Override PartName="'+p+'" ContentType="'+t+'"/>').join('')+'</Types>';
const rels=(items)=>X+'<Relationships xmlns="'+NS+'package/2006/relationships">'+items.map(([id,type,target])=>'<Relationship Id="'+id+'" Type="'+NS+'officeDocument/2006/relationships/'+type+'" Target="'+target+'"/>').join('')+'</Relationships>';
const kinds={docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document',xlsx:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'};
export function reportData(rows,workspace){
  const a=analysisSummary(rows),n=rows.length;
  const reviewed=rows.filter(s=>workspace.reviews[s.id]&&workspace.reviews[s.id].decision!==DECISIONS[0]).length;
  const plans=rows.map(s=>workspace.plans[s.id]).filter(Boolean);
  const summary=[
    ['Chỉ số','Giá trị'],
    ['Hồ sơ trong phạm vi',n],['Cảnh báo đầu vào',a.flagged],['Đạt ngưỡng tuần 0',a.before],['Đạt ngưỡng tuần 8',a.after],
    ['Tỷ lệ đạt tuần 0 (%)',ratio(a.before,n)],['Tỷ lệ đạt tuần 8 (%)',ratio(a.after,n)],
    ['Thay đổi (điểm phần trăm)',n?fmt(percent(a.after,n)-percent(a.before,n)):null],
    ['Điểm trung bình đầu vào /100',n?fmt(a.pre):null],['Điểm trung bình tuần 8 /100',n?fmt(a.post):null],
    ['Hồ sơ đã rà soát trên Brian',reviewed],['Kế hoạch đã lập trên Brian',plans.length],
    ['Kế hoạch đang can thiệp',plans.filter(p=>p.status===STATUS[1]).length],['Kế hoạch hoàn thành',plans.filter(p=>p.status===STATUS[3]).length],
    ['Buổi ghi nhật ký trên Brian',plans.reduce((sum,p)=>sum+p.sessions.length,0)],
  ];
  const groups=[['Nhóm mô phỏng','n','Tuần 0','Tuần 8','Chênh lệch','Đạt T0','Đạt T8','Buổi dự','Buổi kế hoạch'],...a.groups.map(g=>[g.label,g.n,fmt(g.pre),fmt(g.post),fmt(g.gain),g.before,g.after,g.attended,g.planned])];
  const classRows=[['Lớp','n','Cảnh báo','Đạt T0','Đạt T8','Điểm T0','Điểm T8','Chênh lệch'],...CLASSES.map(cls=>({cls,a:analysisSummary(rows.filter(s=>s.cls===cls))})).filter(x=>x.a.n).map(({cls,a:g})=>[cls,g.n,g.flagged,g.before,g.after,fmt(g.pre),fmt(g.post),fmt(g.post-g.pre)])];
  const progress=[['Tuần','Điểm trung bình /100','Số đạt','Tỷ lệ đạt (%)'],...a.progress.map((p,i)=>[WEEKS[i],n?fmt(p.mean):null,p.mastered,ratio(p.mastered,n)])];
  const transition=[['Trạng thái','Số hồ sơ'],...['Chưa đạt → Chưa đạt','Chưa đạt → Đạt','Đạt → Chưa đạt','Đạt → Đạt'].map((s,i)=>[s,a.transition[i]])];
  const details=[['Mã PILOT','Lớp','ARI','Mức ARI','Cảnh báo','Điểm T0','Điểm T8','Đạt T0','Đạt T8','Nhóm mô phỏng','Rà soát','Lý do','Tầng can thiệp','Kỹ năng','Mục tiêu','Ngày rà soát','Trạng thái','Hoạt động / điều chỉnh','Số buổi Brian'],...rows.map(s=>{
    const r=workspace.reviews[s.id],p=workspace.plans[s.id];
    return [s.id,s.cls,s.ari,LEVELS[s.level],s.flag?'Có':'Không',fmt(s.pre),fmt(s.post),s.before?'Có':'Không',s.after?'Có':'Không',GROUPS[s.group]||s.group,r?.decision||DECISIONS[0],r?.reason||'',p?.tier||'',p?.skill||'',p?.objective||'',p?.reviewDate||'',p?.status||'',p?.notes||'',p?.sessions?.length||0];
  })];
  const skills=[['Mã PILOT','Lớp','Tuần',...SKILLS,'Trung bình','Đạt ngưỡng'],...rows.flatMap(s=>s.skills.map((k,i)=>[s.id,s.cls,WEEKS[i],...k,fmt(mean(k)),mastery(k)?'Có':'Không']))];
  const sessions=[['Mã PILOT','Lớp','Buổi','Ngày hỗ trợ','Điểm /100','Hoạt động và phản hồi'],...rows.flatMap(s=>(workspace.plans[s.id]?.sessions||[]).map((j,i)=>[s.id,s.cls,i+1,j.date,j.score===''?null:Number(j.score),j.note]))];
  return {summary,groups,classRows,progress,transition,details,skills,sessions};
}
const col=i=>{let s='';for(i++;i;i=Math.floor((i-1)/26))s=String.fromCharCode(65+(i-1)%26)+s;return s;};
function worksheet(rows,widths,headerRow=1){
  const cols=rows[headerRow-1].length,range='A'+headerRow+':'+col(cols-1)+rows.length;
  const cell=(v,c,r)=>v===null||v===undefined?'':typeof v==='number'&&Number.isFinite(v)?'<c r="'+col(c)+r+'" s="'+(r===headerRow?1:2)+'"><v>'+v+'</v></c>':'<c r="'+col(c)+r+'" t="inlineStr" s="'+(r===headerRow?1:3)+'"><is><t xml:space="preserve">'+enc(v)+'</t></is></c>';
  return X+'<worksheet xmlns="'+NS+'spreadsheetml/2006/main"><dimension ref="A1:'+col(cols-1)+rows.length+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="'+headerRow+'" topLeftCell="A'+(headerRow+1)+'" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><sheetFormatPr defaultRowHeight="16"/><cols>'+Array.from({length:cols},(_,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+(widths[i]||15)+'" customWidth="1"/>').join('')+'</cols><sheetData>'+rows.map((row,i)=>{const lineN=Math.max(1,...row.map((v,c)=>typeof v==='string'?Math.ceil(v.length/Math.max(6,(i<headerRow-1?widths.reduce((a,b)=>a+b,0):widths[c]||15)*0.90)):1));const height=Math.min(400,Math.max(i===headerRow-1?28:16,lineN*15+4));return '<row r="'+(i+1)+'" ht="'+height+'" customHeight="1">'+row.map((v,c)=>cell(v,c,i+1)).join('')+'</row>';}).join('')+'</sheetData><autoFilter ref="'+range+'"/>'+(headerRow>1?'<mergeCells count="'+(headerRow-1)+'">'+Array.from({length:headerRow-1},(_,i)=>'<mergeCell ref="A'+(i+1)+':'+col(cols-1)+(i+1)+'"/>').join('')+'</mergeCells>':'')+'</worksheet>';
}
export async function buildXlsx(rows,workspace){
  const d=reportData(rows,workspace),zip=new JSZip();
  const specs=[['Tong hop',[['CẢNH BÁO SỚM & CAN THIỆP - MÔ PHỎNG'],[note],['Xuất lúc: '+date()],...d.summary],[54,23],4],['Theo lop',d.classRows,[13,13,15,13,13,14,14,15],1],['Tien bo',d.progress,[13,24,15,19],1],['Chuyen trang thai',d.transition,[36,16],1],['Nhom kich ban',d.groups,[28,10,13,13,15,14,14,14,18],1],['Ho so',d.details,[17,12,12,15,14,12,12,12,12,24,23,40,20,23,40,17,20,42,15],1],['Ky nang',d.skills,[18,12,12,13,13,13,13,24,16,16],1],['Nhat ky',d.sessions,[17,12,12,18,16,60],1]];
  zip.file('[Content_Types].xml',contentType([['/xl/workbook.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml'],['/xl/styles.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml'],...specs.map((_,i)=>['/xl/worksheets/sheet'+(i+1)+'.xml','application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml'])]));
  zip.file('_rels/.rels',rels([['rId1','officeDocument','xl/workbook.xml']]));
  zip.file('xl/workbook.xml',X+'<workbook xmlns="'+NS+'spreadsheetml/2006/main" xmlns:r="'+NS+'officeDocument/2006/relationships"><bookViews><workbookView activeTab="0"/></bookViews><sheets>'+specs.map(([name],i)=>'<sheet name="'+enc(name)+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels',rels([...specs.map((_,i)=>['rId'+(i+1),'worksheet','worksheets/sheet'+(i+1)+'.xml']),['rId'+(specs.length+1),'styles','styles.xml']]));
  zip.file('xl/styles.xml',X+'<styleSheet xmlns="'+NS+'spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF173E4B"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="4"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="center"/></xf><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
  specs.forEach(([_,r,w,h],i)=>zip.file('xl/worksheets/sheet'+(i+1)+'.xml',worksheet(r,w,h)));
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
const p=(text,style='')=>'<w:p>'+(style?'<w:pPr><w:pStyle w:val="'+style+'"/></w:pPr>':'')+'<w:r><w:t xml:space="preserve">'+enc(text)+'</w:t></w:r></w:p>';
function wordTable(rows,widths){
  return '<w:tbl><w:tblPr><w:tblW w:w="0" w:type="auto"/><w:tblBorders>'+['top','left','bottom','right','insideH','insideV'].map(tag=>'<w:'+tag+' w:val="single" w:sz="4" w:color="CBD5D8"/>').join('')+'</w:tblBorders><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>'+widths.map(w=>'<w:gridCol w:w="'+w+'"/>').join('')+'</w:tblGrid>'+rows.map((r,i)=>'<w:tr><w:trPr><w:cantSplit/>'+(i===0?'<w:tblHeader/>':'')+'</w:trPr>'+r.map((v,j)=>'<w:tc><w:tcPr><w:tcW w:w="'+widths[j]+'" w:type="dxa"/>'+(i===0?'<w:shd w:fill="E4ECEE"/>':'')+'</w:tcPr>'+p(v??'—',i===0?'TableHeader':'TableText')+'</w:tc>').join('')+'</w:tr>').join('')+'</w:tbl>';
}
const title='BÁO CÁO CẢNH BÁO SỚM VÀ CAN THIỆP HỌC TẬP';
const intro='Brian — Trường Trung - Tiểu học Pétrus Ký | Phạm vi bộ lọc hiện tại';
export async function buildDocx(rows,workspace){
  const d=reportData(rows,workspace),zip=new JSZip();
  const sections=[['1. Chỉ số tổng hợp',d.summary,[6000,2900]],['2. Tiến độ theo tuần',d.progress,[1300,2900,2000,2700]],['3. Chuyển trạng thái',d.transition,[6000,2900]],['4. Theo lớp',d.classRows,[1100,700,1200,1000,1000,1300,1300,1300]],['5. Nhóm kịch bản',d.groups,[2100,550,950,950,950,800,800,900,900]]];
  const body=p(title,'Title')+p(intro)+p('Thời điểm xuất: '+date())+p(note,'Note')+sections.map(([h,r,w])=>p(h,'Heading1')+wordTable(r,w)).join('')+p('Diễn giải: Tỷ lệ đạt dùng ngưỡng nội bộ (trung bình năm thành tố ≥ 60/100 và bốn kỹ năng ≥ 50/100). So sánh nhóm chỉ mang tính mô tả. Dữ liệu chi tiết và nhật ký được cung cấp bằng Excel/CSV.','Note')+'<w:sectPr><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1300" w:right="1400" w:bottom="1300" w:left="1400" w:header="600" w:footer="600" w:gutter="0"/></w:sectPr>';
  zip.file('[Content_Types].xml',contentType([['/word/document.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml'],['/word/styles.xml','application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml']]));
  zip.file('_rels/.rels',rels([['rId1','officeDocument','word/document.xml']]));
  zip.file('word/_rels/document.xml.rels',rels([['rId1','styles','styles.xml']]));
  zip.file('word/document.xml',X+'<w:document xmlns:w="'+NS+'wordprocessingml/2006/main"><w:body>'+body+'</w:body></w:document>');
  const style=(id,name,size,bold=false,extra='')=>'<w:style w:type="paragraph" w:styleId="'+id+'"><w:name w:val="'+name+'"/><w:pPr>'+extra+'<w:spacing w:after="80"/></w:pPr><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="'+size+'"/>'+(bold?'<w:b/>':'')+'</w:rPr></w:style>';
  zip.file('word/styles.xml',X+'<w:styles xmlns:w="'+NS+'wordprocessingml/2006/main"><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Times New Roman" w:hAnsi="Times New Roman"/><w:sz w:val="24"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="80"/></w:pPr></w:pPrDefault></w:docDefaults>'+style('Title','Title',32,true,'<w:keepNext/>')+style('Heading1','heading 1',26,true,'<w:keepNext/>')+style('Note','Note',22,false)+style('TableHeader','Table Header',20,true)+style('TableText','Table Text',20)+'</w:styles>');
  return zip.generateAsync({type:'uint8array',compression:'DEFLATE'});
}
const htmlTable=rows=>'<table><thead><tr>'+rows[0].map(v=>'<th>'+enc(v??'—')+'</th>').join('')+'</tr></thead><tbody>'+rows.slice(1).map(r=>'<tr>'+r.map(v=>'<td>'+enc(v??'—')+'</td>').join('')+'</tr>').join('')+'</tbody></table>';
export function printHtml(rows,workspace){
  const d=reportData(rows,workspace);
  return '<!doctype html><html lang="vi"><meta charset="utf-8"><title>Brian - Báo cáo mô phỏng</title><style>@page{size:A4;margin:16mm}body{font:12pt "Times New Roman",serif;color:#173E4B}h1{font-size:18pt;line-height:1.3}h2{font-size:14pt;break-after:avoid}p{line-height:1.4}.note{border:1px solid #a0b1b8;padding:8px}table{border-collapse:collapse;width:100%;margin:10px 0 18px;font-size:10pt}th,td{border:1px solid #aab8c0;padding:5px;text-align:left;overflow-wrap:anywhere}th{background:#e4ecee}tr{break-inside:avoid}thead{display:table-header-group}</style><body><h1>'+title+'</h1><p>'+enc(intro)+'<br>Xuất lúc: '+enc(date())+'</p><p class="note">'+enc(note)+'</p>'+[['1. Chỉ số tổng hợp',d.summary],['2. Tiến độ theo tuần',d.progress],['3. Chuyển trạng thái',d.transition],['4. Theo lớp',d.classRows],['5. Nhóm kịch bản',d.groups]].map(([h,r])=>'<h2>'+enc(h)+'</h2>'+htmlTable(r)).join('')+'<p class="note">So sánh nhóm chỉ mang tính mô tả. Xem Excel/CSV để kiểm tra hồ sơ và nhật ký chi tiết.</p></body></html>';
}
function download(bytes,extension,root){
  const url=URL.createObjectURL(new Blob([bytes],{type:kinds[extension]})),a=document.createElement('a');a.href=url;a.download='Brian_Bao_cao_MO_PHONG.'+extension;root.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
export async function downloadReport(action,rows,workspace,root){
  if(action==='export-xlsx')return download(await buildXlsx(rows,workspace),'xlsx',root);
  if(action==='export-docx')return download(await buildDocx(rows,workspace),'docx',root);
  if(action==='print'){
    const iframe=document.createElement('iframe');iframe.title='Báo cáo mô phỏng để in';iframe.style.cssText='position:fixed;left:-10000px;top:0;width:794px;height:1123px;border:0;';
    await new Promise((resolve,reject)=>{iframe.onload=()=>{try{iframe.contentWindow.focus();iframe.contentWindow.print();resolve();}catch(e){reject(e);}finally{setTimeout(()=>iframe.remove(),120000);}};iframe.onerror=reject;iframe.srcdoc=printHtml(rows,workspace);document.body.appendChild(iframe);});
  }
}
