import assert from 'node:assert/strict';
import JSZip from 'jszip';
import {readSheet} from 'read-excel-file/node';
import {buildAssessmentWorkbook,downloadAssessmentWorkbook} from '../src/utils/lessonCheckAssessmentWorkbook.js';
import {FEEDBACK_HEADERS,planFeedbackImport} from '../src/utils/lessonCheckReportFeedback.js';
import {EXCEL_DETAIL_HEADERS,EXCEL_SUMMARY_HEADERS,decodeAssessmentXlsxRows,readAssessmentSpreadsheet} from '../src/utils/lessonCheckAssessmentImport.js';
import {mkdtemp,writeFile,rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
const directory=await mkdtemp(join(tmpdir(),'assessment-xlsx-'));
try{
 const rows=[['Lớp','2026-2027','12.6','','','Tiến bộ & tích cực <tốt> — giữ nguyên &amp;','Ngữ pháp','','Luyện tập','Tuần sau'],['Học sinh','2026-2027','12.6','CP-TEST','Học sinh A','Cố gắng','Từ vựng','','Ôn tập','Thứ sáu']];
 // Run the same download path, with only DOM download and URL operations mocked.
 let capturedBlob,clicked=false;
 const originalCreate=URL.createObjectURL,originalRevoke=URL.revokeObjectURL,originalDocument=globalThis.document;
 try{
  URL.createObjectURL=blob=>{capturedBlob=blob;return 'blob:assessment-test';};
  URL.revokeObjectURL=()=>{};
  globalThis.document={createElement:()=>({click(){clicked=true;}})};
  await downloadAssessmentWorkbook('feedback.xlsx',[],[],rows);
 }finally{
  URL.createObjectURL=originalCreate;URL.revokeObjectURL=originalRevoke;globalThis.document=originalDocument;
 }
 assert(clicked&&capturedBlob instanceof Blob);
 const file=join(directory,'feedback.xlsx');await writeFile(file,new Uint8Array(await capturedBlob.arrayBuffer()));
 const parsed=decodeAssessmentXlsxRows(await readSheet(file));
 const browserRows=await readAssessmentSpreadsheet(new File([capturedBlob],'feedback.xlsx'));
 assert.deepEqual(browserRows,parsed);
 assert.deepEqual(decodeAssessmentXlsxRows([['&#273;','&#x1ED9;','&amp;lt;']]),[['đ','ộ','&lt;']]);
 assert.deepEqual(parsed[0],FEEDBACK_HEADERS);
 assert.equal(parsed[1][5],rows[0][5]);assert.equal(parsed[2][4],rows[1][4]);
 const plan=planFeedbackImport(parsed,[{className:'12.6',students:[{ref:'test',code:'CP-TEST',fullName:'Học sinh A'}]}],[],'12.6','2026-2027');
 assert.equal(plan.payloads.length,2);assert.equal(plan.payloads[1].studentRef,'test');
 const unpacked=await JSZip.loadAsync(await capturedBlob.arrayBuffer());
 assert(!unpacked.file('xl/worksheets/sheet2.xml'));
 assert(!(await unpacked.file('[Content_Types].xml').async('string')).includes('sheet2.xml'));
 const grades=buildAssessmentWorkbook([['12.6','Học sinh A',1,'01/12/2026','08:00','Unit 1','Grammar',8.5,'CP-TEST']],[]);
 const gradeFile=join(directory,'grades.xlsx');await writeFile(gradeFile,await grades.generateAsync({type:'nodebuffer'}));
 const gradeRows=decodeAssessmentXlsxRows(await readSheet(gradeFile));
 assert.deepEqual(gradeRows[0],EXCEL_DETAIL_HEADERS);assert.equal(gradeRows[1][7],8.5);
 const gradeZip=await JSZip.loadAsync(await grades.generateAsync({type:'nodebuffer'}));
 assert((await gradeZip.file('xl/workbook.xml').async('string')).includes('Tổng hợp'));
 assert((await gradeZip.file('xl/worksheets/sheet2.xml').async('string')).includes(EXCEL_SUMMARY_HEADERS[0]));
 console.log('PASS: real feedback XLSX download and reimport; grade XLSX two-sheet structure preserved.');
}finally{await rm(directory,{recursive:true,force:true});}
