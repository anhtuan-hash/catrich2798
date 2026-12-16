import React,{useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {createWeeklyPractice,listManagedWeeklyPractices,validateWeeklyPracticeFile} from '../utils/weeklyPractice.js';
import {DAILY_IMPORT_MAX_FILES,parseDailyFilename,hasScoreBridge,classifyDailyBatch,dailySlot} from '../utils/weeklyDailyImport.js';

const LABELS={ready:'Sẵn sàng',invalid:'Không hợp lệ',duplicate:'Trùng trong đợt',exists:'Đã tồn tại',uploading:'Đang tải',success:'Thành công',failed:'Thất bại'};
export default function WeeklyDailyFastImport({onChanged,onBusy}){
 const [rows,setRows]=useState([]),[mode,setMode]=useState('scheduled'),[resultMode,setResultMode]=useState('auto'),[busy,setBusy]=useState(false),[reading,setReading]=useState(false),[message,setMessage]=useState(''),[dragging,setDragging]=useState(false);
 const fileInput=useRef(null),lock=useRef(false);
 const ready=rows.filter(r=>r.status==='ready'||r.status==='failed'),done=rows.filter(r=>r.status==='success').length;
 const excluded=rows.filter(r=>['invalid','duplicate','exists'].includes(r.status)).length;
 function setLocked(value){lock.current=value;onBusy?.(value);}
 async function prepare(input){
  if(lock.current)return;const files=Array.from(input||[]);if(!files.length)return;
  if(files.length>DAILY_IMPORT_MAX_FILES){setMessage('Chỉ được chọn tối đa 50 file mỗi lần. Hãy chia thành các đợt nhỏ hơn.');return;}
  setLocked(true);setReading(true);setMessage('');
  try{
   const parsed=await Promise.all(files.map(async(file,index)=>{
    const meta=parseDailyFilename(file.name);
    if(meta.error)return {id:index,file,error:meta.error};
    try{validateWeeklyPracticeFile(file);const html=await file.text();return {id:index,file,meta,bridge:hasScoreBridge(html)};}catch(e){return {id:index,file,meta,error:e.message};}
   }));
   const existing=await listManagedWeeklyPractices();
   setRows(classifyDailyBatch(parsed,existing));setMessage('Đã phân tích '+files.length+' file. Kiểm tra bảng trước khi tải lên.');
  }catch(e){setMessage(e?.message||'Không thể kiểm tra dữ liệu.');}
  finally{setReading(false);setLocked(false);}
 }
 const actualMode=r=>resultMode==='auto'?(r.bridge?'scored':'confirmation'):resultMode;
 async function submit(){
  if(lock.current||!ready.length)return;
  if(resultMode==='scored'&&ready.some(r=>!r.bridge)){setMessage('Có file chưa nhận diện được giao thức thu điểm. Hãy dùng chế độ tự động hoặc xác nhận hoàn thành.');return;}
  setLocked(true);setBusy(true);setMessage('');
  try{
   const {data,error}=await supabase.auth.getUser();if(error||!data?.user?.id)throw Error('Phiên đăng nhập đã hết hạn.');
   const existing=await listManagedWeeklyPractices();
   const current=classifyDailyBatch(rows,existing);setRows(current);
   const queue=current.filter(r=>r.status==='ready');
   let success=0,failed=0;
   const patch=(id,changes)=>setRows(prev=>prev.map(r=>r.id===id?{...r,...changes}:r));
   for(const row of queue){
    patch(row.id,{status:'uploading',message:'Google Drive…'});
    try{
     const {meta,file}=row;
     await createWeeklyPractice({file,currentUser:data.user,form:{title:meta.title,description:'Ngày học: '+meta.date+' · '+file.name,week_key:meta.week_key,school_year:meta.school_year,grade:meta.grade,day_index:meta.day,result_mode:actualMode(row),category:'HTML tương tác',question_count:0,duration_minutes:45,opens_at:meta.opens_at,status:mode==='draft'?'draft':'published',allow_retake:false,max_attempts:1,collect_results:true,show_answers:true,is_featured:true}});
     patch(row.id,{status:'success',message:'Đã lưu trên Google Drive'});success++;
    }catch(e){patch(row.id,{status:'failed',message:e?.message||'Tải lên thất bại'});failed++;}
   }
   setMessage('Đợt tải: '+success+' thành công, '+failed+' lỗi, '+(current.length-queue.length)+' đã bỏ qua hoặc đã xử lí.');
   window.dispatchEvent(new CustomEvent('bes-weekly-practice-updated'));await onChanged?.();
  }catch(e){setMessage(e?.message||'Không thể tải lên.');}
  finally{setBusy(false);setLocked(false);}
 }
 const disabled=busy||reading;
 return <section className="wd-import">
   <div className="wd-import-intro"><div><h3>Import nhanh · 50 file</h3><p>G10_W01_D01_2026-12-16.html</p></div><small>GOOGLE DRIVE</small></div>
   <div className={'wd-dropzone'+(dragging?' is-dragging':'')} onDragOver={e=>{e.preventDefault();if(!disabled)setDragging(true);}} onDragLeave={()=>setDragging(false)} onDrop={e=>{e.preventDefault();setDragging(false);if(!disabled)prepare(e.dataTransfer.files);}}>
    <input ref={fileInput} type="file" multiple accept=".html,.htm" hidden disabled={disabled} onChange={e=>{const files=Array.from(e.target.files||[]);e.target.value='';prepare(files);}}/>
    <button type="button" className="wd-primary" disabled={disabled} onClick={()=>fileInput.current?.click()}>{reading?'Đang nhận diện…':'Chọn tối đa 50 file HTML'}</button>
    <span>Kéo thả nhiều file từ Finder vào đây</span><small>Tự nhận diện khối, học kỳ, tuần, ngày học và lịch mở.</small>
   </div>
   <div className="wd-import-options"><label>Công bố<select disabled={disabled} value={mode} onChange={e=>setMode(e.target.value)}><option value="scheduled">Theo ngày trong tên file</option><option value="draft">Lưu bản nháp</option></select></label><label>Kiểu thu kết quả<select disabled={disabled} value={resultMode} onChange={e=>setResultMode(e.target.value)}><option value="auto">Tự nhận diện giao thức HTML</option><option value="scored">Thu điểm và câu trả lời</option><option value="confirmation">Xác nhận hoàn thành</option></select></label></div>
   {rows.length>0&&<><div className="wd-import-totals"><span>{rows.length}/50 file</span><span>{ready.length} sẵn sàng / cần thử lại</span><span>{done} thành công</span><span>{excluded} bỏ qua</span></div><progress max={rows.length} value={done}/><div className="wd-import-table"><table><thead><tr><th>File HTML</th><th>Khối</th><th>HK</th><th>Tuần</th><th>Ngày</th><th>Ngày học</th><th>Thu kết quả</th><th>Trạng thái</th></tr></thead><tbody>{rows.map(r=><tr key={r.id} data-status={r.status}><td><strong>{r.file.name}</strong>{r.meta?.warning&&<small className="wd-import-warning">{r.meta.warning}</small>}</td><td>{r.meta?.grade||'—'}</td><td>{r.meta?.term||'—'}</td><td>{r.meta?.week||'—'}</td><td>{r.meta?.day||'—'}</td><td>{r.meta?.date||'—'}</td><td>{r.meta?(actualMode(r)==='scored'?'Điểm':'Xác nhận'):'—'}{r.meta&&!r.bridge&&<small>Chưa thấy bridge</small>}</td><td><b>{LABELS[r.status]||r.status}</b>{r.message&&<small>{r.message}</small>}</td></tr>)}</tbody></table></div></>}
   {message&&<p className="wd-import-message" role="status">{message}</p>}
   <div className="wd-import-footer"><button type="button" disabled={disabled||!rows.length} onClick={()=>{setRows([]);setMessage('');}}>Xóa danh sách</button><button type="button" className="wd-primary" disabled={disabled||!ready.length} onClick={submit}>{busy?'Đang lưu lên Drive…':(mode==='draft'?'Import bản nháp':'Import và công bố')+' · '+ready.length+' file'}</button></div>
 </section>;
}
