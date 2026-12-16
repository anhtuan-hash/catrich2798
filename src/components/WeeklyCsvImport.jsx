import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {WEEKLY_PRACTICE_CLASSES} from '../utils/weeklyPractice.js';

const TABLE='weekly_practice_csv_imports';
const clean=v=>String(v??'').trim().normalize('NFC');
const key=(name,cls,date)=>JSON.stringify([clean(name).toLowerCase(),clean(cls),new Date(date).toISOString()]);
export function parseSubmissionCsv(source,item,existing=[]) {
  const input=String(source).replace(/^\uFEFF/,'');
  const rows=[];let row=[],cell='',quoted=false,closed=false;
  for(let i=0;i<input.length;i++){
    const ch=input[i];
    if(quoted){if(ch==='"'){if(input[i+1]==='"'){cell+='"';i++;}else{quoted=false;closed=true;}}else cell+=ch;continue;}
    if(ch===','){row.push(cell);cell='';closed=false;continue;}
    if(ch==='\r'||ch==='\n'){if(ch==='\r'&&input[i+1]==='\n')i++;row.push(cell);if(row.some(x=>x.trim()))rows.push(row);row=[];cell='';closed=false;continue;}
    if(ch==='"'&&!cell&&!closed){quoted=true;continue;}
    if(closed||ch==='"')throw Error('CSV có dấu ngoặc kép không hợp lệ.');
    cell+=ch;
  }
  if(quoted)throw Error('CSV có trường chưa đóng dấu ngoặc kép.');
  row.push(cell);if(row.some(x=>x.trim()))rows.push(row);
  const headers=rows.shift()?.map(clean)||[];
  const required=['Bài luyện tập','Họ và tên','Lớp','Thời gian nộp','Thời lượng (giây)','Điểm','Điểm tối đa'];
  if(new Set(headers).size!==headers.length||required.some(h=>!headers.includes(h)))throw Error('File không đúng mẫu CSV xuất từ hệ thống.');
  if(!rows.length||rows.length>500)throw Error('Mỗi file cần từ 1 đến 500 dòng dữ liệu.');
  const seen=new Set(existing.filter(r=>r.created_at||r.submitted_at).map(r=>key(r.student_name,r.class_code,r.created_at||r.submitted_at)));
  let duplicates=0;const valid=[];
  rows.forEach((cells,index)=>{
    if(cells.length!==headers.length)throw Error('Dòng '+(index+2)+': số cột không đúng.');
    const data=Object.fromEntries(headers.map((h,j)=>[h,clean(cells[j])]));
    const name=data['Họ và tên'],cls=data['Lớp'],date=data['Thời gian nộp'];
    const duration=Number(data['Thời lượng (giây)']);
    const sc=data['Điểm']===''?null:Number(data['Điểm']),max=data['Điểm tối đa']===''?null:Number(data['Điểm tối đa']);
    const validDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)&&Number.isFinite(Date.parse(date));
    if(data['Bài luyện tập']!==clean(item.title)||name.length<2||name.length>120||!WEEKLY_PRACTICE_CLASSES.includes(cls)||!cls.startsWith(String(item.grade)+'.')||!validDate||!/^\d+$/.test(data['Thời lượng (giây)'])||!Number.isInteger(duration)||duration<0||duration>604800||!((sc===null&&max===null)||(Number.isFinite(sc)&&Number.isFinite(max)&&sc!==null&&max!==null&&sc>=0&&max>0&&sc<=max)))throw Error('Dòng '+(index+2)+': sai bài, lớp, thời gian, họ tên hoặc điểm.');
    const stamp=new Date(date).toISOString(), k=key(name,cls,stamp);
    if(seen.has(k)){duplicates++;return;}
    seen.add(k);valid.push({practice_id:item.id,student_name:name,class_code:cls,submitted_at:stamp,duration_seconds:duration,score:sc,max_score:max,recognition:clean(data['Hình thức ghi nhận']).slice(0,120)});
  });
  return {valid,duplicates,total:rows.length};
}
export default function WeeklyCsvImport({item,existing,truncated,onClose}){
  const [stored,setStored]=useState([]),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[message,setMessage]=useState('');
  const inputRef=useRef(null),lock=useRef(false);
  async function load(){const {data,error}=await supabase.from(TABLE).select('id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition').eq('practice_id',item.id).order('submitted_at',{ascending:false}).limit(1001);if(error)throw error;setStored(data||[]);setLoaded(true);return data||[];}
  useEffect(()=>{load().catch(e=>setMessage(e.message));},[item.id]);
  async function choose(e){setPreview(null);setMessage('');const file=e.target.files?.[0];e.target.value='';if(!file)return;
    try{if(file.size>2*1024*1024)throw Error('File CSV vượt quá 2 MB.');if(truncated||stored.length>1000)throw Error('Dữ liệu quá lớn để kiểm tra trùng an toàn.');setPreview(parseSubmissionCsv(await file.text(),item,[...existing,...stored]));}catch(err){setMessage(err.message);}
  }
  async function save(){if(lock.current||!preview?.valid.length)return;lock.current=true;setBusy(true);setMessage('');
    try{const {data,error}=await supabase.from(TABLE).upsert(preview.valid,{onConflict:'practice_id,student_key,class_code,submitted_at',ignoreDuplicates:true}).select('id');if(error)throw error;setPreview(null);await load();setMessage('Đã lưu '+(data?.length||0)+' bản ghi CSV; bỏ qua '+(preview.duplicates+preview.valid.length-(data?.length||0))+' dòng trùng.');}catch(e){setMessage(e.message);}finally{lock.current=false;setBusy(false);}
  }
  const formatTime=v=>new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'});
  return <section className="wd-csv-import" aria-label="Import CSV">
    <div className="wd-csv-head"><div><h3>Import CSV</h3><p>Nhập lại dữ liệu đã xuất của đúng bài đang chọn. Bản ghi nhập không thay thế bài nộp xác thực hoặc ảnh minh chứng.</p></div><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    <p><strong>{item.title}</strong></p>
    <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={choose}/>
    <div className="wd-csv-actions"><button type="button" disabled={!loaded||busy||truncated||stored.length>1000} onClick={()=>inputRef.current?.click()}>Chọn file CSV</button>{preview&&<button type="button" disabled={busy||!preview.valid.length} onClick={save}>Xác nhận import</button>}</div>
    {message&&<p role="status">{message}</p>}
    {preview&&<div><p>{'Tổng: '+preview.total+' · Hợp lệ: '+preview.valid.length+' · Trùng: '+preview.duplicates}</p><div className="wd-csv-table"><table><thead><tr><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{preview.valid.slice(0,10).map((r,i)=><tr key={i}><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div></div>}
    <h4>Kho dữ liệu Import CSV</h4><p>{stored.length>1000?'1000+':stored.length} {'bản ghi nhập lại'}</p>
    <div className="wd-csv-table"><table><thead><tr><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{stored.slice(0,1000).map(r=><tr key={r.id}><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div>
  </section>;
}
