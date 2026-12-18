import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {WEEKLY_PRACTICE_CLASSES} from '../utils/weeklyPractice.js';
import {isSimulationEvidence} from '../utils/weeklyCsvRoster.mjs';
import {createXlsxBlob} from '../utils/simpleXlsx.js';
const TABLE='weekly_practice_csv_imports', PLAN_TABLE='weekly_practice_excel_plans', BATCH=500, MAX_ROWS=100000;
// Only these two imported-data stores may ever be affected by this action.
// Bound deletion by the highest ID observed before confirmation, so a concurrent
// import created after confirmation is not silently included in the deletion.
export async function getExcelArchiveDeletionSnapshot(client){
  return Promise.all([TABLE,PLAN_TABLE].map(async table=>{
    const {data,error,count}=await client.from(table).select('id',{count:'exact'}).order('id',{ascending:false}).limit(1);
    if(error)throw error;
    if(!Number.isSafeInteger(count)||count<0)throw Error('Không xác định được số bản ghi trong kho.');
    const maxId=data?.[0]?.id;
    if(count>0&&(!Number.isSafeInteger(Number(maxId))||Number(maxId)<=0))throw Error('Không xác định được phạm vi dữ liệu.');
    return {table,count,maxId:count?maxId:null};
  }));
}
export async function deleteExcelArchiveSnapshot(client,snapshot){
  if(snapshot?.length!==2||snapshot[0].table!==TABLE||snapshot[1].table!==PLAN_TABLE)throw Error('Phạm vi xóa không hợp lệ.');
  let deleted=0;const errors=[];
  for(const {table,count,maxId} of snapshot){
    if(!count)continue;
    try{
      const result=await client.from(table).delete({count:'exact'}).gt('id',0).lte('id',maxId);
      if(result.error)throw result.error;
      if(!Number.isSafeInteger(result.count)||result.count<0)throw Error('Không xác minh được số bản ghi đã xóa.');
      deleted+=result.count;
      if(result.count!==count)errors.push('Số bản ghi trong kho đã thay đổi; vui lòng kiểm tra lại.');
    }catch(err){errors.push(err?.message||String(err));}
  }
  return {deleted,errors};
}
// Read-only reconciliation: actual evidence is already included in official analytics.
export async function readPlanReconciliation(client){
  const {data,error}=await client.rpc('bes_weekly_excel_plan_reconciliation');
  if(error)throw error;
  const countKeys=['total','targets','completed','due','upcoming'];
  if(!data||!Array.isArray(data.rows)||!Number.isFinite(Date.parse(data.server_time))||
    countKeys.some(k=>!Number.isSafeInteger(data[k])||data[k]<0)||
    data.targets>data.total||data.completed+data.due+data.upcoming!==data.targets||
    data.rows.length>100||data.rows.some(r=>!['completed','due','upcoming'].includes(r.state)||
      (r.state==='completed'&&(!['direct','excel'].includes(r.source)||!Number.isFinite(Date.parse(r.actual_at))))))throw Error('Không nhận được kết quả đối chiếu kế hoạch.');
  return data;
}
export const planStatusLabel=row=>row.state==='completed'
  ?'Đã hoàn thành · '+(row.source==='direct'?'Bài nộp trực tiếp':'Kết quả Excel đã nhập')
  :row.state==='due'?'Đến hạn – chờ xác thực':'Dự kiến – chưa đến hạn';
