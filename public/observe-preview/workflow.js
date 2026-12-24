// Preview UX policy. Server-side authorization must be independently enforced before release.
export const roles={ttcm:'Tổ trưởng / quản trị',observer:'Người dự giờ',teacher:'Giáo viên được dự giờ',viewer:'Chỉ xem'};
export const permissions={
 ttcm:new Set(['plan','observe','reflect','feedback','finalize','study','growth','rubric','files','reset']),
 observer:new Set(['observe','feedback','study','files']),
 teacher:new Set(['reflect','growth','study','files']),
 viewer:new Set()
};
export const allows=(role,action)=>permissions[role]?.has(action)===true;
export function canTransition(role,from,to){
 if(['Draft','Scheduled','Preparing'].includes(from))return allows(role,'plan');
 if(from==='Observing'&&to==='Reflecting')return allows(role,'observe');
 if(from==='Reflecting'&&to==='Conference')return allows(role,'reflect')||allows(role,'feedback');
 if(from==='Conference'&&to==='Finalized'||from==='Finalized'&&to==='Follow-up')return allows(role,'finalize');
 return false;
}
const types={png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',webp:'image/webp',pdf:'application/pdf',docx:'application/vnd.openxmlformats-officedocument.wordprocessingml.document'};
export const MAX_FILE=8*1024*1024, MAX_TOTAL=40*1024*1024;
export async function checkFile(file,total=0){
 const ext=String(file?.name||'').split('.').pop().toLowerCase(),type=types[ext];
 if(!type||!file.size||file.size>MAX_FILE||total+file.size>MAX_TOTAL)throw Error('Chỉ nhận PNG, JPG, WEBP, PDF, DOCX; tối đa 8 MB/tệp và 40 MB/kho.');
 if(file.type&&file.type!==type&&file.type!=='application/octet-stream')throw Error('Loại tệp không khớp phần mở rộng.');
 const b=new Uint8Array(await file.slice(0,16).arrayBuffer());
 const ascii=(start,end)=>String.fromCharCode(...b.slice(start,end));
 const ok=ext==='png'?b[0]===137&&ascii(1,4)==='PNG':ext==='jpg'||ext==='jpeg'?b[0]===255&&b[1]===216:ext==='webp'?ascii(0,4)==='RIFF'&&ascii(8,12)==='WEBP':ext==='pdf'?ascii(0,5)==='%PDF-':b[0]===80&&b[1]===75&&b[2]===3&&b[3]===4;
 if(!ok)throw Error('Nội dung tệp không khớp định dạng đã chọn.');
 return type;
}
export const fileSize=n=>n<1024?n+' B':n<1048576?(n/1024).toFixed(1)+' KB':(n/1048576).toFixed(1)+' MB';
