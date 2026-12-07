export const FEEDBACK_HEADERS=['Phạm vi','Năm học','Lớp','Mã HS','Họ và tên học sinh','Nhận xét của giáo viên','Nội dung / kỹ năng cần củng cố','Học sinh / nhóm cần hỗ trợ','Biện pháp và thời điểm thực hiện','Cách / thời điểm đánh giá lại'];
export const FEEDBACK_FIELDS=['feedback','reinforcement','support','actions','reassessment'];
const clean=v=>String(v??'').trim().normalize('NFC');
const norm=v=>clean(v).toLocaleLowerCase('vi');
const key=(className,studentRef)=>JSON.stringify([className,studentRef]);
const SIMULATION_PREFIX='[Mô phỏng] ';
const marked=v=>clean(v).startsWith(SIMULATION_PREFIX);
export function feedbackKey(className,studentRef=''){return key(className,studentRef);}
export function academicYear(now=new Date()){
 const local=new Date(now.getTime()+7*3600000),y=local.getUTCFullYear()-(local.getUTCMonth()<7?1:0);
 return y+'-'+(y+1);
}
export function feedbackWorkbookRows(classes,feedback=[],reportClass='',year=academicYear()){
 const index=new Map(feedback.map(r=>[key(r.className,r.studentRef),r]));
 const values=(c,ref)=>FEEDBACK_FIELDS.map(field=>index.get(key(c.className,ref))?.[field]||'');
 const rows=[];
 for(const c of classes.filter(c=>!reportClass||c.className===reportClass)){
  rows.push(['Lớp',year,c.className,'','',...values(c,'')]);
  for(const s of c.students||[]){
   if(!s.ref)continue;
   rows.push(['Học sinh',year,c.className,s.code||'',s.fullName,...values(c,s.ref)]);
  }
 }
 return rows;
}
export function isFeedbackWorkbook(rows){
 const h=(rows[0]||[]).map(norm);
 return FEEDBACK_HEADERS.every(v=>h.includes(norm(v)));
}
export function planFeedbackImport(rows,classes,existing=[],reportClass='',year=academicYear()){
 if(!isFeedbackWorkbook(rows))throw Error('Sai cấu trúc mẫu nhận xét. Hãy tải mẫu nhận xét Excel mới nhất.');
 if(rows.length>2001)throw Error('Mẫu nhận xét tối đa 2.000 dòng.');
 const headers=rows[0].map(norm),entries=[],payloads=[],seen=new Set();
 if(new Set(headers.filter(Boolean)).size!==headers.filter(Boolean).length)throw Error('Tiêu đề cột bị trùng.');
 const byClass=new Map(classes.filter(c=>!reportClass||c.className===reportClass).map(c=>[c.className,c]));
 const current=new Map(existing.map(r=>[key(r.className,r.studentRef),r]));
 for(let i=1;i<rows.length;i++){
  const row=rows[i];if(!row.some(clean))continue;
  const get=h=>clean(row[headers.indexOf(norm(h))]);
  const scope=norm(get('Phạm vi')),className=get('Lớp'),name=get('Họ và tên học sinh'),code=get('Mã HS');
  const values=Object.fromEntries(FEEDBACK_FIELDS.map((f,j)=>[f,get(FEEDBACK_HEADERS[5+j])]));
  const entry={line:i+1,className,name:name||('Lớp '+className),code,status:'error',message:'',preview:Object.entries(values).filter(([,v])=>v).map(([f,v])=>FEEDBACK_HEADERS[5+FEEDBACK_FIELDS.indexOf(f)]+': '+v).join('\n')};entries.push(entry);
  const fail=m=>{entry.message=m;};
  const label=norm(get('Nhãn'));
  const simulation=label==='mô phỏng'||Object.values(values).some(marked);
  entry.simulation=simulation;
  if(!Object.values(values).some(Boolean)){entry.status='skip';entry.message='Không có nhận xét mới.';continue;}
  if(get('Năm học')!==year){fail('Năm học không trùng năm học hiện tại.');continue;}
  const c=byClass.get(className);if(!c){fail('Lớp ngoài phạm vi được phân công/chọn.');continue;}
  if(Object.values(values).some(v=>v.length>1500)){fail('Mỗi ô nhận xét tối đa 1.500 ký tự.');continue;}
  let studentRef='';
  if(scope==='học sinh'){
   const matches=(c.students||[]).filter(s=>s.ref&&(code?norm(s.code)===norm(code):name&&norm(s.fullName)===norm(name)));
   if(matches.length!==1||name&&norm(matches[0].fullName)!==norm(name)){fail('Mã hoặc tên học sinh không khớp duy nhất trong lớp.');continue;}
   studentRef=matches[0].ref;entry.name=matches[0].fullName;entry.code=matches[0].code;
   if(values.support){
    const previous=current.get(key(className,studentRef));
    const individual='Hỗ trợ cá nhân: '+values.support;
    const action=values.actions||clean(previous?.actions);
    values.actions=[action,action.includes(individual)?'':individual].filter(Boolean).join('\n');
    values.support='';
   }
  }else if(scope==='lớp'){
   if(code||name){fail('Dòng nhận xét lớp không điền mã hoặc tên học sinh.');continue;}
  }else{fail('Phạm vi phải là Lớp hoặc Học sinh.');continue;}
  const id=key(className,studentRef);
  if(seen.has(id)){fail('Trùng dòng nhận xét của cùng một đối tượng.');continue;}seen.add(id);
  const old=current.get(id);
  if(simulation&&old&&FEEDBACK_FIELDS.some(f=>clean(old[f])&&!marked(old[f]))){fail('Không ghi đè nhận xét thật bằng dữ liệu mô phỏng.');continue;}
  if(simulation)for(const f of FEEDBACK_FIELDS)if(values[f]&&!marked(values[f]))values[f]=SIMULATION_PREFIX+values[f];
  if(Object.values(values).some(v=>v.length>1500)){fail('Nội dung sau khi gộp hỗ trợ và biện pháp vượt quá 1.500 ký tự.');continue;}
  const patch=Object.fromEntries(Object.entries(values).filter(([f,v])=>v&&v!==clean(old?.[f])));
  if(!Object.keys(patch).length){entry.status='skip';entry.message='Nhận xét đã lưu, không thay đổi.';continue;}
  payloads.push({className,studentRef,schoolYear:year,...patch});
  entry.status='ready';entry.message=old?'Cập nhật nhận xét (giữ các ô trống).':'Thêm nhận xét.';
 }
 return {feedback:true,entries,payloads,year,simulationCount:entries.filter(e=>e.status==='ready'&&e.simulation).length};
}
