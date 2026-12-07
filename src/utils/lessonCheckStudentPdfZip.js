import {PDFDocument,rgb} from 'pdf-lib';
import fontkit from '@pdf-lib/fontkit';
import JSZip from 'jszip';
import regularUrl from '../assets/assessment-fonts/NotoSans-Regular.ttf?url';
import boldUrl from '../assets/assessment-fonts/NotoSans-Bold.ttf?url';
import {studentExportStats,studentPdfFilename} from './lessonCheckStudentExport.js';
import {assessmentPdfText} from './lessonCheckPdfText.js';

const RED=rgb(.75,.06,.09),BLACK=rgb(.06,.06,.06),GRAY=rgb(.34,.34,.34),LINE=rgb(.77,.77,.77),SOFT=rgb(.93,.93,.93),GREEN=rgb(.07,.42,.21);
const W=595.28,H=841.89,M=34,R=W-M,BODY=W-2*M,FOOT=153;
const logoFiles=['so-gddt-tphcm.jpg','petrus-ky.webp','cambridge-crest.png'];
const profile=['Pétrus Ký Primary and Secondary School','Head of the English Department','0339 270798','Cambridge English Exam Centre VN070','Speaking Examiner for Cambridge English Qualifications'];
const qualifications=['BA in English Language','Postgraduate Diploma in Educational Management and Leadership (UK)','Master’s in TESOL','Master’s in Educational Management','Master’s in English Language Studies (in progress)'];
// Fail closed instead of exporting a PDF with missing Vietnamese glyphs.
const vietnameseSample = 'ăâđêôơưĂÂĐÊÔƠƯàáảãạằắẳẵặầấẩẫậèéẻẽẹềếểễệìíỉĩịòóỏõọồốổỗộờớởỡợùúủũụừứửữựỳýỷỹỵ';
function assertVietnameseFont(data,weight){
  const f=fontkit.create(data);
  const required=[...new Set([...vietnameseSample,...vietnameseSample.toUpperCase()])];
  const missing=required.filter(c=>!f.hasGlyphForCodePoint(c.codePointAt(0)));
  if(missing.length)throw Error('Font PDF '+weight+' thiếu ký tự tiếng Việt: '+missing.join(''));
}
const clean=v=>String(v??'').normalize('NFC').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g,'');
const dateTime=(v,lang)=>{
  const d=new Date(v);
  return v&&Number.isFinite(d.getTime())?new Intl.DateTimeFormat(lang==='en'?'en-GB':'vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(d):'—';
};
const focusLabel=v=>({vocabulary:'Vocabulary',grammar:'Grammar',reading:'Reading',listening:'Listening',speaking:'Speaking',mixed:'Mixed',unclassified:'—'}[v]||v||'—');
async function bytes(url){
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error('Không tải được tài nguyên PDF: '+url);
  return new Uint8Array(await response.arrayBuffer());
}
async function pngBytes(url){
  const response=await fetch(url,{cache:'force-cache'});
  if(!response.ok)throw Error('Không tải được logo gốc.');
  const blob=await response.blob();
  const objectUrl=URL.createObjectURL(blob);
  try{
    const image=new Image();
    image.src=objectUrl;
    await image.decode();
    const canvas=document.createElement('canvas');
    canvas.width=image.naturalWidth;canvas.height=image.naturalHeight;
    const ctx=canvas.getContext('2d');
    if(!ctx||!canvas.width||!canvas.height)throw Error('Logo không hợp lệ.');
    ctx.drawImage(image,0,0);
    const png=await new Promise(resolve=>canvas.toBlob(resolve,'image/png'));
    if(!png)throw Error('Không chuyển được logo sang PDF.');
    return new Uint8Array(await png.arrayBuffer());
  }finally{URL.revokeObjectURL(objectUrl);}
}
async function loadAssets(){
  const [regular,bold,...logos]=await Promise.all([bytes(regularUrl),bytes(boldUrl),...logoFiles.map(f=>pngBytes('/assets/login-editorial/partners/'+f))]);
  assertVietnameseFont(regular,'Regular');assertVietnameseFont(bold,'Bold');
  return {regular,bold,logos};
}
export async function buildStudentAssessmentPdf(group,assets,{teacherName='',language='vi',now=new Date()}={}){
  const en=language==='en',L=(vi,enText)=>en?enText:vi;
  const pdf=await PDFDocument.create();pdf.registerFontkit(fontkit);
  const [font,bold,...logos]=await Promise.all([pdf.embedFont(assets.regular,{subset:true}),pdf.embedFont(assets.bold,{subset:true}),...assets.logos.map(b=>pdf.embedPng(b))]);
  const regularCharacters=new Set(font.getCharacterSet()),boldCharacters=new Set(bold.getCharacterSet());
  pdf.setTitle(L('Phiếu đánh giá học sinh','Student assessment report')+' – '+group.name);
  pdf.setAuthor('Fun for Assessment');
  const stats=studentExportStats(group);
  const score=v=>Number.isFinite(v)?v.toFixed(2).replace('.',en?'.':','):'—';
  let page,y;
  function write(value,x,top,size=9,f=font,color=BLACK){
    const str=assessmentPdfText(clean(value),f===bold?boldCharacters:regularCharacters).replace(/[\r\n\t]+/g,' ');
    page.drawText(str,{x,y:top-size,size,font:f,color});
  }
  function rule(x1,x2,top,color=LINE,thickness=.55){page.drawLine({start:{x:x1,y:top},end:{x:x2,y:top},color,thickness});}
  function wrap(value,width,size=9,f=font){
    const out=[];
    for(const paragraph of assessmentPdfText(clean(value),f===bold?boldCharacters:regularCharacters).split(/\r?\n/)){
      let current='';
      for(const word of paragraph.split(/\s+/).filter(Boolean)){
        if(f.widthOfTextAtSize(word,size)>width){
          if(current){out.push(current);current='';}
          for(const letter of word){if(current&&f.widthOfTextAtSize(current+letter,size)>width){out.push(current);current='';}current+=letter;}
        }else if(current&&f.widthOfTextAtSize(current+' '+word,size)>width){out.push(current);current=word;}
        else current+=(current?' ':'')+word;
      }
      out.push(current);
    }
    return out.length?out:[''];
  }
  function multiline(value,x,top,width,size=9,f=font,color=BLACK){
    const lines=wrap(value,width,size,f);lines.forEach((s,i)=>write(s,x,top-i*size*1.3,size,f,color));return lines.length*size*1.3;
  }
  function footer(p,num,total){
    const old=page;page=p;
    const t=FOOT-10, a=M+BODY*.298,b=M+BODY*.656;
    rule(M,R,t,BLACK,1.1);rule(M,M+BODY*.146,t,RED,2.3);
    const logoW=(a-M-12)/3;
    logos.forEach((logo,i)=>{
      const scale=Math.min((logoW-5)/logo.width,49/logo.height);
      const w=logo.width*scale,h=logo.height*scale;
      p.drawImage(logo,{x:M+6+i*logoW+(logoW-w)/2,y:83-h/2,width:w,height:h});
    });
    p.drawLine({start:{x:a,y:t-6},end:{x:a,y:34},color:BLACK,thickness:.5});
    p.drawLine({start:{x:b,y:t-6},end:{x:b,y:34},color:BLACK,thickness:.5});
    write('Mr Nguyễn Anh Tuấn',a+6,t-7,8,bold);
    write('Academic Qualifications',b+6,t-7,8,bold);
    function footerList(items,x,right,red){
      let top=t-19;
      for(const item of items){
        rule(x,right,top,LINE,.35);
        if(red)p.drawRectangle({x,y:top-7,width:3,height:3,color:RED});
        const h=multiline(item,x+(red?7:0),top-3,right-x-(red?7:0),6.2,font);
        top-=h+5;
      }
    }
    footerList(profile,a+6,b-6,false);footerList(qualifications,b+6,R,true);
    rule(M,R,29,BLACK,.6);
    const credit='Designed & developed by Nguyễn Anh Tuấn';
    write(credit,(W-font.widthOfTextAtSize(credit,7))/2,25,7);
    write(String(num).padStart(2,'0')+' / '+String(total).padStart(2,'0'),R-32,25,6.5,bold,GRAY);
    page=old;
  }
  function newPage(){
    page=pdf.addPage([W,H]);y=H-34;
    page.drawRectangle({x:M,y:y-26,width:5,height:26,color:RED});
    write('PETRUS KY SCHOOL SYSTEM',M+12,y,12,bold);
    write('ENGLISH DEPARTMENT',M+12,y-14,8);
    write('FUN FOR ASSESSMENT',R-122,y,10,bold,RED);
    y-=35;rule(M,R,y,BLACK,1.1);y-=12;
  }
  function need(h){if(y-h<FOOT+8)newPage();}
  function section(num,title){
    need(28);page.drawRectangle({x:M,y:y-20,width:28,height:20,color:RED});
    write(num,M+6,y-2,13,bold,rgb(1,1,1));write(title,M+37,y-3,11,bold);y-=23;rule(M,R,y,BLACK,.7);y-=10;
  }
  function field(label,value){
    const lines=wrap(value,BODY-12,9);
    need(25);write(label,M,y,9,bold);y-=15;
    for(const line of lines){need(14);write(line,M+6,y,9);y-=12;}
    rule(M,R,y);y-=8;
  }
  newPage();
  y-=multiline(L('PHIẾU ĐÁNH GIÁ KẾT QUẢ HỌC TẬP CÁ NHÂN','INDIVIDUAL STUDENT ASSESSMENT REPORT'),M,y,BODY,21,bold)+8;
  y-=multiline(group.name,M,y,BODY,17,bold,RED)+5;
  y-=multiline(L('Lớp: ','Class: ')+group.className+(group.code?'  ·  '+L('Mã HS: ','Student ID: ')+group.code:''),M,y,BODY,10,bold)+4;
  y-=multiline(L('Giáo viên: ','Teacher: ')+teacherName+'  ·  '+L('Ngày lập: ','Prepared: ')+dateTime(now,language),M,y,BODY,9)+8;
  section('01',L('KẾT QUẢ TỔNG QUAN','ASSESSMENT OVERVIEW'));
  const metrics=[[stats.attempts,L('Lượt đánh giá','Attempts')],[stats.graded,L('Kết quả có điểm','Graded results')],[score(stats.average),L('Điểm TB /10','Average /10')]];
  metrics.forEach(([value,label],i)=>{const x=M+i*BODY/3;write(String(value),x+5,y,28,bold,RED);write(label,x+5,y-33,8);if(i)page.drawLine({start:{x,y},end:{x,y:y-43},color:BLACK,thickness:.6});});y-=52;
  section('02',L('LỊCH SỬ KIỂM TRA ĐÁNH GIÁ','ASSESSMENT HISTORY'));
  const cols=[25,95,245,110,50],lefts=cols.map((_,i)=>M+cols.slice(0,i).reduce((a,b)=>a+b,0));
  const labels=en?['No.','Date / time','Activity','Focus','/10']:['STT','Ngày / giờ','Hoạt động','Chuyên đề','/10'];
  function tableHead(){page.drawRectangle({x:M,y:y-19,width:BODY,height:19,color:SOFT});labels.forEach((v,i)=>write(v,lefts[i]+3,y-5,8,bold));y-=20;}
  tableHead();
  const rows=[...group.results].sort((a,b)=>Date.parse(a.completedAt||0)-Date.parse(b.completedAt||0));
  rows.forEach((r,i)=>{
    const values=[String(i+1),dateTime(r.completedAt,language),r.activityTitle||'—',focusLabel(r.focusArea),score(r.grade10)];
    const lists=values.map((v,j)=>wrap(v,cols[j]-6,8,j===4?bold:font));
    const total=Math.max(...lists.map(v=>v.length));
    let offset=0;
    while(offset<total){
      if(y-19<FOOT+8){newPage();section('02',L('LỊCH SỬ KIỂM TRA (TIẾP THEO)','ASSESSMENT HISTORY (CONTINUED)'));tableHead();}
      const take=Math.min(total-offset,Math.max(1,Math.floor((y-FOOT-14)/10.4)));
      lists.forEach((v,j)=>v.slice(offset,offset+take).forEach((line,k)=>write(line,lefts[j]+3,y-3-k*10.4,8,j===4?bold:font,j===4?GREEN:BLACK)));
      y-=Math.max(17,take*10.4+6);rule(M,R,y);offset+=take;
    }
  });
  y-=12;section('03',L('NHẬN XÉT VÀ THEO DÕI','FEEDBACK AND FOLLOW-UP'));
  const notes=rows.filter(r=>r.note||r.achievement).map(r=>[dateTime(r.completedAt,language),r.achievement,r.note].filter(Boolean).join(' · '));
  const feedback=group.reportFeedback||{};
  field(L('Nhận xét của giáo viên','Teacher feedback'),[feedback.feedback,...notes].filter(Boolean).join('\n')||L('Chưa có nhận xét cá nhân được ghi nhận.','No individual feedback recorded.'));
  field(L('Nội dung / kỹ năng cần củng cố','Content / skills to reinforce'),feedback.reinforcement||'____________________________________________');
  field(L('Biện pháp và thời điểm thực hiện','Actions and implementation dates'),feedback.actions||'____________________________________________');
  field(L('Cách / thời điểm đánh giá lại','Reassessment method / date'),feedback.reassessment||'____________________________________________');
  need(38);write(L('GIÁO VIÊN THỰC HIỆN','TEACHER'),M,y,9,bold);
  write(L('Ký và ghi rõ họ tên','Signature and full name'),M,y-14,8,font,GRAY);
  const pages=pdf.getPages();pages.forEach((p,i)=>footer(p,i+1,pages.length));
  return pdf.save();
}
export async function downloadStudentAssessmentZip(groups,options={},onProgress=()=>{}){
  if(!groups.length)throw Error('Chưa chọn học sinh.');
  const assets=await loadAssets(),zip=new JSZip();
  for(let i=0;i<groups.length;i++){
    const group=groups[i];
    let pdf;
    try{pdf=await buildStudentAssessmentPdf(group,assets,options);}
    catch(error){throw Error('Không tạo được PDF '+(i+1)+'/'+groups.length+' ('+group.className+' – '+group.name+'): '+error.message);}
    zip.file(studentPdfFilename(group,i),pdf);
    onProgress(i+1,groups.length);
    await new Promise(resolve=>setTimeout(resolve,0));
  }
  const blob=await zip.generateAsync({type:'blob',compression:'DEFLATE'});
  const url=URL.createObjectURL(blob),a=document.createElement('a');
  a.href=url;a.download='Fun-for-Assessment-Phieu-hoc-sinh-'+new Date().toISOString().slice(0,10)+'.zip';a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);
}
