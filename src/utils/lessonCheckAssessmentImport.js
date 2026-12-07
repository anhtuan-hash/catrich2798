// Browser-only spreadsheet import. Historical summaries are never expanded into fake sessions.
export const DETAIL_HEADERS = ['Học sinh','Mã HS','Lớp','Chuyên đề','Bài kiểm tra','Ngày kiểm tra','Điểm /10'];
export const EXCEL_DETAIL_HEADERS = ['Lớp','Họ và tên học sinh','Lần kiểm tra','Ngày kiểm tra','Giờ kiểm tra','Hoạt động kiểm tra','Chuyên đề','Điểm /10','Mã HS'];
export const EXCEL_SUMMARY_HEADERS = ['Lớp','Họ và tên học sinh','Số lần đánh giá','Điểm TB /10','Ngày gần nhất','Chuyên đề','Giờ gần nhất','Mã HS'];
const SUMMARY_HEADERS = ['Học sinh','Mã HS','Số lần đánh giá','Điểm TB /10','Chuyên đề','Lần gần nhất'];
const clean = v => String(v ?? '').trim();
const norm = v => clean(v).normalize('NFC').toLocaleLowerCase('vi');
const focuses = ['vocabulary','grammar','reading','listening','speaking','mixed','unclassified'];
const focus = v => norm(v) === 'chưa gắn' ? 'unclassified' : focuses.includes(norm(v)) ? norm(v) : '';
const minute = v => Math.floor(Date.parse(v) / 60000);

export function parseAssessmentCsv(text) {
  text = String(text).replace(/^\uFEFF/, '');
  const first = text.split(/\r?\n/, 1)[0];
  const delimiter = first.includes('\t') ? '\t' : first.includes(';') ? ';' : ',';
  const rows = []; let row = [], cell = '', quoted = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (quoted) {
      if (c === '"' && text[i+1] === '"') { cell += '"'; i++; }
      else if (c === '"') quoted = false;
      else cell += c;
    } else if (c === '"' && cell === '') quoted = true;
    else if (c === delimiter) { row.push(cell); cell = ''; }
    else if (c === '\n' || c === '\r') {
      if (c === '\r' && text[i+1] === '\n') i++;
      row.push(cell); rows.push(row); row = []; cell = '';
    } else cell += c;
  }
  if (quoted) throw new Error('CSV có dấu ngoặc kép chưa đóng.');
  if (row.length || cell) { row.push(cell); rows.push(row); }
  return rows;
}
// read-excel-file 9.3.1 (locked dependency) does not decode XML entities.
 // Decode exactly once, only for XLSX. CSV and literal entity-looking text
 // must not be decoded twice. The release round-trip test guards upgrades.
export function decodeAssessmentXlsxRows(rows) {
 const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'"};
 return rows.map(row=>row.map(value=>typeof value!=='string'?value:value.replace(/&(?:amp|lt|gt|quot|apos|#\d+|#x[0-9a-fA-F]+);/g,entity=>{
  const k=entity.slice(1,-1);
  if(k in named)return named[k];
  const cp=k.startsWith('#x')?parseInt(k.slice(2),16):Number(k.slice(1));
  return Number.isInteger(cp)&&cp>=0&&cp<=0x10ffff&&!(cp>=0xd800&&cp<=0xdfff)?String.fromCodePoint(cp):entity;
 })));
}

