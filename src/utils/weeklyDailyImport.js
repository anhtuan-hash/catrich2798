// No application-level file-count cap; bound concurrent file reads instead.
export async function inspectDailyFiles(files,inspect,onProgress=()=>{}){
 const input=Array.from(files||[]),results=[];
 for(let offset=0;offset<input.length;offset+=4){
  const chunk=input.slice(offset,offset+4);
  results.push(...await Promise.all(chunk.map((file,i)=>inspect(file,offset+i))));
  onProgress(results.length,input.length);
 }
 return results;
}
export function parseDailyFilename(name){
 const raw=String(name||'').trim();
 const match=/^G(10|11|12)[_-]W(\d{1,2})[_-]D(\d{1,2})[_-](\d{4}-\d{2}-\d{2})\.html?$/i.exec(raw);
 if(!match)return {error:'Tên file không đúng mẫu G10_W01_D01_2026-12-16.html'};
 const [,grade,w,d,date]=match,week=Number(w),day=Number(d);
 if(week<1||week>21||day<1||day>5)return {error:'Tuần phải từ 01–21; ngày phải từ 01–05.'};
 const dt=new Date(date+'T00:00:00Z');
 if(!Number.isFinite(dt.getTime())||dt.toISOString().slice(0,10)!==date)return {error:'Ngày tháng không hợp lệ.'};
 if(date<'2026-07-20'||date>'2027-06-30')return {error:'Ngày ngoài niên khóa 2026–2027.'};
 const term=date<'2026-12-14'?1:2;
 const pad=n=>String(n).padStart(2,'0');
 const start=term===1?'2026-07-20':week<=7?'2026-12-14':'2027-02-15';
 const monday=new Date(start+'T00:00:00Z');
 monday.setUTCDate(monday.getUTCDate()+7*(week-(term===2&&week>7?8:1)));
 const end=new Date(monday);end.setUTCDate(end.getUTCDate()+6);
 const warning=date<monday.toISOString().slice(0,10)||date>end.toISOString().slice(0,10)?'Ngày không nằm trong lịch tuần của hệ thống. Vẫn giữ nguyên metadata từ tên file.':'';
 return {grade,term,week,day,date,school_year:'2026-2027',week_key:'SY26-HK'+term+'-W'+pad(week),title:'Term '+term+' | Grade '+grade+' | Week '+pad(week)+' | Day '+pad(day),opens_at:new Date(date+'T00:00:00+07:00').toISOString(),warning};
}

export function dailySlot(meta){return [meta.school_year,meta.week_key,String(meta.grade),Number(meta.day??meta.day_index)].join('|');}

export function hasScoreBridge(html){return /\bBrianWeeklyPractice\s*(?:\?\.)?\s*\.\s*complete\s*\(|\bBrianWeeklyPractice\s*\?\.\s*complete\s*\(|\bBrianWeeklyPractice\s*\[\s*['"]complete['"]\s*\]\s*\(/.test(String(html||''));}

export function classifyDailyBatch(rows,existing=[]){
 const counts=new Map(),slots=new Set(existing.filter(x=>x.day_index!=null).map(dailySlot));
 for(const row of rows)if(row.meta&&!row.error)counts.set(dailySlot(row.meta),(counts.get(dailySlot(row.meta))||0)+1);
 return rows.map(row=>row.status==='success'?row:row.error||!row.meta?{...row,status:'invalid',message:row.error||'Metadata không hợp lệ.'}:counts.get(dailySlot(row.meta))>1?{...row,status:'duplicate',message:'Trùng khối, tuần và ngày trong đợt chọn.'}:slots.has(dailySlot(row.meta))?{...row,status:'exists',message:'Đã có bài ở vị trí này; không ghi đè.'}:{...row,status:'ready',message:''});
}
