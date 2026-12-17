import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {WEEKLY_PRACTICE_CLASSES} from '../utils/weeklyPractice.js';
import {buildRosterIndex,isUniqueRosterEntry,rosterIdentityKey,isSimulationEvidence} from '../utils/weeklyCsvRoster.mjs';
import {decodeWeeklyCsv} from '../utils/weeklyCsvFormat.mjs';
const TABLE='weekly_practice_csv_imports', BATCH=500, MAX_ROWS=200000;
const clean=v=>String(v??'').trim().normalize('NFC');
const MASTER_HEADERS=['Bài luyện tập','Họ và tên','Lớp','Thời điểm mở bài đầu tiên','Thời điểm mở bài gần nhất','Số lượt mở bài','Thời gian nộp','Thời lượng (giây)','Hình thức ghi nhận','Số hoạt động đã theo dõi','Điểm','Điểm tối đa','Số câu đúng','Tổng số câu','Số lần nộp bài','Mã minh chứng','Đường dẫn ảnh xác nhận','Mã bài tập','Năm học','Thời điểm đưa vào thống kê'];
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
const identityKey=rosterIdentityKey;
function csvCell(value){return '"'+String(value??'').replaceAll('"','""')+'"';}
export function buildMasterRows(catalog,rosters=[]){
  const byGrade=new Map();
  for(const entry of buildRosterIndex(rosters).values()){
    if(!isUniqueRosterEntry(entry)||!WEEKLY_PRACTICE_CLASSES.includes(entry.cls))continue;
    const k=JSON.stringify([entry.year,String(entry.grade)]);
    if(!byGrade.has(k))byGrade.set(k,[]);
    byGrade.get(k).push({name:entry.name,cls:entry.cls});
  }
  const lines=[MASTER_HEADERS.slice()];
  for(const item of catalog){
    if(item.status!=='published'||!item.collect_results)continue;
    for(const student of byGrade.get(JSON.stringify([item.school_year,String(item.grade)]))||[]){
      const row=MASTER_HEADERS.map(h=>({'Bài luyện tập':item.title,'Họ và tên':student.name,'Lớp':student.cls,'Mã bài tập':item.id,'Năm học':item.school_year})[h]??'');
      lines.push(row);
      if(lines.length>MAX_ROWS+1)throw Error('Mẫu vượt quá 200.000 dòng.');
    }
  }
  return lines;
}
export function buildMasterTemplate(catalog,rosters=[]){return '\uFEFF'+buildMasterRows(catalog,rosters).map(row=>row.map(csvCell).join(',')).join('\r\n');}
export async function downloadMasterXlsx(catalog=[],rosters=[]){
  const rows=buildMasterRows(catalog,rosters);
  if(catalog.length&&rows.length===1)throw Error('Không có bài tập và học sinh phù hợp.');
  const {createXlsxBlob}=await import('../utils/simpleXlsx.js');
  const blob=createXlsxBlob([{name:'DATA',rows,freezeRows:1,rowStyles:{1:4},rowHeights:{1:38},columnWidths:[48,32,12,31,31,16,31,19,23,23,12,14,14,14,14,26,44,40,16,31],autoFilter:'A1:T'+rows.length},{name:'GUIDE',columnWidths:[90],rows:[['HƯỚNG DẪN NHẬP KẾT QUẢ'],['Chỉ nhập dữ liệu có thật; không sửa tên cột và mã bài tập.'],['Các ô ngày giờ nhập dạng văn bản ISO 8601 có múi giờ, ví dụ 2026-12-17T17:00:00+07:00.'],['Ngày nộp là ngày hoàn thành thực tế. Ngày công bố (nếu có) điền riêng ở cột T.'],['Giữ lớp dưới dạng văn bản (ví dụ 10.10), không chuyển thành số.'],['Chỉ nhập sheet DATA; bỏ trống các trường kết quả chưa có dữ liệu.']]}]);
  const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=catalog.length?'AUGUSTOPHILE_MASTER_CALENDAR.xlsx':'AUGUSTOPHILE_MASTER_BLANK.xlsx';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);
}
async function readImportSource(file){
  if(!/\\.xlsx$/i.test(file.name))return file.text();
  const readExcelFile=(await import('read-excel-file/browser')).default;
  const sheets=await readExcelFile(await file.arrayBuffer());
  const sheet=sheets.find(x=>x.sheet==='DATA')||sheets[0];
  if(!sheet?.data?.length)throw Error('Excel không có dữ liệu.');
  const width=sheet.data[0].length;
  if(width>100||sheet.data.length>MAX_ROWS+1)throw Error('Excel vượt giới hạn 100 cột hoặc 200.000 dòng.');
  const headers=sheet.data[0].map(clean);
  return sheet.data.map((row,i)=>Array.from({length:Math.max(width,row.length)},(_,j)=>{
    const value=row[j];
    if(value instanceof Date){if(!Number.isFinite(value.getTime()))return '';return value.toISOString().replace(/Z$/,'+07:00');}
    if(i>0&&headers[j]==='Lớp'&&typeof value==='number')return 'INVALID_NUMERIC_CLASS:'+value;
    return clean(value);
  }));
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
  const required=["Bài luyện tập","Họ và tên","Lớp","Thời gian nộp","Thời lượng (giây)","Điểm","Điểm tối đa"];
  const decoded=Array.isArray(source)?{rows:source.slice(),warnings:[]}:decodeWeeklyCsv(source,required),rows=decoded.rows;
  const headers=rows.shift()?.map(clean)||[];
  const missing=required.filter(h=>!headers.includes(h)), repeated=[...new Set(headers.filter((h,j)=>headers.indexOf(h)!==j))];
  if(missing.length||repeated.length)throw Error('Dòng 1: '+(headers.length===1?'CSV chỉ đọc được 1 cột. Kiểm tra dấu phân cách hoặc CSV lồng trong một ô. ':'')+(missing.length?'Thiếu cột: '+missing.join(' | ')+'. ':'')+(repeated.length?'Cột trùng: '+repeated.join(' | '):''));
  if(!rows.length||rows.length>MAX_ROWS)throw Error('Mỗi file cần từ 1 đến 200.000 dòng dữ liệu.');
  const byTitle=new Map(), byId=new Map();
  for(const item of catalog){const title=clean(item.title);byTitle.set(title,[...(byTitle.get(title)||[]),item]);byId.set(String(item.id),item);}
  let duplicates=0,blank=0;const valid=[],issues=[]; const warnings=[...decoded.warnings];
  const extraHeaders=headers.filter(h=>!MASTER_HEADERS.includes(h)); if(extraHeaders.length)warnings.push('Cột ngoài mẫu: '+extraHeaders.join(' | '));
  const rosterNames=rosters===null?null:buildRosterIndex(rosters);
  const resultFields=MASTER_HEADERS.filter(h=>!['Bài luyện tập','Họ và tên','Lớp','Mã bài tập','Năm học','Thời điểm đưa vào thống kê'].includes(h));
  const foldName=v=>clean(v).toLowerCase().normalize('NFD').replace(/\p{M}/gu,'').replace(/đ/g,'d').replace(/\s+/g,' ');
  const suggestions=new Map();
  for(const entry of (rosterNames||new Map()).values()){if(!isUniqueRosterEntry(entry))continue;const k=JSON.stringify([clean(entry.year),clean(entry.cls),foldName(entry.name)]);if(!suggestions.has(k))suggestions.set(k,new Set());suggestions.get(k).add(entry.name);}
  rows.forEach((cells,index)=>{try{
    if(cells.length!==headers.length)throw Error('Dòng '+(index+2)+': số cột không đúng (cần '+headers.length+', đọc được '+cells.length+').');
    const data=Object.fromEntries(headers.map((h,j)=>[h,clean(cells[j])]));
    const name=data['Họ và tên'],cls=data['Lớp'],date=data['Thời gian nộp'];
    if(resultFields.every(h=>!data[h])){blank++;return;}
    const title=data['Bài luyện tập'], id=data['Mã bài tập'], year=data['Năm học'];
    const matches=(byTitle.get(title)||[]).filter(x=>(!year||clean(x.school_year)===year)&&(!id||String(x.id)===id)&&(!x.status||x.status==='published')&&x.collect_results!==false);
    const item=matches.length===1?matches[0]:null;
    if(!item)throw Error('Dòng '+(index+2)+': không tìm được một bài duy nhất trong lịch: '+title);
    if(rosterNames&&!isUniqueRosterEntry(rosterNames.get(identityKey(item.school_year,cls,name)))){const entry=rosterNames.get(identityKey(item.school_year,cls,name));const options=suggestions.get(JSON.stringify([clean(item.school_year),cls,foldName(name)]));throw Error('Dòng '+(index+2)+': học sinh '+name+' không khớp định danh duy nhất lớp '+cls+' / '+item.school_year+'. '+(entry?'Danh sách có định danh thiếu hoặc mâu thuẫn.':options?.size===1?'Tên cần đối chiếu thủ công: '+[...options][0]+'.':'Không có tên gần đúng duy nhất trong lớp.'));}
    const duration=Number(data['Thời lượng (giây)']);
    const sc=data['Điểm']===''?null:Number(data['Điểm']),max=data['Điểm tối đa']===''?null:Number(data['Điểm tối đa']);
    const validDate=/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(date)&&Number.isFinite(Date.parse(date));
    if(name.length<2||name.length>120||!WEEKLY_PRACTICE_CLASSES.includes(cls)||!cls.startsWith(String(item.grade)+'.')||!validDate||!/^\d+$/.test(data['Thời lượng (giây)'])||!Number.isInteger(duration)||duration<0||duration>604800||!((sc===null&&max===null)||(Number.isFinite(sc)&&Number.isFinite(max)&&sc!==null&&max!==null&&sc>=0&&max>0&&sc<=max)))throw Error('Dòng '+(index+2)+': sai bài, lớp, thời gian, họ tên hoặc điểm.');
    const stamp=new Date(date).toISOString(), k=JSON.stringify([item.id,key(name,cls,stamp)]);
    const provenance=headers.filter(h=>/phạm vi sử dụng|nguồn|hình thức ghi nhận|mô phỏng|simulation/i.test(h)).map(h=>h+' '+data[h]).join(' ');
    if(isSimulationEvidence(data['Mã minh chứng']))throw Error('Dòng '+(index+2)+': cột Mã minh chứng có tiền tố SIM; chỉ dùng kiểm thử Sandbox, không nhập hồ sơ thực tế.');
    if(/mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử/i.test(provenance))throw Error('Dòng '+(index+2)+': thông tin nguồn hoặc phạm vi sử dụng có nhãn mô phỏng/kiểm thử; không nhập hồ sơ thực tế.');
    if(Date.parse(stamp)>Date.now())throw Error('Dòng '+(index+2)+': thời gian nộp trong tương lai. Nếu đây là ngày công bố, nhập vào cột Thời điểm đưa vào thống kê và giữ thời gian nộp thực tế.');
    const publishRaw=data['Thời điểm đưa vào thống kê'];
    if(publishRaw&&(!ISO_DATE.test(publishRaw)||!Number.isFinite(Date.parse(publishRaw))||Date.parse(publishRaw)<Date.parse(stamp)))throw Error('Dòng '+(index+2)+': thời điểm đưa vào thống kê phải là ISO 8601 có múi giờ và không sớm hơn thời gian nộp.');
    const statisticsPublishAt=publishRaw?new Date(publishRaw).toISOString():null;
    const metadata=readExtras(data,stamp,index+2);
    if(seen.has(k)){duplicates++;return;}
    seen.add(k);valid.push({practice_id:item.id,student_name:name,class_code:cls,submitted_at:stamp,duration_seconds:duration,score:sc,max_score:max,recognition:clean(data['Hình thức ghi nhận']).slice(0,120),import_metadata:metadata,statistics_publish_at:statisticsPublishAt});
  }catch(err){if(!diagnostic)throw err;issues.push({line:index+2,message:err.message});}});
  return {valid,duplicates,blank,total:rows.length,issues,warnings,rawHeaders:headers,rawRows:rows};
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
  const [report,setReport]=useState(null),[showDiagnostics,setShowDiagnostics]=useState(false);
  const names=new Map(catalog.map(i=>[i.id,i.title]));
  const dates=new Map(catalog.map(i=>[i.id,i.opens_at]));
  const formatTime=v=>v?new Date(v).toLocaleString('vi-VN',{timeZone:'Asia/Ho_Chi_Minh'}):'—';
  async function archive(){
    const {data,error,count}=await supabase.from(TABLE).select('id,practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition,statistics_publish_at',{count:'exact'}).order('imported_at',{ascending:false}).limit(100);
    if(error)throw error;setStored(data||[]);setArchiveCount(count??data?.length??0);
  }
  useEffect(()=>{let live=true;Promise.all([loadCatalog(items),loadRosters()]).then(async ([rows,rosterRows])=>{if(!live)return;setCatalog(rows);setRosters(rosterRows);await archive();if(live)setLoaded(true);}).catch(e=>{if(live)setMessage(e.message);});return()=>{live=false;};},[items]);
  function begin(){lock.current=true;setBusy(true);onBusy?.(true);setMessage('');}
  function end(){lock.current=false;setBusy(false);setProgress(null);onBusy?.(false);}
  async function choose(e,inspectOnly=false){
    const files=Array.from(e.target.files||[]);e.target.value='';if(!files.length||lock.current)return;
    setPreview(null);setReport(null);setShowDiagnostics(inspectOnly);begin();
    try{
      if(files.reduce((sum,f)=>sum+f.size,0)>100*1024*1024)throw Error('Tổng dung lượng CSV vượt quá 100 MB.');
      const seen=new Set(),valid=[],issues=[],warnings=[];let duplicates=0,total=0,blank=0;
      for(const file of files){
        let parsed;
        try{
          const testSource=/(sandbox|simulation|synthetic|kiem[ _-]*thu|mo[ _-]*phong)/i.test(file.name.normalize('NFD').replace(/\p{M}/gu,''));
          parsed=parseSubmissionCsv(await readImportSource(file),catalog,testSource?new Set():seen,rosters,true);
          if(testSource){
            const prior=new Map(parsed.issues.map(x=>[x.line,x.message]));
            parsed.issues=parsed.rawRows.map((_,index)=>({line:index+2,message:prior.get(index+2)||('Dòng '+(index+2)+': tên tệp xác định đây là dữ liệu kiểm thử; không nhập vào kết quả thực tế.')}));
            parsed.valid=[];parsed.duplicates=0;parsed.blank=0;
          }
        }catch(err){setReport({file:file.name,total:0,valid:0,duplicates:0,blank:0,issues:[{line:1,message:err.message}],warnings:[]});throw Error(file.name+': '+err.message);}
        issues.push(...parsed.issues);warnings.push(...parsed.warnings);
        valid.push(...parsed.valid);duplicates+=parsed.duplicates;blank+=parsed.blank;total+=parsed.total;
        if(total>MAX_ROWS)throw Error('Tối đa 200.000 dòng trong một lần import.');
      }
      setReport({file:files[0].name,total,valid:valid.length,duplicates,blank,issues,warnings});
      if(inspectOnly){setMessage('Đã kiểm tra cục bộ toàn bộ file. Chưa ghi dữ liệu; chưa kiểm tra trùng với kho trên máy chủ.');return;}
      const eligible=[];
      for(let offset=0;offset<valid.length;offset+=BATCH){
        const part=valid.slice(offset,offset+BATCH), result=await batch(part);
        const dup=new Set(result.duplicates);duplicates+=dup.size;
        part.forEach((row,j)=>{if(!dup.has(j+1))eligible.push(row);});
        setProgress({done:Math.min(offset+BATCH,valid.length),total:valid.length});
      }
      setPreview({valid:eligible,duplicates,total,blank,files:files.length});
      setMessage('Đã kiểm tra: '+eligible.length+' dòng đủ điều kiện lưu; '+issues.length+' dòng không hợp lệ (không lưu); '+duplicates+' dòng trùng.');
    }catch(err){setMessage(err.message);}finally{end();}
  }
  async function save(){
    if(lock.current||!preview?.valid.length)return;
    begin();let inserted=0,processed=0;
    const eligible=preview.valid;
    try{
      for(let offset=0;offset<eligible.length;offset+=BATCH){
        const part=eligible.slice(offset,offset+BATCH),result=await batch(part,true);
        inserted+=result.inserted;processed+=part.length;setProgress({done:processed,total:eligible.length});
      }
      setPreview(null);
      setMessage('Đã lưu '+inserted+' kết quả hợp lệ; '+(eligible.length-inserted+preview.duplicates)+' dòng trùng; '+(report?.issues.length||0)+' dòng lỗi không lưu; '+preview.blank+' dòng chưa có kết quả.');
      await archive();
    }catch(err){setMessage('Đã lưu '+inserted+' kết quả trước khi gặp lỗi: '+err.message+'. Có thể xác nhận lại; hệ thống bỏ qua dữ liệu đã lưu.');}finally{if(inserted>0)onImported?.();end();}
  }
  const groups=preview?Array.from(preview.valid.reduce((m,r)=>m.set(r.practice_id,(m.get(r.practice_id)||0)+1),new Map()),([id,count])=>({id,count})).sort((a,b)=>String(dates.get(a.id)||'').localeCompare(String(dates.get(b.id)||''))):[];
  return <section className="wd-csv-import wd-csv-calendar" aria-label={'Import Excel / CSV toàn lịch'}>
    <div className="wd-csv-head"><div><h3>{'Import Excel / CSV toàn lịch'}</h3><p>{'Nhập Excel hoặc CSV toàn lịch. Dòng lỗi chỉ xuất hiện trong báo cáo, không tạo kho chờ.'}</p></div><button type="button" disabled={busy} onClick={onClose}>Đóng</button></div>
    <p>{catalog.length} {'bài trong lịch'} · {'Tất cả khối, học kỳ và tuần'}</p>
    <input ref={inputRef} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden onChange={e=>choose(e,false)}/><input ref={diagnosticRef} type="file" accept=".xlsx,.csv,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet,text/csv" hidden onChange={e=>choose(e,true)}/>
    <div className="wd-csv-actions"><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>inputRef.current?.click()}>{'Chọn Excel / CSV'}</button><button type="button" disabled={!loaded||busy||!catalog.length} onClick={()=>diagnosticRef.current?.click()}>{'Kiểm tra file'}</button><button type="button" disabled={!loaded||busy} onClick={()=>downloadMasterXlsx().catch(e=>setMessage(e.message))}>{'Tải Excel mẫu trống'}</button><button type="button" disabled={!loaded||busy||!catalog.length||!rosters.length} onClick={()=>downloadMasterXlsx(catalog,rosters).catch(e=>setMessage(e.message))}>{'Tải Excel mẫu theo lịch học'}</button>{preview?.valid.length>0&&<button type="button" disabled={busy} onClick={save}>Xác nhận import</button>}</div>
    <p>Kết quả CSV được hiển thị với nguồn TTCM. Cột Thời điểm đưa vào thống kê (ISO 8601, có múi giờ) cho phép hẹn công bố kết quả đã hoàn thành; ngày nộp phải là ngày thực tế. Nhật ký và ảnh gốc được giữ riêng.</p>
    {progress&&<div><progress max={progress.total||1} value={progress.done}/><small>{progress.done}/{progress.total}</small></div>}
    {message&&<p role="status">{message}</p>}
    {report&&<div className="wd-csv-preview"><h4>Kết quả kiểm tra CSV · {report.file}</h4><p>Tổng: {report.total} · Hợp lệ cục bộ: {report.valid} · Dòng lỗi: {report.issues.length} · Trùng trong file: {report.duplicates} · Chưa có kết quả: {report.blank}</p>{report.warnings.map((w,i)=><p key={i} role="status">{w}</p>)}{report.issues.length>0&&<><button type="button" onClick={()=>setShowDiagnostics(v=>!v)}>{showDiagnostics?'Ẩn chi tiết':'Xem chi tiết'}</button><button type="button" onClick={()=>downloadMaster('\uFEFF'+[['Dòng','Lỗi'],...report.issues.map(x=>[x.line,x.message])].map(r=>r.map(v=>csvCell(/^[=+\-@]/.test(String(v))?"'"+v:v)).join(',')).join('\r\n'),'BRIAN_CSV_ERROR_REPORT.csv')}>Tải báo cáo lỗi CSV</button>{showDiagnostics&&<><p>Hiển thị 50 lỗi đầu tiên; báo cáo CSV chứa toàn bộ dòng lỗi. Đối chiếu tên chỉ là gợi ý, không tự động thay đổi danh tính.</p><div className="wd-csv-table"><table><thead><tr><th>Dòng</th><th>Lỗi</th></tr></thead><tbody>{report.issues.slice(0,50).map((x,i)=><tr key={i}><td>{x.line}</td><td>{x.message}</td></tr>)}</tbody></table></div></>}</>}</div>}
    {preview&&<div className="wd-csv-preview"><p>{'File: '+preview.files+' · Tổng: '+preview.total+' · Hợp lệ: '+preview.valid.length+' · Trùng: '+preview.duplicates+' · Chưa có kết quả: '+preview.blank+' · Bài: '+groups.length}</p><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Ngày công bố</th><th>Số bản ghi</th></tr></thead><tbody>{groups.map(g=><tr key={g.id}><td>{names.get(g.id)}</td><td>{formatTime(dates.get(g.id))}</td><td>{g.count}</td></tr>)}</tbody></table></div><div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Đưa vào thống kê</th><th>Điểm /10</th></tr></thead><tbody>{preview.valid.slice(0,20).map((r,j)=><tr key={j}><td>{names.get(r.practice_id)}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.statistics_publish_at?(Date.parse(r.statistics_publish_at)>Date.now()?'Chờ · ':'')+formatTime(r.statistics_publish_at):'Ngay'}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div></div>}
    <h4>Kho dữ liệu Import CSV</h4><p>{archiveCount} {'bản ghi nhập lại'} · {'Hiển thị tối đa 100 bản ghi gần nhất'}</p>
    <div className="wd-csv-table"><table><thead><tr><th>Bài luyện tập</th><th>Họ và tên</th><th>Lớp</th><th>Thời điểm gửi</th><th>Đưa vào thống kê</th><th>Điểm /10</th></tr></thead><tbody>{stored.map(r=><tr key={r.id}><td>{names.get(r.practice_id)||r.practice_id}</td><td>{r.student_name}</td><td>{r.class_code}</td><td>{formatTime(r.submitted_at)}</td><td>{r.statistics_publish_at?(Date.parse(r.statistics_publish_at)>Date.now()?'Chờ · ':'')+formatTime(r.statistics_publish_at):'Ngay'}</td><td>{r.score==null?'—':(10*r.score/r.max_score).toFixed(2)}</td></tr>)}</tbody></table></div>
  </section>;
}