export function verifiedPlanScore(row){
  if(row.state!=='completed'||row.actual_score==null||row.actual_max_score==null)return '—';
  const score=Number(row.actual_score),max=Number(row.actual_max_score);
  return Number.isFinite(score)&&Number.isFinite(max)&&max>0&&score>=0&&score<=max?(10*score/max).toFixed(2):'—';
}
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
function validateSubmissionRows(rows,catalog,seen=new Set(),allowPlanning=false){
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
    const fail=msg=>{throw Error('Dòng '+(index+2)+': '+msg);};
    if(name.length<2||name.length>120)fail('Họ và tên không hợp lệ.');
    if(!WEEKLY_PRACTICE_CLASSES.includes(cls)||!cls.startsWith(String(item.grade)+'.'))fail('Lớp không khớp với khối của bài luyện tập.');
    if(!validDate)fail('Thời gian nộp phải là Text, ví dụ 08/09/2026 17:25:40 hoặc 2026-09-08T17:25:40+07:00.');
    if(!/^\d+$/.test(data['Thời lượng (giây)'])||!Number.isInteger(duration)||duration<0||duration>604800)fail('Thời lượng (giây) phải là số nguyên từ 0 đến 604800.');
    if(!((sc===null&&max===null)||(Number.isFinite(sc)&&Number.isFinite(max)&&sc!==null&&max!==null&&sc>=0&&max>0&&sc<=max)))fail('Điểm phải từ 0 đến điểm tối đa; hoặc để trống cả hai cột điểm.');
    const stamp=new Date(date).toISOString();
    if(!allowPlanning&&Date.parse(stamp)>Date.now())throw Error('Dòng '+(index+2)+': thời gian nộp không được ở tương lai.');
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
  return validateSubmissionRows(rows,catalog,seen,true);
}
function downloadSubmissionTemplate(){
 const headers=EXCEL_HEADERS;
 const examples=[
 ['Term 1 | Grade 11 | Week 01 | Day 01','Học sinh ví dụ A','11.3','08/09/2026 17:25:40',840,8.5,10],
 ['Term 1 | Grade 12 | Week 01 | Day 02','Học sinh ví dụ B','12.6','09/09/2026 18:10:00',720,7,10],
 ['Term 1 | Grade 11 | Week 01 | Day 03','Học sinh ví dụ C','11.4','10/09/2026 17:40:15',650,'','']
 ];
 const rows=[
 ['AUGUSTOPHILE / HƯỚNG DẪN NHẬP KẾT QUẢ'],
 ['Chỉ điền sheet Ket_qua. Ví dụ dưới đây không phải kết quả học sinh.'],
 ['Trường','Cách điền'],
 ['Bài luyện tập','Sao chép đúng tên bài đã công bố trên web.'],
 ['Họ và tên','Họ tên đúng với danh sách lớp chính thức.'],
 ['Lớp','Định dạng Text, ví dụ 11.3.'],
 ['Thời gian nộp','Định dạng Text: 08/09/2026 17:25:40 hoặc ISO 8601 có +07:00. Tệp có ngày tương lai được lưu riêng dưới dạng kế hoạch dự kiến.'],
 ['Thời lượng (giây)','Số nguyên không âm; 840 giây = 14 phút.'],
 ['Điểm','Số từ 0 đến điểm tối đa; để trống cả hai cột điểm nếu chỉ ghi nhận hoàn thành.'],
 ['Điểm tối đa','Ví dụ 10. Không nhập 8/10 vào cột Điểm.'],
 [],
 ['SAMPLE / DÒNG MINH HỌA — KHÔNG IMPORT'],
 headers,...examples,[],
 ['Chỉ điền Ket_qua từ dòng 2. Không đổi tên sheet hoặc thêm cột.']
 ];
 const widths=[43,27,12,34,21,13,15], cellStyles={};
 for(let r=2;r<=201;r++)for(const c of ['A','B','C','D'])cellStyles[c+r]=9;
 const blob=createXlsxBlob([{name:'Ket_qua',rows:[headers,...Array.from({length:200},()=>Array(7).fill(''))],freezeRows:1,columnWidths:widths,rowStyles:{1:4},cellStyles,rowHeights:{1:30}},{name:'Huong_dan',rows,columnWidths:widths,rowStyles:{1:2,2:7,3:4,12:7,13:4,14:5,15:5,16:5},rowHeights:{1:30,2:30,7:30,9:30,12:28,13:28},merges:['A1:G1','A2:G2','B4:G4','B5:G5','B6:G6','B7:G7','B8:G8','B9:G9','B10:G10','A12:G12','A18:G18']}]);
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='AUGUSTOPHILE_MAU_NHAP_KET_QUA_V2.xlsx';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);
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
async function batch(rows,commit=false,planning=false){
  const {data,error}=await supabase.rpc(planning?'bes_weekly_excel_plan_batch':'bes_weekly_csv_archive_master_batch',{p_rows:rows.map(({planned,...row})=>row),p_commit:commit});
  if(error)throw error;
  if(!data||!Array.isArray(data.duplicates)||!Number.isInteger(data.inserted)||!Number.isInteger(data.eligible))throw Error('Không nhận được kết quả kiểm tra Excel.');
  return data;
}
export default function WeeklyCsvImport({items=[],onClose,onBusy,onImported}){
  const [catalog,setCatalog]=useState([]),[stored,setStored]=useState([]),[archiveCount,setArchiveCount]=useState(0),[preview,setPreview]=useState(null),[busy,setBusy]=useState(false),[loaded,setLoaded]=useState(false),[message,setMessage]=useState(''),[progress,setProgress]=useState(null);
  const [planCount,setPlanCount]=useState(0),[reconciliation,setReconciliation]=useState(null),[planMode,setPlanMode]=useState(false);
  const inputRef=useRef(null),lock=useRef(false),selectedFiles=useRef([]),lastMatched=useRef(null);
  const [fileNames,setFileNames]=useState([]),[deleting,setDeleting]=useState(false);
  const names=new Map(catalog.map(i=>[i.id,i.title]));
  const dates=new Map(catalog.map(i=>[i.id,i.opens_at]));
  const formatTime=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
  async function archive(){
    const [{data,error,count},plan]=await Promise.all([
      supabase.from(TABLE).select('id,practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition',{count:'exact'}).order('submitted_at',{ascending:false}).limit(100),
      readPlanReconciliation(supabase)
    ]);
    if(error)throw error;
    setStored(data||[]);setArchiveCount(count??data?.length??0);setReconciliation(plan);setPlanCount(plan.total);
    const changed=lastMatched.current!==null&&lastMatched.current!==plan.completed;
    lastMatched.current=plan.completed;
    return {results:count??data?.length??0,plans:plan.total,changed};
  }
  useEffect(()=>{let live=true;loadCatalog(items).then(async rows=>{if(!live)return;setCatalog(rows);await archive();if(live)setLoaded(true);}).catch(e=>{if(live)setMessage(e.message);});return()=>{live=false;};},[items]);
  useEffect(()=>{if(!loaded||busy)return;let running=false;const refreshArchive=async()=>{if(running||lock.current||document.visibilityState==='hidden')return;running=true;try{const result=await archive();if(result.changed)onImported?.()}catch(e){setMessage(e.message)}finally{running=false}};const timer=setInterval(refreshArchive,60000);document.addEventListener('visibilitychange',refreshArchive);return()=>{clearInterval(timer);document.removeEventListener('visibilitychange',refreshArchive)}},[loaded,busy]);
  function begin(){lock.current=true;setBusy(true);onBusy?.(true);setMessage('');}
  function end(){lock.current=false;setBusy(false);setProgress(null);onBusy?.(false);}
  async function clearImportArchive(){
    if(lock.current||!loaded)return;
    begin();setDeleting(true);
    let attempted=false;
    try{
      const snapshot=await getExcelArchiveDeletionSnapshot(supabase);
      const total=snapshot.reduce((sum,row)=>sum+row.count,0);
      if(!total){await archive();setMessage('Kho dữ liệu Import Excel đang trống.');return;}
      if(!window.confirm('Xóa tất cả '+total.toLocaleString('vi-VN')+' bản ghi trong Kho dữ liệu Import Excel ('+snapshot[0].count.toLocaleString('vi-VN')+' kết quả, '+snapshot[1].count.toLocaleString('vi-VN')+' dự kiến)? Lịch bài tập và bài nộp trực tiếp được giữ nguyên. Thao tác này không thể hoàn tác.'))return;
      attempted=true;
      // Import previews are invalid after deletion. The file can be selected again.
      setPreview(null);selectedFiles.current=[];setFileNames([]);
      const result=await deleteExcelArchiveSnapshot(supabase,snapshot);
      const remaining=await archive();
      const left=remaining.results+remaining.plans;
      setMessage('Đã xóa '+result.deleted.toLocaleString('vi-VN')+' bản ghi import. '+(left?'Kho còn '+left.toLocaleString('vi-VN')+' bản ghi.':'Kho dữ liệu Import Excel đã trống.')+(result.errors.length?' '+result.errors.join(' '):''));
    }catch(err){
      setMessage('Không thể hoàn tất việc xóa: '+(err?.message||String(err)));
      if(attempted){try{await archive();}catch{}}
    }finally{if(attempted)onImported?.();setDeleting(false);end();}
  }
  async function choose(e){
    const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length||lock.current)return;
    selectedFiles.current=files;setFileNames(files.map(f=>f.name));
    await prepare(files,planMode);
  }
  async function prepare(files,mode){
    if(!files.length||lock.current)return;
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
        const planned=mode||parsed.valid.some(row=>Date.parse(row.submitted_at)>Date.now());
        valid.push(...parsed.valid.map(row=>({...row,planned})));duplicates+=parsed.duplicates;total+=parsed.total;
        if(total>MAX_ROWS)throw Error('Tối đa 100.000 dòng trong một lần import.');
      }
      const eligible=[];let checked=0;
      for(const planned of [false,true]){const list=valid.filter(r=>r.planned===planned);for(let offset=0;offset<list.length;offset+=BATCH){
        const part=list.slice(offset,offset+BATCH), result=await batch(part,false,planned);
        const dup=new Set(result.duplicates);duplicates+=dup.size;
        part.forEach((row,j)=>{if(!dup.has(j+1))eligible.push(row);});
        checked+=part.length;setProgress({done:checked,total:valid.length});
      }}
      setPreview({valid:eligible,duplicates,total,files:files.length});
    }catch(err){setMessage(err.message);}finally{end();}
  }
  async function save(){
    if(lock.current||!preview?.valid.length)return;const officialCount=preview.valid.filter(r=>!r.planned).length,plannedCount=preview.valid.length-officialCount;if(!window.confirm('Lưu '+plannedCount+' dòng kế hoạch dự kiến và '+officialCount+' kết quả đã thực hiện? Chỉ xác nhận các kết quả thực tế khi có căn cứ xác thực.'))return;begin();let inserted=0,plannedInserted=0,processed=0;
    try{
      for(const planned of [false,true]){const list=preview.valid.filter(r=>r.planned===planned);for(let offset=0;offset<list.length;offset+=BATCH){
        const part=list.slice(offset,offset+BATCH),result=await batch(part,true,planned);
        if(planned)plannedInserted+=result.inserted;else inserted+=result.inserted;processed+=part.length;setProgress({done:processed,total:preview.valid.length});
      }}
      setPreview(null);selectedFiles.current=[];setFileNames([]);
      setMessage('Đã lưu '+inserted+' kết quả và '+plannedInserted+' dòng dự kiến; bỏ qua '+(preview.total-inserted-plannedInserted)+' dòng trùng.');
      await archive();
    }catch(err){setMessage('Đã lưu '+(inserted+plannedInserted)+' bản ghi trước khi gặp lỗi: '+err.message+'. Có thể xác nhận lại; hệ thống sẽ bỏ qua các dòng đã lưu.');}finally{if(inserted+plannedInserted>0)onImported?.();end();}
  }
  const groupCounts=new Map();for(const row of preview?.valid||[])groupCounts.set(row.practice_id,(groupCounts.get(row.practice_id)||0)+1);
  const groups=Array.from(groupCounts,([id,count])=>({id,count})).sort((a,b)=>String(dates.get(a.id)||'').localeCompare(String(dates.get(b.id)||'')));
  return <section className="wd-csv-import wd-csv-calendar" aria-label="Import Excel toàn lịch">
    <div className="wd-csv-head"><div><h3>Import Excel toàn lịch</h3><p>Nhập một hoặc nhiều file Excel theo mẫu 7 cột cho toàn bộ lịch công bố. Hệ thống tự ghép bài và kiểm tra dữ liệu.</p></div><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    <p>{catalog.length} {'bài trong lịch'} · {'Tất cả khối, học kỳ và tuần'}</p>
    <input ref={inputRef} type="file" accept=".xlsx,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" multiple hidden onChange={choose}/>
    <div className="wd-csv-actions"><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>inputRef.current?.click()}>Chọn file Excel</button><button type="button" className="wd-excel-template" onClick={downloadSubmissionTemplate}>Tải mẫu Excel</button><button type="button" style={{background:!busy&&preview?.valid.length?'#205443':undefined,color:!busy&&preview?.valid.length?'#fff':undefined}} disabled={busy||!preview?.valid.length} onClick={save}>Xác nhận import</button></div>
    <label style={{display:'flex',alignItems:'center',gap:8,margin:'8px 0'}}><input type="checkbox" checked={planMode} disabled={busy} onChange={e=>{if(lock.current)return;const next=e.target.checked;setPlanMode(next);if(selectedFiles.current.length)void prepare(selectedFiles.current,next)}}/>Nhập kế hoạch dự kiến</label><p>Kết quả Excel hợp lệ được tổng hợp cùng bài nộp trực tiếp; thông tin nhập được lưu nội bộ.</p><p>Tệp có ngày tương lai được lưu toàn bộ vào kho dự kiến. Hệ thống tự đối chiếu với bài nộp thực tế và kết quả Excel đã xác thực; chỉ đến hạn không làm phát sinh điểm hoặc lượt hoàn thành.</p>
    {fileNames.length>0&&<p style={{overflowWrap:'anywhere'}}>{'Excel: '+fileNames.join(', ')}</p>}
    {!preview&&!busy&&!fileNames.length&&<p>Chọn file Excel để bật nút xác nhận.</p>}
    {busy&&!progress&&<p role="status">{deleting?'Đang kiểm tra và xóa kho Import Excel…':'Đang đọc và kiểm tra file Excel…'}</p>}
    {preview&&!preview.valid.length&&<p role="status">Không có dòng mới để nhập.</p>}
    {progress&&<div><progress max={progress.total||1} value={progress.done}/><small>{progress.done}/{progress.total}</small></div>}
    {message&&<p role="status">{message}</p>}
    {preview&&<div className="wd-csv-preview"><p>{'File: '+preview.files+' · Tổng: '+preview.total+' · Hợp lệ: '+preview.valid.length+' · Trùng: '+preview.duplicates+' · Bài: '+groups.length+' · Dự kiến: '+preview.valid.filter(r=>r.planned).length}</p><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Ngày công bố</th><th>Số bản ghi</th></tr></thead><tbody>{groups.map(g=><tr key={g.id}><td>{names.get(g.id)}</td><td>{formatTime(dates.get(g.id))}</td><td>{g.count}</td></tr>)}</tbody></table></div><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Điểm /10</th></tr></thead><tbody>{preview.valid.slice(0,20).map((r,j)=><tr key={j}><td>{names.get(r.practice_id)}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}{r.planned?' · Dự kiến':''}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div></div>}
    <div className="wd-csv-head" style={{alignItems:'center',flexWrap:'wrap'}}><h4>Kho dữ liệu Import Excel</h4><button type="button" className="wd-danger" style={{color:'#9b4037',borderColor:'#c88f87',background:'#fbede7'}} disabled={!loaded||busy||!(archiveCount+planCount)} onClick={clearImportArchive}>{deleting?'Đang xử lý…':'Xóa tất cả'}</button></div>
    <p>{archiveCount+planCount} bản ghi nhập lại · {archiveCount} kết quả · {planCount} bản ghi kế hoạch</p>
    {reconciliation&&<div aria-live="polite">
      <h4>Đối chiếu kế hoạch tự động</h4>
      <p>{reconciliation.targets.toLocaleString('vi-VN')} mục tiêu học sinh – bài luyện tập (không trùng) · {reconciliation.upcoming.toLocaleString('vi-VN')} chưa đến hạn · {reconciliation.due.toLocaleString('vi-VN')} đến hạn, chờ xác thực · <strong>{reconciliation.completed.toLocaleString('vi-VN')} đã hoàn thành</strong></p>
      <p>Đối chiếu lúc {formatTime(reconciliation.server_time)} · Tự cập nhật mỗi 60 giây khi mở trang. Điểm thực tế lấy từ kết quả đã ghi nhận; không tính lại bài trùng.</p>
      {reconciliation.rows.length>0&&<div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời gian dự kiến</th><th>Thời gian thực tế</th><th>Điểm thực tế /10</th><th>Trạng thái</th></tr></thead><tbody>{reconciliation.rows.map(r=><tr key={r.id}><td>{names.get(r.practice_id)||r.practice_id}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.planned_at)}</td><td>{formatTime(r.actual_at)}</td><td>{verifiedPlanScore(r)}</td><td style={{color:r.state==='completed'?'#205443':r.state==='due'?'#9b5a29':undefined}}>{planStatusLabel(r)}</td></tr>)}</tbody></table></div>}
      {reconciliation.targets>100&&<small>Hiển thị tối đa 100 mục tiêu gần nhất.</small>}
    </div>}
    <h4>Kết quả Excel đã nhập</h4>
    <div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời gian</th><th>Điểm /10</th><th>Trạng thái</th></tr></thead><tbody>{stored.map(r=><tr key={r.id}><td>{names.get(r.practice_id)||r.practice_id}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td><td>{/mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử/i.test(r.recognition||'')?'Kiểm thử':'Kết quả đã nhập'}</td></tr>)}</tbody></table></div>
  </section>;
}
