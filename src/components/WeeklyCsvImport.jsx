import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {WEEKLY_PRACTICE_CLASSES} from '../utils/weeklyPractice.js';
import {isSimulationEvidence} from '../utils/weeklyCsvRoster.mjs';
const TABLE='weekly_practice_csv_imports', BATCH=500, MAX_ROWS=100000;
const clean=v=>String(v??'').trim().normalize('NFC');
const key=(name,cls,date)=>JSON.stringify([clean(name).toLowerCase(),clean(cls),new Date(date).toISOString()]);
export function parseSubmissionCsv(source,catalog,seen=new Set()) {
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
  return validateSubmissionRows(rows,catalog,seen);
}
function validateSubmissionRows(rows,catalog,seen=new Set()){
  const headers=rows.shift()?.map(clean)||[];
  const required=['Bài luyện tập','Họ và tên','Lớp','Thời gian nộp','Thời lượng (giây)','Điểm','Điểm tối đa'];
  if(new Set(headers).size!==headers.length||required.some(h=>!headers.includes(h)))throw Error('File không đúng mẫu CSV xuất từ hệ thống.');
  if(!rows.length||rows.length>100000)throw Error('Mỗi file cần từ 1 đến 100.000 dòng dữ liệu.');
  const byTitle=new Map(), byId=new Map();
  for(const item of catalog){const title=clean(item.title);byTitle.set(title,[...(byTitle.get(title)||[]),item]);byId.set(String(item.id),item);}
  let duplicates=0;const valid=[];
  rows.forEach((cells,index)=>{
    if(cells.length!==headers.length)throw Error('Dòng '+(index+2)+': số cột không đúng.');
    const data=Object.fromEntries(headers.map((h,j)=>[h,clean(cells[j])]));
    const name=data['Họ và tên'],cls=data['Lớp'],date=data['Thời gian nộp'];
    const provenance=headers.filter(h=>/phạm vi sử dụng|nguồn|hình thức ghi nhận|mô phỏng|simulation/i.test(h)).map(h=>h+' '+data[h]).join(' ');
    if(isSimulationEvidence(data['Mã minh chứng'])||/mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử/i.test(provenance))throw Error('Dòng '+(index+2)+': dữ liệu kiểm thử không ghi vào kết quả học tập thực tế.');
    const title=data['Bài luyện tập'], id=data['Mã bài tập'], year=data['Năm học'];
    const matches=(byTitle.get(title)||[]).filter(x=>(!year||clean(x.school_year)===year)&&(!id||String(x.id)===id));
    const item=matches.length===1?matches[0]:null;
    if(!item)throw Error('Dòng '+(index+2)+': không tìm được một bài duy nhất trong lịch: '+title);
    const duration=Number(data['Thời lượng (giây)']);
    const sc=data['Điểm']===''?null:Number(data['Điểm']),max=data['Điểm tối đa']===''?null:Number(data['Điểm tối đa']);
    const validDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)&&Number.isFinite(Date.parse(date));
    if(name.length<2||name.length>120||!WEEKLY_PRACTICE_CLASSES.includes(cls)||!cls.startsWith(String(item.grade)+'.')||!validDate||!/^\d+$/.test(data['Thời lượng (giây)'])||!Number.isInteger(duration)||duration<0||duration>604800||!((sc===null&&max===null)||(Number.isFinite(sc)&&Number.isFinite(max)&&sc!==null&&max!==null&&sc>=0&&max>0&&sc<=max)))throw Error('Dòng '+(index+2)+': sai bài, lớp, thời gian, họ tên hoặc điểm.');
    const stamp=new Date(date).toISOString();
    if(Date.parse(stamp)>Date.now())throw Error('Dòng '+(index+2)+': thời gian nộp không được ở tương lai.');
    const k=JSON.stringify([item.id,key(name,cls,stamp)]);
    if(seen.has(k)){duplicates++;return;}
    seen.add(k);valid.push({practice_id:item.id,student_name:name,class_code:cls,submitted_at:stamp,duration_seconds:duration,score:sc,max_score:max,recognition:clean(data['Hình thức ghi nhận']).slice(0,120)});
  });
  return {valid,duplicates,total:rows.length};
}

