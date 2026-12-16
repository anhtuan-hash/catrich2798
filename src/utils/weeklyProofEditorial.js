// Receipt rendering only. All student fields are supplied by the existing submission flow.
const PAPER='#f8f2e6', INK='#143040', RED='#a8212c', MUTED='#59655c', RULE='#cbbda6';
const LOGO='/assets/weekly-practice/06_Mono_Black.svg';
const ART='/assets/home/hue-editorial/fine-ink/imperial-citadel.webp';
const PARTNERS=['/assets/home/cinematic-v2/logo-so-gddt-tphcm.webp','/assets/home/cinematic-v2/logo-petrus-ky.webp','/assets/home/cinematic-v2/logo-cambridge-assessment.webp'];
const FONT='system-ui, -apple-system, Segoe UI, sans-serif', SERIF='Georgia, Times New Roman, serif';
export function proofMode({early=false,partial=false,viewing=false,teacherRecord=false,dateReview=false}={}){
 if(teacherRecord)return {title:'Phiếu xác nhận',en:'PRACTICE RECORD CONFIRMATION',note:dateReview?'Dữ liệu do TTCM cung cấp · Cần đối chiếu thời điểm nộp.':'Dữ liệu do TTCM cung cấp · Xác nhận thông tin đã ghi nhận.'};
 if(viewing)return {title:'Đã theo dõi bài tập',en:'VIEWING COMPLETION CONFIRMATION',note:'Đã hiển thị đầy đủ 10 hoạt động; không ghi điểm.'};
 if(partial)return {title:'Nộp bài sớm',en:'EARLY SUBMISSION CONFIRMATION',note:'Nộp sớm theo quyền giáo viên; bài chưa hoàn thành, chưa ghi điểm.'};
 if(early)return {title:'Nộp bài sớm',en:'EARLY SUBMISSION CONFIRMATION',note:'Nộp bài theo quyền giáo viên cho phép.'};
 return {title:'Hoàn thành bài tập',en:'PRACTICE COMPLETION CONFIRMATION',note:'Ảnh xác nhận do hệ thống tạo sau khi học sinh đủ điều kiện nộp bài.'};
}
export function proofMetadata(item={}){
 const title=String(item.title||''),key=String(item.week_key||'');
 const term=key.match(/HK([12])/i)?.[1]||title.match(/Term\s*(\d+)/i)?.[1];
 const week=key.match(/W(\d+)$/i)?.[1]||title.match(/Week\s*(\d+)/i)?.[1];
 const grade=item.grade||title.match(/Grade\s*(\d+)/i)?.[1];
 const day=item.day_index??title.match(/Day\s*(\d+)/i)?.[1];
 return [term,grade,week,day].map(v=>v!=null&&String(v).trim()?String(v).padStart(2,'0'):'—');
}
function dateLabel(v){const d=new Date(v||'');if(!Number.isFinite(d.getTime()))return '—';const f=new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hourCycle:'h23',hour:'2-digit',minute:'2-digit',day:'2-digit',month:'2-digit',year:'numeric'}).formatToParts(d);const p=Object.fromEntries(f.map(x=>[x.type,x.value]));return p.hour+':'+p.minute+' · '+p.day+'/'+p.month+'/'+p.year;}
function loadImage(src){return new Promise((resolve,reject)=>{const img=new Image();const timer=setTimeout(()=>reject(Error('Không tải được tài nguyên phiếu xác nhận.')),7000);img.onload=()=>{clearTimeout(timer);resolve(img);};img.onerror=()=>{clearTimeout(timer);reject(Error('Không tải được tài nguyên phiếu xác nhận.'));};img.src=src;});}
function contain(ctx,img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!iw||!ih)return;const s=Math.min(w/iw,h/ih);ctx.drawImage(img,x+(w-iw*s)/2,y+(h-ih*s)/2,iw*s,ih*s);}
function cover(ctx,img,x,y,w,h){const iw=img.naturalWidth||img.width,ih=img.naturalHeight||img.height;if(!iw||!ih)return;const s=Math.max(w/iw,h/ih);ctx.save();ctx.beginPath();ctx.rect(x,y,w,h);ctx.clip();ctx.drawImage(img,x+(w-iw*s)/2,y+(h-ih*s)/2,iw*s,ih*s);ctx.restore();}
function line(ctx,x,y,x2,y2,color=RULE){ctx.strokeStyle=color;ctx.lineWidth=1.2;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x2,y2);ctx.stroke();}
function round(ctx,x,y,w,h,r,fill,stroke){ctx.beginPath();ctx.roundRect(x,y,w,h,r);ctx.fillStyle=fill;ctx.fill();if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=1.2;ctx.stroke();}}
function text(ctx,value,x,y,size=22,weight=600,color=INK,family=FONT){ctx.font=weight+' '+size+'px '+family;ctx.fillStyle=color;ctx.fillText(String(value??'—'),x,y);}
function fit(ctx,value,x,y,w,size=28,min=13,weight=700,color=INK,family=FONT){
 const s=String(value??'—');let n=size;for(;n>min;n--){ctx.font=weight+' '+n+'px '+family;if(ctx.measureText(s).width<=w)break;}ctx.font=weight+' '+n+'px '+family;ctx.fillStyle=color;ctx.fillText(s,x,y,w);
}
function field(ctx,label,value,x,y,w,size=28){text(ctx,label,x,y,15,650,MUTED);fit(ctx,value,x,y+33,w,size,13);}
export async function createEditorialProof(options){
 const {item={},identity={},startedAt,confirmedAt,proofCode,durationLabel,teacherRecord=false,recordedAt,scoreLabel,recordId}=options;
 const mode=proofMode(options);
 // Exact SVG is required; avoid silently substituting a different mark.
 const [logo,art,...partners]=await Promise.all([loadImage(LOGO),loadImage(ART).catch(()=>null),...PARTNERS.map(src=>loadImage(src).catch(()=>null))]);
 const canvas=document.createElement('canvas');const scale=teacherRecord?2:1;canvas.width=1536*scale;canvas.height=960*scale;
 const ctx=canvas.getContext('2d');if(!ctx)throw Error('Trình duyệt không thể tạo ảnh xác nhận.');if(scale!==1)ctx.scale(scale,scale);
 ctx.fillStyle=PAPER;ctx.fillRect(0,0,1536,960);
 if(art){
   cover(ctx,art,965,100,571,686);
   const fade=ctx.createLinearGradient(965,0,1180,0);fade.addColorStop(0,PAPER);fade.addColorStop(1,'rgba(248,242,230,0)');ctx.fillStyle=fade;ctx.fillRect(965,100,215,686);
   const top=ctx.createLinearGradient(0,100,0,170);top.addColorStop(0,PAPER);top.addColorStop(1,'rgba(248,242,230,0)');ctx.fillStyle=top;ctx.fillRect(965,100,571,70);
   const bottom=ctx.createLinearGradient(0,714,0,786);bottom.addColorStop(0,'rgba(248,242,230,0)');bottom.addColorStop(1,PAPER);ctx.fillStyle=bottom;ctx.fillRect(965,714,571,72);
 }
 contain(ctx,logo,55,22,150,110);line(ctx,230,35,230,123);
 text(ctx,'WEEKLY PRACTICE STUDIO',256,60,23,750);text(ctx,'HỆ THỐNG QUẢN LÍ DẠY HỌC SỐ',256,96,15,450,MUTED);
 text(ctx,'ENGLISH PRACTICE',1238,58,16,750);text(ctx,'SERIES / '+(item.school_year||'2026–2027'),1238,81,14,450,MUTED);line(ctx,55,151,1481,151);
 ctx.fillStyle=RED;ctx.fillRect(55,188,6,110);text(ctx,teacherRecord?'KẾT QUẢ LUYỆN TẬP':'PHIẾU XÁC NHẬN',79,206,20,750,RED);
 fit(ctx,mode.title,77,269,865,68,42,700,INK,SERIF);text(ctx,mode.en,80,315,16,700,MUTED);
 const vals=proofMetadata(item);['HỌC KỲ','KHỐI','TUẦN','NGÀY'].forEach((label,n)=>{const x=80+n*162;text(ctx,label,x,363,14,650,MUTED);text(ctx,vals[n],x,397,35,700,RED,SERIF);if(n<3)line(ctx,x+151,350,x+151,406);});
 line(ctx,80,425,926,425);
 field(ctx,'HỌ VÀ TÊN HỌC SINH',identity.student_name,80,460,455);field(ctx,'LỚP',identity.class_code,563,460,363);
 line(ctx,80,514,926,514);
 if(teacherRecord){field(ctx,'THỜI ĐIỂM NỘP GHI TRONG HỒ SƠ',dateLabel(confirmedAt),80,543,455);field(ctx,'THỜI ĐIỂM GHI NHẬN',dateLabel(recordedAt),563,543,363);}
 else {field(ctx,'BẮT ĐẦU',dateLabel(startedAt),80,543,455);field(ctx,'XÁC NHẬN',dateLabel(confirmedAt),563,543,363);}
 line(ctx,80,595,926,595);
 if(teacherRecord){field(ctx,'THỜI LƯỢNG HOẠT ĐỘNG',durationLabel,80,628,260,34);field(ctx,'ĐIỂM /10',scoreLabel,360,628,185,34);field(ctx,'MÃ HỒ SƠ',recordId,570,628,356,25);}
 else {field(ctx,'THỜI LƯỢNG HOẠT ĐỘNG',durationLabel,80,628,255,38);field(ctx,'MÃ MINH CHỨNG',proofCode,358,628,568,24);}
 round(ctx,80,702,846,54,11,'#e9e9dd','#d7dccc');ctx.fillStyle='#325c43';ctx.beginPath();ctx.arc(107,729,11,0,Math.PI*2);ctx.fill();ctx.strokeStyle='#fff';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(102,729);ctx.lineTo(106,733);ctx.lineTo(113,725);ctx.stroke();
 fit(ctx,mode.note,129,735,778,19,14,500,'#325c43');
 line(ctx,55,789,1481,789);
 round(ctx,55,806,1426,128,17,'#f8eedc','#bfa170');
 [342,726,1208].forEach(x=>line(ctx,x,819,x,921));
 partners.forEach((img,n)=>{if(img)contain(ctx,img,78+n*86,821,76,92);});
 text(ctx,'Mr Nguyễn Anh Tuấn',363,843,23,750);
 fit(ctx,'Pétrus Ký Primary and Secondary School',363,868,350,15,12,450);text(ctx,'0339 270798',363,889,15,450);text(ctx,'Head of the English Department',363,910,15,450);
 text(ctx,'Academic Qualifications',747,834,21,750);
 const quals=['BA in English Language','Postgraduate Diploma in Educational Management and Leadership (UK)','Master’s in TESOL','Master’s in Educational Management','Master’s in English Language Studies (in progress)'];
 quals.forEach((q,n)=>{ctx.fillStyle=RED;ctx.fillRect(747,847+n*16,6,6);fit(ctx,q,759,855+n*16,435,13,10,450);});
 text(ctx,'Designed & developed by',1229,849,15,450,MUTED);fit(ctx,'Nguyễn Anh Tuấn',1229,886,231,24,17,750);
 return new Promise((resolve,reject)=>canvas.toBlob(blob=>blob?resolve(blob):reject(Error('Không thể xuất ảnh xác nhận.')),'image/png'));
}