export async function readAssessmentSpreadsheet(file) {
  if (!file || file.size > 2 * 1024 * 1024) throw new Error('Chọn file CSV/XLSX tối đa 2 MB.');
  if (/\.csv$/i.test(file.name)) return parseAssessmentCsv(await file.text());
  if (/\.xlsx$/i.test(file.name)) {
    const { readSheet } = await import('read-excel-file/browser');
    return decodeAssessmentXlsxRows(await readSheet(file));
  }
  throw new Error('Chỉ hỗ trợ CSV và XLSX (không hỗ trợ XLS).');
}
function dateValue(value) {
  if (value instanceof Date && Number.isFinite(value.getTime())) {
    return dateValue(value.toISOString().slice(0,16).replace('T',' '));
  }
  const s = clean(value).replace(/,\s*/g,' ');
  let y,m,d,h='00',n='00';
  let a = s.match(/^(\d{1,2}):(\d{2})\s+(\d{1,2})\/(\d{1,2})\/(\d{4})$/);
  if (a) [,h,n,d,m,y] = a;
  else if ((a=s.match(/^(\d{1,2})\/(\d{1,2})\/(\d{4})(?:\s+(\d{1,2}):(\d{2}))?$/))) [,d,m,y,h='00',n='00']=a;
  else if ((a=s.match(/^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2}))?$/))) [,y,m,d,h='00',n='00']=a;
  else if (/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/.test(s) && Number.isFinite(Date.parse(s))) return new Date(s).toISOString();
  else return '';
  const p = v => String(v).padStart(2,'0');
  const local = y+'-'+p(m)+'-'+p(d)+'T'+p(h)+':'+p(n)+':00';
  const check = new Date(local+'Z');
  if (!Number.isFinite(check.getTime()) || check.toISOString().slice(0,19)!==local) return '';
  return new Date(local+'+07:00').toISOString();
}
function combinedDate(day, time) {
  let hhmm='';
  if (time instanceof Date && Number.isFinite(time.getTime())) hhmm=time.toISOString().slice(11,16);
  else if (typeof time==='number' && time>=0 && time<1) {
    const minutes=Math.floor(time*1440+0.00001);
    hhmm=String(Math.floor(minutes/60)).padStart(2,'0')+':'+String(minutes%60).padStart(2,'0');
  } else {
    const match=clean(time).match(/^(\d{1,2}):(\d{2})(?::\d{2})?$/);
    if(match) hhmm=match[1].padStart(2,'0')+':'+match[2];
  }
  if(!hhmm)return '';
  let date=day;
  if(day instanceof Date && Number.isFinite(day.getTime()))date=day.toISOString().slice(0,10);
  else if(typeof day==='number' && day>=61 && day<2958466)date=new Date(Date.UTC(1899,11,30)+Math.floor(day)*86400000).toISOString().slice(0,10);
  return dateValue(clean(date)+' '+hhmm);
}
const scoreValue = v => /^\d+(?:[.,]\d{1,2})?$/.test(clean(v)) && Number(clean(v).replace(',','.')) <= 10 ? Number(clean(v).replace(',','.')) : null;
const sameFocus = (a,b) => [...new Set(a)].sort().join('|') === [...new Set(b)].sort().join('|');

