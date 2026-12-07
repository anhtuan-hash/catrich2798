// Minimal OOXML workbook, generated locally with the existing JSZip dependency.
import JSZip from 'jszip';
import {EXCEL_DETAIL_HEADERS,EXCEL_SUMMARY_HEADERS} from './lessonCheckAssessmentImport.js';
import {FEEDBACK_HEADERS} from './lessonCheckReportFeedback.js';
const esc=v=>String(v??'').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
const XML='<?xml version="1.0" encoding="UTF-8" standalone="yes"?>';
const ns='http://schemas.openxmlformats.org/spreadsheetml/2006/main';
const col=i=>String.fromCharCode(65+i);
function worksheet(rows,widths){
 const body=rows.map((row,i)=>'<row r="'+(i+1)+'">'+row.map((v,j)=>{
 const r=col(j)+(i+1),style=i===0?' s="1"':'';
 return typeof v==='number'&&Number.isFinite(v)?'<c r="'+r+'"'+style+'><v>'+v+'</v></c>':'<c r="'+r+'" t="inlineStr"'+style+'><is><t xml:space="preserve">'+esc(v)+'</t></is></c>';
 }).join('')+'</row>').join('');
 return XML+'<worksheet xmlns="'+ns+'"><dimension ref="A1:'+col(widths.length-1)+rows.length+'"/><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>'+widths.map((w,i)=>'<col min="'+(i+1)+'" max="'+(i+1)+'" width="'+w+'" customWidth="1"/>').join('')+'</cols><sheetData>'+body+'</sheetData><autoFilter ref="A1:'+col(widths.length-1)+rows.length+'"/></worksheet>';
}
export function vietnamDateTime(value){
 const d=new Date(value);
 if(!value||!Number.isFinite(d.getTime()))return ['',''];
 const s=new Date(d.getTime()+7*3600000).toISOString();
 return [s.slice(8,10)+'/'+s.slice(5,7)+'/'+s.slice(0,4),s.slice(11,16)];
}
export function assessmentWorkbookRows(results){
 const groups=new Map(),detail=[];
 const sorted=[...results].sort((a,b)=>String(a.className).localeCompare(String(b.className),'vi',{numeric:true})||String(a.studentName).localeCompare(String(b.studentName),'vi')||Date.parse(a.completedAt)-Date.parse(b.completedAt));
 for(const r of sorted){
  if(!Number.isFinite(r.grade10)||!r.completedAt)continue;
  const key=JSON.stringify([r.className,r.studentRef||r.studentCode||r.studentName]);
  let g=groups.get(key);
  if(!g){g={className:r.className,name:r.studentName,code:r.studentCode,count:0,total:0,topics:new Set(),last:r.completedAt};groups.set(key,g);}
  g.count++;g.total+=r.grade10;g.topics.add(r.focusArea);g.last=r.completedAt;
  const [day,time]=vietnamDateTime(r.completedAt);
  detail.push([r.className,r.studentName,g.count,day,time,r.activityTitle,r.focusArea,r.grade10,r.studentCode||'']);
 }
 const summary=[...groups.values()].map(g=>{const [day,time]=vietnamDateTime(g.last);return [g.className,g.name,g.count,Math.round(g.total/g.count*100)/100,day,[...g.topics].join(', '),time,g.code||''];});
 return {detail,summary};
}
export async function downloadAssessmentWorkbook(filename,detail,summary=[],feedbackRows=null){
 const zip=new JSZip();
 const base='http://schemas.openxmlformats.org/officeDocument/2006/relationships';
 zip.file('[Content_Types].xml',XML+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/worksheets/sheet2.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/></Types>');
 zip.file('_rels/.rels',XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+base+'/officeDocument" Target="xl/workbook.xml"/></Relationships>');
 zip.file('xl/workbook.xml',XML+'<workbook xmlns="'+ns+'" xmlns:r="'+base+'"><sheets><sheet name="Chi tiết" sheetId="1" r:id="rId1"/><sheet name="Tổng hợp" sheetId="2" r:id="rId2"/></sheets></workbook>');
 zip.file('xl/_rels/workbook.xml.rels',XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+base+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId2" Type="'+base+'/worksheet" Target="worksheets/sheet2.xml"/><Relationship Id="rId3" Type="'+base+'/styles" Target="styles.xml"/></Relationships>');
 zip.file('xl/styles.xml',XML+'<styleSheet xmlns="'+ns+'"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><color rgb="FFFFFFFF"/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF217346"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="2"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>');
 zip.file('xl/worksheets/sheet1.xml',worksheet([EXCEL_DETAIL_HEADERS,...detail],[12,30,15,16,15,58,20,13,18]));
 zip.file('xl/worksheets/sheet2.xml',worksheet([EXCEL_SUMMARY_HEADERS,...summary],[12,30,18,16,18,32,16,18]));
 if(feedbackRows!==null){
  // A separate workbook uses the feedback sheet as sheet 1, so normal Excel
  // imports read the right data without changing the existing grade format.
  zip.file('xl/workbook.xml',XML+'<workbook xmlns="'+ns+'" xmlns:r="'+base+'"><sheets><sheet name="Nhận xét" sheetId="1" r:id="rId1"/></sheets></workbook>');
  zip.file('xl/_rels/workbook.xml.rels',XML+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="'+base+'/worksheet" Target="worksheets/sheet1.xml"/><Relationship Id="rId3" Type="'+base+'/styles" Target="styles.xml"/></Relationships>');
  zip.remove('xl/worksheets/sheet2.xml');
  const types=await zip.file('[Content_Types].xml').async('string');
  zip.file('[Content_Types].xml',types.replace(/<Override PartName="\/xl\/worksheets\/sheet2\.xml"[^>]*\/>/,''));
  zip.file('xl/worksheets/sheet1.xml',worksheet([FEEDBACK_HEADERS,...feedbackRows],[15,15,12,18,29,55,48,42,55,42]));
 }
 const blob=await zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',compression:'DEFLATE'});
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=filename;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
