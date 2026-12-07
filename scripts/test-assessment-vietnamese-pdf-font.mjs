import assert from 'node:assert/strict';
import fs from 'node:fs';
import fontkit from '@pdf-lib/fontkit';
import {PDFDocument} from 'pdf-lib';
const samples=['PHIẾU ĐÁNH GIÁ KẾT QUẢ HỌC TẬP CÁ NHÂN','Hồ Anh Đức','Nguyễn Anh Tuấn','Lớp – Mã HS – Ngày lập – Điểm trung bình','ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ'];
const chars=new Set([...samples.join(''),...samples.join('').toUpperCase()]);
const pdf=await PDFDocument.create();
pdf.registerFontkit(fontkit);
const page=pdf.addPage([595.28,841.89]);
for(const [i,weight] of ['Regular','Bold'].entries()){
  const bytes=fs.readFileSync(new URL('../src/assets/assessment-fonts/NotoSans-'+weight+'.ttf',import.meta.url));
  const face=fontkit.create(bytes);
  for(const c of chars)assert(face.hasGlyphForCodePoint(c.codePointAt(0)),weight+' missing glyph '+c);
  const embedded=await pdf.embedFont(bytes,{subset:true});
  const coverage=new Set(embedded.getCharacterSet());
  for(const c of chars)assert(coverage.has(c.codePointAt(0)),weight+' missing embedded glyph '+c);
  samples.forEach((s,j)=>page.drawText(s,{x:30,y:790-i*220-j*30,size:10,font:embedded}));
}
const bytes=await pdf.save();
const loaded=await PDFDocument.load(bytes);
assert.equal(loaded.getPageCount(),1);
assert(bytes.length>1000);
const source=fs.readFileSync(new URL('../src/utils/lessonCheckStudentPdfZip.js',import.meta.url),'utf8');
assert(source.includes('NotoSans-Regular.ttf?url')&&source.includes('NotoSans-Bold.ttf?url'));
assert(!source.includes('LiberationSans-'));
console.log('PASS: Noto Sans Regular/Bold cover all '+chars.size+' Vietnamese sample characters; PDF embedding and serialization verified.');