export function planAssessmentImport(rows, classes, reportResults, reportSessions, reportClass='') {
  if (!rows.length || rows.length > 10001) throw new Error('File phải có tiêu đề và tối đa 10.000 dòng dữ liệu.');
  const headers = rows[0].map(norm);
  const has = list => list.every(h=>headers.includes(norm(h)));
  const summary = has(SUMMARY_HEADERS);
  const expanded = has(EXCEL_DETAIL_HEADERS.slice(0,8));
  if (!summary && !expanded && !has(DETAIL_HEADERS)) throw new Error('Sai tiêu đề cột. Hãy tải mẫu nhập chi tiết hoặc dùng CSV tổng hợp đã xuất.');
  if (new Set(headers.filter(Boolean)).size !== headers.filter(Boolean).length) throw new Error('Tiêu đề cột bị trùng.');
  const roster = classes.filter(c=>!reportClass || c.className===reportClass).flatMap(c=>(c.students||[]).map(s=>({...s,className:c.className,grade:c.grade})));
  const output=[], groups=new Map(), seen=new Set();
  const resultRef = (r,s) => r.className===s.className && ((!!s.code && norm(r.studentCode)===norm(s.code)) || [s.ref,s.legacyRef].filter(Boolean).includes(r.studentRef));
  for (let i=1;i<rows.length;i++) {
    const row=rows[i]; if (!row.some(v=>clean(v))) continue;
    const get=h=>row[headers.indexOf(norm(h))];
    const code=clean(get('Mã HS')), name=clean(get(expanded?'Họ và tên học sinh':'Học sinh'));
    const entry={line:i+1,code,name,status:'error',message:''}; output.push(entry);
    const error=msg=>{entry.status='error';entry.message=msg;};
    if (!summary && (expanded?['Chuyên đề','Hoạt động kiểm tra','Ngày kiểm tra','Giờ kiểm tra','Điểm /10']:['Chuyên đề','Bài kiểm tra','Ngày kiểm tra','Điểm /10']).every(h=>!clean(get(h)))) {
      entry.status='skip';entry.message='Dòng mẫu chưa điền kết quả.';continue;
    }
    const matches=roster.filter(s=>(code ? norm(s.code)===norm(code) : expanded && name && norm(s.fullName)===norm(name)) && (summary || s.className===clean(get('Lớp'))));
    if (matches.length!==1) {error('Không tìm thấy học sinh duy nhất trong lớp được phân công. Kiểm tra mã HS hoặc họ tên.');continue;}
    const s=matches[0]; entry.name=s.fullName;entry.code=s.code;entry.className=s.className;
    if (name && norm(name)!==norm(s.fullName)) {error('Tên không khớp mã học sinh.');continue;}
    const score=scoreValue(get(summary?'Điểm TB /10':'Điểm /10'));
    const date=expanded?combinedDate(get('Ngày kiểm tra'),get('Giờ kiểm tra')):dateValue(get(summary?'Lần gần nhất':'Ngày kiểm tra'));
    const topics=clean(get('Chuyên đề')).split(',').map(focus);
    if (score===null || !date || topics.some(v=>!v)) {error('Điểm 0–10, ngày hợp lệ và chuyên đề chuẩn là bắt buộc.');continue;}
    entry.score=score;
    const prior=reportResults.filter(r=>resultRef(r,s));
    let title=clean(get(expanded?'Hoạt động kiểm tra':'Bài kiểm tra')), topic=topics[0];
    if (summary) {
      const summaryKey='summary|'+s.className+'|'+s.ref;
      if (seen.has(summaryKey)) {error('Học sinh xuất hiện nhiều lần trong báo cáo tổng hợp.');continue;}
      seen.add(summaryKey);
      const count=Number(get('Số lần đánh giá'));
      if (!Number.isInteger(count)||count<1) {error('Số lần đánh giá không hợp lệ.');continue;}
      const grades=prior.map(r=>r.grade10).filter(Number.isFinite);
      const average=grades.length?grades.reduce((a,b)=>a+b,0)/grades.length:null;
      const latest=Math.max(...prior.map(r=>minute(r.completedAt)));
      if (new Set(prior.map(r=>r.sessionId)).size===count && average!==null && average.toFixed(2)===score.toFixed(2) && latest===minute(date) && sameFocus(prior.map(r=>r.focusArea),topics)) {
        entry.status='skip';entry.message='Bản tổng hợp đã có trong hệ thống.';continue;
      }
      if (prior.length || count!==1 || topics.length!==1) {error('Bản tổng hợp không đủ điểm từng lần hoặc chồng lấp lịch sử; dùng mẫu chi tiết.');continue;}
      title='Nhập lịch sử từ CSV (không rõ tên bài) — '+s.code;
    } else if (!title || title.length>250 || topics.length!==1) {error('Cần tên bài và đúng một chuyên đề cho mỗi phiên.');continue;}
    if(expanded && (!Number.isInteger(Number(get('Lần kiểm tra'))) || Number(get('Lần kiểm tra'))<1)) {error('Lần kiểm tra phải là số nguyên dương.');continue;}
    const key=JSON.stringify([s.className,title,topic,minute(date)]);
    const duplicate=key+'|'+s.ref;
    if (seen.has(duplicate)) {error('Dòng học sinh trùng trong file.');continue;}
    seen.add(duplicate);
    let group=groups.get(key);
    if (!group) {
      group={entries:[],payload:{className:s.className,grade:s.grade||'',activityTitle:title,focusArea:topic,purpose:'formative',participationMode:'individual',scoringMode:'points',status:'completed',startedAt:date,completedAt:date,notes:summary?'Nhập từ báo cáo tổng hợp một lần; tên bài gốc không có trong file.':'Nhập kết quả kiểm tra từ bảng tính.',results:[]},existing:reportSessions.filter(r=>r.className===s.className && r.activityTitle===title && r.focusArea===topic && minute(r.completedAt)===minute(date))};
      groups.set(key,group);
    }
    group.entries.push(entry);
    group.payload.results.push({studentRef:s.ref,studentCode:s.code,studentName:s.fullName,grade10:score,rawResult:score+'/10'});
    entry.status='ready';entry.message='Sẵn sàng nhập';
  }
  const payloads=[];
  for (const group of groups.values()) {
    const p=group.payload;
    const existingResults=reportResults.filter(r=>r.className===p.className && r.activityTitle===p.activityTitle && r.focusArea===p.focusArea && minute(r.completedAt)===minute(p.completedAt));
    if (group.existing.length || existingResults.length) {
      const allMatch=p.results.every(s=>existingResults.some(r=>(r.studentRef===s.studentRef || (!!s.studentCode && norm(r.studentCode)===norm(s.studentCode))) && r.grade10===s.grade10));
      for (const e of group.entries) {e.status=allMatch?'skip':'error';e.message=allMatch?'Kết quả đã tồn tại.':'Phiên đã tồn tại; không ghi đè hoặc nhập trùng.';}
    } else payloads.push(p);
  }
  return {summary,entries:output,payloads};
}