const EXCEL_HEADERS=['Bài luyện tập','Họ và tên','Lớp','Thời gian nộp','Thời lượng (giây)','Điểm','Điểm tối đa'];
export function parseSubmissionExcelRows(matrix,catalog,seen=new Set()){
  if(!Array.isArray(matrix)||!matrix.length)throw Error('Sheet Ket_qua trống.');
  const header=matrix[0].map(clean);
  if(header.length!==EXCEL_HEADERS.length||EXCEL_HEADERS.some((h,i)=>header[i]!==h))throw Error('Excel phải có đúng 7 cột theo mẫu Ket_qua.');
  if(matrix.length>MAX_ROWS+1)throw Error('Tối đa 100.000 dòng dữ liệu.');
  const rows=[EXCEL_HEADERS];
  for(let i=1;i<matrix.length;i++){
    const raw=matrix[i]||[];
    if(!raw.some(x=>clean(x)!==''))continue;
    if(raw.slice(7).some(x=>clean(x)!==''))throw Error('Dòng '+(i+1)+': thừa cột.');
    if(typeof raw[2]!=='string')throw Error('Dòng '+(i+1)+': cột Lớp phải ở định dạng văn bản.');
    const row=Array.from({length:7},(_,j)=>clean(raw[j]));
    if(row.some(x=>/mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử/i.test(x)))throw Error('Dòng '+(i+1)+': dữ liệu kiểm thử không ghi vào kết quả học tập thực tế.');
    if(raw[3] instanceof Date){
      // Excel date cells store local calendar values without a timezone.
      // read-excel-file returns those calendar components in UTC.
      if(!Number.isFinite(raw[3].getTime()))throw Error('Dòng '+(i+1)+': thời gian không hợp lệ.');
      row[3]=raw[3].toISOString().slice(0,19)+'+07:00';
    }
    if(/^\d{2}\/\d{2}\/\d{4} \d{2}:\d{2}:\d{2}$/.test(row[3])){
      const [d,m,y,h,mi,se]=row[3].split(/[\/ :]/);
      row[3]=y+'-'+m+'-'+d+'T'+h+':'+mi+':'+se+'+07:00';
    }
    for(const j of [5,6])row[j]=row[j].replace(',','.');
    rows.push(row);
  }
  return validateSubmissionRows(rows,catalog,seen);
}
async function readSubmissionExcel(file,catalog,seen){
  if(!/\.xlsx$/i.test(file.name))throw Error('Chỉ hỗ trợ file Excel .xlsx.');
  const {default:readExcelFile}=await import('read-excel-file/browser');
  const sheets=await readExcelFile(await file.arrayBuffer());
  if(!Array.isArray(sheets)||sheets.length>2||sheets.some(s=>!['Ket_qua','Huong_dan'].includes(s.sheet)))throw Error('Sử dụng đúng workbook Excel mẫu (Ket_qua và Huong_dan).');
  const sheet=sheets.find(s=>s.sheet==='Ket_qua');
  return parseSubmissionExcelRows(sheet?.data,catalog,seen);
}

