import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
import {registerHooks} from 'node:module';
import {PDFDocument} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import {assessmentPdfText} from '../src/utils/lessonCheckPdfText.js';
// Resolve Vite's URL-only imports in Node; the actual PDF generator receives
// the same binary fonts directly, just as the browser would after fetching.
const hook=registerHooks({resolve(specifier,context,next){
 if(specifier.endsWith('.ttf?url'))return {url:'data:text/javascript,export default ""',shortCircuit:true};
 return next(specifier,context);
}});
let buildStudentAssessmentPdf;
try{({buildStudentAssessmentPdf}=await import('../src/utils/lessonCheckStudentPdfZip.js'));}finally{hook.deregister();}
const [regular,bold]=await Promise.all(['Regular','Bold'].map(w=>readFile(new URL('../src/assets/assessment-fonts/NotoSans-'+w+'.ttf',import.meta.url))));
const png=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+/l1sAAAAASUVORK5CYII=','base64');
const footer=Buffer.from('iVBORw0KGgoAAAANSUhEUgAAACgAAAAICAIAAAAEMCoMAAAAHUlEQVR4nGNgGCDA+P///wGxmGlAbB21eNRiWgIA+JEDC/dzi+QAAAAASUVORK5CYII=','base64');
const assets={regular,bold,mark:png,footer};
const ascii=new Set(Array.from({length:95},(_,i)=>32+i));
assert.equal(assessmentPdfText('4,81 → 5,59',ascii).replace(/\s+/g,' '),'4,81 -> 5,59');
assert.equal(assessmentPdfText('🧪',ascii),'[U+1F9EA]');
const note='[Mô phỏng] Điểm trung bình tăng (4,81 → 5,59); ≥ 7,0; ≤ 5,0; ✓; ↗; ≠; 🧪. Nhận xét tiếng Việt đầy đủ.';
for(const bytes of [regular,bold]){
 const f=fontkit.create(bytes),supported=new Set(f.characterSet);
 const output=assessmentPdfText(note,supported);
 assert(output.includes('Nhận xét tiếng Việt đầy đủ.'));
 assert(output.startsWith('[Mô phỏng]'));
 for(const c of output)assert(supported.has(c.codePointAt(0)),'Unsupported fallback: '+c);
}
const group={key:'synthetic',ref:'synthetic',className:'12.6',name:'Học sinh thử nghiệm',code:'TEST',results:Array.from({length:21},(_,i)=>({sessionId:'s'+i,grade10:7+i/20,activityTitle:'Grammar → Vocabulary',focusArea:'grammar',completedAt:'2026-12-01T01:00:00Z'})),reportFeedback:{feedback:note,reinforcement:note,actions:note.repeat(5),reassessment:note}};
const bytes=await buildStudentAssessmentPdf(group,assets,{teacherName:'Giáo viên thử nghiệm',language:'vi',now:new Date('2026-12-07T00:00:00Z')});
const doc=await PDFDocument.load(bytes);
assert(doc.getPageCount()>=2);assert(bytes.length>1000);
for(const page of doc.getPages())assert(page.getWidth()>590&&page.getHeight()>840);
console.log('PASS: actual individual PDF generation with Vietnamese, arrows, unsupported symbols, simulation label and multi-page feedback.');
