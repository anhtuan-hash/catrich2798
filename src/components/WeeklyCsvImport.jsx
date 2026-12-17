import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {WEEKLY_PRACTICE_CLASSES} from '../utils/weeklyPractice.js';
const TABLE='weekly_practice_csv_imports', BATCH=500, MAX_ROWS=200000;
const clean=v=>String(v??'').trim().normalize('NFC');
const MASTER_HEADERS=['Bài luyện tập','Họ và tên','Lớp','Thời điểm mở bài đầu tiên','Thời điểm mở bài gần nhất','Số lượt mở bài','Thời gian nộp','Thời lượng (giây)','Hình thức ghi nhận','Số hoạt động đã theo dõi','Điểm','Điểm tối đa','Số câu đúng','Tổng số câu','Số lần nộp bài','Mã minh chứng','Đường dẫn ảnh xác nhận','Mã bài tập','Năm học'];
const EXTRA_FIELDS={'Thời điểm mở bài đầu tiên':'first_open_at','Thời điểm mở bài gần nhất':'last_open_at','Số lượt mở bài':'open_count','Số hoạt động đã theo dõi':'viewed_count','Số câu đúng':'correct_count','Tổng số câu':'question_count','Số lần nộp bài':'submission_count','Mã minh chứng':'evidence_code','Đường dẫn ảnh xác nhận':'evidence_reference'};
const ISO_DATE=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/;
function readExtras(data,stamp,line){
  const meta={};
  for(const [label,field] of Object.entries(EXTRA_FIELDS)){
    const value=data[label];if(!value)continue;
    if(field.endsWith('_at')){if(!ISO_DATE.test(value)||!Number.isFinite(Date.parse(value))||Date.parse(value)>Date.parse(stamp))throw Error('Dòng '+line+': sai thời điểm mở bài.');meta[field]=new Date(value).toISOString();}
    else if(field.endsWith('_count')){if(!/^\d+$/.test(value)||!Number.isSafeInteger(Number(value))||Number(value)>1000000)throw Error('Dòng '+line+': sai số đếm '+label);meta[field]=Number(value);}
    else {if(value.length>2048||/[\u0000-\u001f]/.test(value))throw Error('Dòng '+line+': sai mã hoặc đường dẫn minh chứng.');meta[field]=value;}
  }
  if(meta.first_open_at&&meta.last_open_at&&Date.parse(meta.first_open_at)>Date.parse(meta.last_open_at))throw Error('Dòng '+line+': thứ tự thời điểm mở bài không hợp lệ.');
  if(meta.correct_count!=null&&meta.question_count!=null&&meta.correct_count>meta.question_count)throw Error('Dòng '+line+': số câu đúng vượt tổng số câu.');
  return meta;
}
const identityKey=(year,cls,name)=>JSON.stringify([clean(year),clean(cls),clean(name).toLowerCase()]);
function csvCell(value){return '"'+String(value??'').replaceAll('"','""')+'"';}
export function buildMasterTemplate(catalog,rosters=[]){
  const byGrade=new Map(),seen=new Set();
  for(const roster of rosters){
    if(!WEEKLY_PRACTICE_CLASSES.includes(roster.class_name))continue;
    const k=JSON.stringify([roster.school_year,String(roster.grade)]);
    for(const student of Array.isArray(roster.students)?roster.students:[]){
      if(student.active===false||student.active==='false'||student.archivedAt||!clean(student.fullName)||!clean(student.code))continue;
      const id=identityKey(roster.school_year,roster.class_name,student.fullName);
      if(seen.has(id))continue;seen.add(id);
      if(!byGrade.has(k))byGrade.set(k,[]);
      byGrade.get(k).push({name:clean(student.fullName),cls:roster.class_name});
    }
  }
  const lines=[MASTER_HEADERS.map(csvCell).join(',')];
  for(const item of catalog){
    if(item.status!=='published'||!item.collect_results)continue;
    for(const student of byGrade.get(JSON.stringify([item.school_year,String(item.grade)]))||[]){
      const row=MASTER_HEADERS.map(h=>({'Bài luyện tập':item.title,'Họ và tên':student.name,'Lớp':student.cls,'Mã bài tập':item.id,'Năm học':item.school_year})[h]??'');
      lines.push(row.map(csvCell).join(','));
      if(lines.length>MAX_ROWS+1)throw Error('Mẫu vượt quá 200.000 dòng.');
    }
  }
  return '\uFEFF'+lines.join('\r\n');
}
function downloadMaster(csv,name){
  const url=URL.createObjectURL(new Blob([csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function loadRosters(){
  const all=[];
  for(let from=0;;from+=1000){
    const {data,error}=await supabase.from('bes_class_rosters').select('roster_key,class_name,school_year,grade,students').order('roster_key').range(from,from+999);
    if(error)throw error;all.push(...(data||[]));if(!data||data.length<1000)return all;
  }
}
const key=(name,cls,date)=>JSON.stringify([clean(name).toLowerCase(),clean(cls),new Date(date).toISOString()]);
export function parseSubmissionCsv(source,catalog,seen=new Set(),rosters=null,diagnostic=false) {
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
  const missing=required.filter(h=>!headers.includes(h)), repeated=[...new Set(headers.filter((h,j)=>headers.indexOf(h)!==j))];
  if(missing.length||repeated.length)throw Error('Dòng 1: '+(headers.length===1?'CSV chỉ đọc được 1 cột. Kiểm tra dấu phân cách hoặc CSV lồng trong một ô. ':'')+(missing.length?'Thiếu cột: '+missing.join(' | ')+'. ':'')+(repeated.length?'Cột trùng: '+repeated.join(' | '):''));
  if(!rows.length||rows.length>MAX_ROWS)throw Error('Mỗi file cần từ 1 đến 200.000 dòng dữ liệu.');
  const byTitle=new Map(), byId=new Map();
  for(const item of catalog){const title=clean(item.title);byTitle.set(title,[...(byTitle.get(title)||[]),item]);byId.set(String(item.id),item);}
  let duplicates=0,blank=0;const valid=[],issues=[]; const warnings=[];
  const extraHeaders=headers.filter(h=>!MASTER_HEADERS.includes(h)); if(extraHeaders.length)warnings.push('Cột ngoài mẫu: '+extraHeaders.join(' | '));
  const rosterNames=rosters===null?null:new Set(rosters.flatMap(r=>(Array.isArray(r.students)?r.students:[]).filter(s=>s.active!==false&&s.active!=='false'&&!s.archivedAt&&clean(s.code)&&clean(s.fullName)).map(s=>identityKey(r.school_year,r.class_name,s.fullName))));
  const resultFields=MASTER_HEADERS.filter(h=>!['Bài luyện tập','Họ và tên','Lớp','Mã bài tập','Năm học'].includes(h));
  const foldName=v=>clean(v).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/\s+/g,' ');
  const suggestions=new Map();
  for(const r of rosters||[])for(const st of Array.isArray(r.students)?r.students:[]){if(st.active===false||st.active==='false'||st.archivedAt||!clean(st.code)||!clean(st.fullName))continue;const k=JSON.stringify([clean(r.school_year),clean(r.class_name),foldName(st.fullName)]);if(!suggestions.has(k))suggestions.set(k,new Set());suggestions.get(k).add(clean(st.fullName));}
  rows.forEach((cells,index)=>{try{
    if(cells.length!==headers.length)throw Error('Dòng '+(index+2)+': số cột không đúng.');
    const data=Object.fromEntries(headers.map((h,j)=>[h,clean(cells[j])]));
    const name=data['Họ và tên'],cls=data['Lớp'],date=data['Thời gian nộp'];
    if(resultFields.every(h=>!data[h])){blank++;return;}
    const title=data['Bài luyện tập'], id=data['Mã bài tập'], year=data['Năm học'];
    const matches=(byTitle.get(title)||[]).filter(x=>(!year||clean(x.school_year)===year)&&(!id||String(x.id)===id)&&(!x.status||x.status==='published')&&x.collect_results!==false);
    const item=matches.length===1?matches[0]:null;
    if(!item)throw Error('Dòng '+(index+2)+': không tìm được một bài duy nhất trong lịch: '+title);
    if(rosterNames&&!rosterNames.has(identityKey(item.school_year,cls,name))){const options=suggestions.get(JSON.stringify([clean(item.school_year),cls,foldName(name)]));throw Error('Dòng '+(index+2)+': học sinh không khớp danh sách lớp '+cls+' / '+item.school_year+'. '+(options?.size===1?'Tên cần đối chiếu thủ công: '+[...options][0]+'.':'Không có tên gần đúng duy nhất trong lớp.'));}
    const duration=Number(data['Thời lượng (giây)']);
    const sc=data['Điểm']===''?null:Number(data['Điểm']),max=data['Điểm tối đa']===''?null:Number(data['Điểm tối đa']);
    const validDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)&&Number.isFinite(Date.parse(date));
    if(name.length<2||name.length>120||!WEEKLY_PRACTICE_CLASSES.includes(cls)||!cls.startsWith(String(item.grade)+'.')||!validDate||!/^\d+$/.test(data['Thời lượng (giây)'])||!Number.isInteger(duration)||duration<0||duration>604800||!((sc===null&&max===null)||(Number.isFinite(sc)&&Number.isFinite(max)&&sc!==null&&max!==null&&sc>=0&&max>0&&sc<=max)))throw Error('Dòng '+(index+2)+': sai bài, lớp, thời gian, họ tên hoặc điểm.');
    const stamp=new Date(date).toISOString(), k=JSON.stringify([item.id,key(name,cls,stamp)]);
    const provenance=headers.filter(h=>/phạm vi sử dụng|nguồn|hình thức ghi nhận|mô phỏng|simulation/i.test(h)).map(h=>h+' '+data[h]).join(' ');
    if(/mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử/i.test(provenance))throw Error('Dòng '+(index+2)+': dữ liệu có nhãn mô phỏng/kiểm thử, không nhập vào hồ sơ thực tế.');
    if(Date.parse(stamp)>Date.now())throw Error('Dòng '+(index+2)+': thời gian nộp trong tương lai.');
    const metadata=readExtras(data,stamp,index+2);
    if(seen.has(k)){duplicates++;return;}
    seen.add(k);valid.push({practice_id:item.id,student_name:name,class_code:cls,submitted_at:stamp,duration_seconds:duration,score:sc,max_score:max,recognition:clean(data['Hình thức ghi nhận']).slice(0,120),import_metadata:metadata});
  }catch(err){if(!diagnostic)throw err;issues.push({line:index+2,message:err.message});}});
  return {valid,duplicates,blank,total:rows.length,issues,warnings};
}

async function loadCatalog(items){
  
  const all=[];
  for(let from=0;;from+=1000){
    const {data,error}=await supabase.from('weekly_practice_items').select('id,title,grade,school_year,week_key,day_index,opens_at,status,collect_results').order('id').range(from,from+999);
    if(error)throw error;all.push(...(data||[]));if(!data||data.length<1000)return all;
  }
}
async function batch(rows,commit=false){
  const {data,error}=await supabase.rpc('bes_weekly_csv_archive_master_batch',{p_rows:rows,p_commit:commit});
  if(error)throw error;
  if(!data||!Array.isArray(data.duplicates)||!Number.isInteger(data.inserted)||!Number.isInteger(data.eligible))throw Error('Không nhận được kết quả kiểm tra CSV.');
  return data;
}
export default function WeeklyCsvImport({items=[],onClose,onBusy,onImported}){
  const [rosters,setRosters]=useState([]),[catalog,setCatalog]=useState([]),[stored,setStored]=useState([]),[archiveCount,setArchiveCount]=useState(0),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[message,setMessage]=useState(''),[progress,setProgress]=useState(null);
  const inputRef=useRef(null),diagnosticRef=useRef(null),lock=useRef(false);
  const [report,setReport]=useState(null);
  const names=new Map(catalog.map(i=>[i.id,i.title]));
  const dates=new Map(catalog.map(i=>[i.id,i.opens_at]));
  const formatTime=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
  async function archive(){
    const {data,error,count}=await supabase.from(TABLE).select('id,practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition',{count:'exact'}).order('imported_at',{ascending:false}).limit(100);
    if(error)throw error;setStored(data||[]);setArchiveCount(count??data?.length??0);
  }
  useEffect(()=>{let live=true;Promise.all([loadCatalog(items),loadRosters()]).then(async ([rows,rosterRows])=>{if(!live)return;setCatalog(rows);setRosters(rosterRows);await archive();if(live)setLoaded(true);}).catch(e=>{if(live)setMessage(e.message);});return()=>{live=false;};},[items]);
  function begin(){lock.current=true;setBusy(true);onBusy?.(true);setMessage('');}
  function end(){lock.current=false;setBusy(false);setProgress(null);onBusy?.(false);}
  async function choose(e,inspectOnly=false){
    const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length||lock.current)return;
    setPreview(null);setReport(null);begin();
    try{
      if(files.reduce((sum,f)=>sum+f.size,0)>100*1024*1024)throw Error('Tổng dung lượng CSV vượt quá 100 MB.');
      const seen=new Set(),valid=[],issues=[],warnings=[];let duplicates=0,total=0,blank=0;
      for(const file of files){
        let parsed;
        try{parsed=parseSubmissionCsv(await file.text(),catalog,seen,rosters,true);}catch(err){setReport({file:file.name,total:0,valid:0,duplicates:0,blank:0,issues:[{line:1,message:err.message}],warnings:[]});throw Error(file.name+': '+err.message);}
        issues.push(...parsed.issues);warnings.push(...parsed.warnings);
        valid.push(...parsed.valid);duplicates+=parsed.duplicates;blank+=parsed.blank;total+=parsed.total;
        if(total>MAX_ROWS)throw Error('Tối đa 200.000 dòng trong một lần import.');
      }
      setReport({file:files[0].name,total,valid:valid.length,duplicates,blank,issues,warnings});
      if(issues.length){setMessage('Có '+issues.length+' dòng lỗi. Chưa ghi dữ liệu. Tải báo cáo để đối chiếu.');return;}
      if(inspectOnly){setMessage('Đã kiểm tra cục bộ toàn bộ file. Chưa ghi dữ liệu; chưa kiểm tra trùng với kho trên máy chủ.');return;}
      const eligible=[];
      for(let offset=0;offset<valid.length;offset+=BATCH){
        const part=valid.slice(offset,offset+BATCH), result=await batch(part);
        const dup=new Set(result.duplicates);duplicates+=dup.size;
        part.forEach((row,j)=>{if(!dup.has(j+1))eligible.push(row);});
        setProgress({done:Math.min(offset+BATCH,valid.length),total:valid.length});
      }
      setPreview({valid:eligible,duplicates,total,blank,files:files.length});
    }catch(err){setMessage(err.message);}finally{end();}
  }
  async function save(){
    if(lock.current||!preview?.valid.length)return;begin();let inserted=0,processed=0;
    try{
      for(let offset=0;offset<preview.valid.length;offset+=BATCH){
        const part=preview.valid.slice(offset,offset+BATCH),result=await batch(part,true);
        inserted+=result.inserted;processed+=part.length;setProgress({done:processed,total:preview.valid.length});
      }
      setPreview(null);
      setMessage('Đã lưu '+inserted+' bản ghi; bỏ qua '+(preview.total-preview.blank-inserted)+' dòng trùng và '+preview.blank+' dòng chưa có kết quả.');
      await archive();
    }catch(err){setMessage('Đã lưu '+inserted+' bản ghi trước khi gặp lỗi: '+err.message+'. Có thể xác nhận lại; hệ thống sẽ bỏ qua các dòng đã lưu.');}finally{if(inserted>0)onImported?.();end();}
  }
  const groups=preview?Array.from(preview.valid.reduce((m,r)=>m.set(r.practice_id,(m.get(r.practice_id)||0)+1),new Map()),([id,count])=>({id,count})).sort((a,b)=>String(dates.get(a.id)||'').localeCompare(String(dates.get(b.id)||''))):[];
  return <section className="wd-csv-import wd-csv-calendar" aria-label="Import CSV toàn lịch">
    <div className="wd-csv-head"><div><h3>Import CSV toàn lịch</h3><p>Nhập một file CSV cho toàn bộ lịch công bố. Hệ thống tự ghép từng dòng với bài tương ứng, không phụ thuộc bộ lọc hiện tại.</p></div><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    <p>{catalog.length} {'bài trong lịch'} · {'Tất cả khối, học kỳ và tuần'}</p>
    <input ref={inputRef} type="file" accept=".csv,text/csv" hidden onChange={e=>choose(e,false)}/><input ref={diagnosticRef} type="file" accept=".csv,text/csv" hidden onChange={e=>choose(e,true)}/>
    <div className="wd-csv-actions"><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>inputRef.current?.click()}>Chọn file CSV</button><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>diagnosticRef.current?.click()}>Kiểm tra lỗi CSV</button><button type="button" disabled={!loaded||busy} onClick={()=>downloadMaster(buildMasterTemplate([],[]),'AUGUSTOPHILE_MASTER_BLANK.csv')}>Tải CSV mẫu trống</button><button type="button" disabled={!loaded||busy||!catalog.length||!rosters.length} onClick={()=>{try{const csv=buildMasterTemplate(catalog,rosters);if(csv.split('\r\n').length===1)throw Error('Không có bài tập và học sinh phù hợp.');downloadMaster(csv,'AUGUSTOPHILE_MASTER_CALENDAR.csv');}catch(e){setMessage(e.message);}}}>Tải CSV mẫu theo lịch học</button>{preview&&<button type="button" disabled={busy||!preview.valid.length} onClick={save}>Xác nhận import</button>}</div>
    <p>Kết quả CSV được hiển thị trong danh sách học sinh với nguồn TTCM; nhật ký và ảnh gốc được giữ riêng.</p>
    {progress&&<div><progress max={progress.total||1} value={progress.done}/><small>{progress.done}/{progress.total}</small></div>}
    {message&&<p role="status">{message}</p>}
    {report&&<div className="wd-csv-preview"><h4>Kết quả kiểm tra CSV · {report.file}</h4><p>Tổng: {report.total} · Hợp lệ cục bộ: {report.valid} · Dòng lỗi: {report.issues.length} · Trùng trong file: {report.duplicates} · Chưa có kết quả: {report.blank}</p>{report.warnings.map((w,i)=><p key={i} role="status">{w}</p>)}{report.issues.length>0&&<><button type="button" onClick={()=>downloadMaster('\uFEFF'+[['Dòng','Lỗi'],...report.issues.map(x=>[x.line,x.message])].map(r=>r.map(v=>csvCell(/^[=+\-@]/.test(String(v))?"'"+v:v)).join(',')).join('\r\n'),'BRIAN_CSV_ERROR_REPORT.csv')}>Tải báo cáo lỗi CSV</button><p>Hiển thị 50 lỗi đầu tiên; báo cáo CSV chứa toàn bộ dòng lỗi. Đối chiếu tên chỉ là gợi ý, không tự động thay đổi danh tính.</p><div className="wd-csv-table"><table><thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead><tbody>{report.issues.slice(0,50).map((x,i)=><tr key={i}><td>{x.line}</td><td>{x.message}</td></tr>)}</tbody></table></div></>}</div>}
    {preview&&<div className="wd-csv-preview"><p>{'File: '+preview.files+' · Tổng: '+preview.total+' · Hợp lệ: '+preview.valid.length+' · Trùng: '+preview.duplicates+' · Chưa có kết quả: '+preview.blank+' · Bài: '+groups.length}</p><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Ngày công bố</th><th>Số bản ghi</th></tr></thead><tbody>{groups.map(g=><tr key={g.id}><td>{names.get(g.id)}</td><td>{formatTime(dates.get(g.id))}</td><td>{g.count}</td></tr>)}</tbody></table></div><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{preview.valid.slice(0,20).map((r,j)=><tr key={j}><td>{names.get(r.practice_id)}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div></div>}
    <h4>Kho dữ liệu Import CSV</h4><p>{archiveCount} {'bản ghi nhập lại'} · {'Hiển thị tối đa 100 bản ghi gần nhất'}</p>
    <div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{stored.map(r=><tr key={r.id}><td>{names.get(r.practice_id)||r.practice_id}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div>
  </section>;
}