async function loadCatalog(items){
  if(items.length<1000)return items;
  const all=[];
  for(let from=0;;from+=1000){
    const {data,error}=await supabase.from('weekly_practice_items').select('id,title,grade,school_year,week_key,day_index,opens_at').order('id').range(from,from+999);
    if(error)throw error;all.push(...(data||[]));if(!data||data.length<1000)return all;
  }
}
async function batch(rows,commit=false){
  const {data,error}=await supabase.rpc('bes_weekly_csv_archive_master_batch',{p_rows:rows,p_commit:commit});
  if(error)throw error;
  if(!data||!Array.isArray(data.duplicates)||!Number.isInteger(data.inserted)||!Number.isInteger(data.eligible))throw Error('Không nhận được kết quả kiểm tra Excel.');
  return data;
}
export default function WeeklyCsvImport({items=[],onClose,onBusy,onImported}){
  const [catalog,setCatalog]=useState([]),[stored,setStored]=useState([]),[archiveCount,setArchiveCount]=useState(0),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[message,setMessage]=useState(''),[progress,setProgress]=useState(null);
  const inputRef=useRef(null),lock=useRef(false);
  const names=new Map(catalog.map(i=>[i.id,i.title]));
  const dates=new Map(catalog.map(i=>[i.id,i.opens_at]));
  const formatTime=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
  async function archive(){
    const {data,error,count}=await supabase.from(TABLE).select('id,practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition',{count:'exact'}).order('imported_at',{ascending:false}).limit(100);
    if(error)throw error;setStored(data||[]);setArchiveCount(count??data?.length??0);
  }
  useEffect(()=>{let live=true;loadCatalog(items).then(async rows=>{if(!live)return;setCatalog(rows);await archive();if(live)setLoaded(true);}).catch(e=>{if(live)setMessage(e.message);});return()=>{live=false;};},[items]);
  function begin(){lock.current=true;setBusy(true);onBusy?.(true);setMessage('');}
  function end(){lock.current=false;setBusy(false);setProgress(null);onBusy?.(false);}
  async function choose(e){
    const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length||lock.current)return;
    setPreview(null);begin();
    try{
      if(files.reduce((sum,f)=>sum+f.size,0)>50*1024*1024)throw Error('Tổng dung lượng Excel vượt quá 50 MB.');
      const seen=new Set(),valid=[];let duplicates=0,total=0;
      for(const file of files){
        let parsed;
        try{
          if(/(sandbox|simulation|synthetic|kiem[ _-]*thu|mo[ _-]*phong)/i.test(file.name.normalize('NFD').replace(/\p{M}/gu,'')))throw Error('Tệp kiểm thử không ghi vào kết quả học tập thực tế.');
          parsed=await readSubmissionExcel(file,catalog,seen);
        }catch(err){throw Error(file.name+': '+err.message);}
        valid.push(...parsed.valid);duplicates+=parsed.duplicates;total+=parsed.total;
        if(total>MAX_ROWS)throw Error('Tối đa 100.000 dòng trong một lần import.');
      }
      const eligible=[];
      for(let offset=0;offset<valid.length;offset+=BATCH){
        const part=valid.slice(offset,offset+BATCH), result=await batch(part);
        const dup=new Set(result.duplicates);duplicates+=dup.size;
        part.forEach((row,j)=>{if(!dup.has(j+1))eligible.push(row);});
        setProgress({done:Math.min(offset+BATCH,valid.length),total:valid.length});
      }
      setPreview({valid:eligible,duplicates,total,files:files.length});
    }catch(err){setMessage(err.message);}finally{end();}
  }
  async function save(){
    if(lock.current||!preview?.valid.length)return;if(!window.confirm('Xác nhận các dòng Excel là kết quả học tập đã thực hiện, có căn cứ xác thực?'))return;begin();let inserted=0,processed=0;
    try{
      for(let offset=0;offset<preview.valid.length;offset+=BATCH){
        const part=preview.valid.slice(offset,offset+BATCH),result=await batch(part,true);
        inserted+=result.inserted;processed+=part.length;setProgress({done:processed,total:preview.valid.length});
      }
      setPreview(null);
      setMessage('Đã lưu '+inserted+' bản ghi; bỏ qua '+(preview.total-inserted)+' dòng trùng.');
      await archive();
    }catch(err){setMessage('Đã lưu '+inserted+' bản ghi trước khi gặp lỗi: '+err.message+'. Có thể xác nhận lại; hệ thống sẽ bỏ qua các dòng đã lưu.');}finally{if(inserted>0)onImported?.();end();}
  }
  const groupCounts=new Map();for(const row of preview?.valid||[])groupCounts.set(row.practice_id,(groupCounts.get(row.practice_id)||0)+1);
  const groups=Array.from(groupCounts,([id,count])=>({id,count})).sort((a,b)=>String(dates.get(a.id)||'').localeCompare(String(dates.get(b.id)||'')));
  return <section className="wd-csv-import wd-csv-calendar" aria-label="Import Excel toàn lịch">
    <div className="wd-csv-head"><div><h3>Import Excel toàn lịch</h3><p>Nhập một hoặc nhiều file Excel theo mẫu 7 cột cho toàn bộ lịch công bố. Hệ thống tự ghép bài và kiểm tra dữ liệu.</p></div><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    <p>{catalog.length} {'bài trong lịch'} · {'Tất cả khối, học kỳ và tuần'}</p>
    <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden onChange={choose}/>
    <div className="wd-csv-actions"><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>inputRef.current?.click()}>Chọn file Excel</button><a className="wd-excel-template" href="/templates/AUGUSTOPHILE_MAU_NHAP_KET_QUA.xlsx" download="AUGUSTOPHILE_MAU_NHAP_KET_QUA.xlsx">Tải mẫu Excel</a>{preview&&<button type="button" disabled={busy||!preview.valid.length} onClick={save}>Xác nhận import</button>}</div>
    <p>Kết quả Excel hợp lệ được tổng hợp cùng bài nộp trực tiếp; thông tin nhập được lưu nội bộ.</p>
    {progress&&<div><progress max={progress.total||1} value={progress.done}/><small>{progress.done}/{progress.total}</small></div>}
    {message&&<p role="status">{message}</p>}
    {preview&&<div className="wd-csv-preview"><p>{'File: '+preview.files+' · Tổng: '+preview.total+' · Hợp lệ: '+preview.valid.length+' · Trùng: '+preview.duplicates+' · Bài: '+groups.length}</p><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Ngày công bố</th><th>Số bản ghi</th></tr></thead><tbody>{groups.map(g=><tr key={g.id}><td>{names.get(g.id)}</td><td>{formatTime(dates.get(g.id))}</td><td>{g.count}</td></tr>)}</tbody></table></div><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{preview.valid.slice(0,20).map((r,j)=><tr key={j}><td>{names.get(r.practice_id)}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div></div>}
    <h4>Kho dữ liệu Import Excel</h4><p>{archiveCount} {'bản ghi nhập lại'} · {'Hiển thị tối đa 100 bản ghi gần nhất'}</p>
    <div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{stored.map(r=><tr key={r.id}><td>{names.get(r.practice_id)||r.practice_id}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div>
  </section>;
}
