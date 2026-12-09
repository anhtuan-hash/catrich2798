// Gradebook .xlsx import: explicit worksheet and student identifier mapping.
// This module parses locally; it never sends files to a remote service.
const MAX_BYTES=2*1024*1024;
const MAX_ROWS=350;
const MAX_COLUMNS=60;
const MAX_SHEETS=12;

export function normalizeGradeMatch(value){
  return String(value??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'')
    .replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase().replace(/\s+/g,' ').trim();
}
export function normalizeGradeCode(value){
  return String(value??'').trim().toUpperCase().replace(/\s+/g,'');
}
function gradeValue(value){
  if(value==null||value==='')return null;
  const text=String(value).trim().replace(',','.');
  if(!/^\d{1,2}(?:\.\d{1,2})?$/.test(text))return null;
  const num=Number(text);
  return num>=0&&num<=10&&Number.isFinite(num)?String(num):null;
}

export function previewGradebookExcelImport({
  rows=[],students=[],columns=[],scores={},
  firstDataRow=1,studentColumn=0,scoreColumn=1,matchBy='code',
}={}){
  const errors=[], entries=[], used=new Set(), processed=new Set();
  const roster=new Map(), ambiguous=new Set();
  const visible=students.filter(s=>s?.active!==false);
  for(const student of visible){
    const key=matchBy==='name'?normalizeGradeMatch(student.fullName):normalizeGradeCode(student.code);
    if(!key)continue;
    if(roster.has(key))ambiguous.add(key);
    else roster.set(key,student);
  }
  if(!['code','name'].includes(matchBy))return {entries:[],errors:[{row:0,reason:'Chế độ ghép học sinh không hợp lệ'}],matched:0,overwrites:0};
  if(!Number.isInteger(firstDataRow)||firstDataRow<0||!Number.isInteger(studentColumn)||studentColumn<0||!Number.isInteger(scoreColumn)||scoreColumn<0)
    return {entries:[],errors:[{row:0,reason:'Vị trí cột hoặc dòng không hợp lệ'}],matched:0,overwrites:0};
  for(let index=firstDataRow;index<rows.length;index++){
    const row=Array.isArray(rows[index])?rows[index]:[];
    if(!row.some(cell=>String(cell??'').trim()))continue;
    const token=matchBy==='name'?normalizeGradeMatch(row[studentColumn]):normalizeGradeCode(row[studentColumn]);
    if(!token){errors.push({row:index+1,reason:'Thiếu mã hoặc tên học sinh'});continue;}
    if(ambiguous.has(token)){errors.push({row:index+1,reason:'Mã hoặc tên học sinh bị trùng trong lớp'});continue;}
    const student=roster.get(token);
    if(!student){errors.push({row:index+1,reason:'Không tìm thấy học sinh trùng mã hoặc tên trong lớp'});continue;}
    if(processed.has(student.id)){errors.push({row:index+1,reason:'Học sinh xuất hiện nhiều dòng trong tệp'});continue;}
    processed.add(student.id);
    for(let col=scoreColumn;col<row.length;col++){
      const raw=row[col];
      if(raw==null||String(raw).trim()==='')continue;
      const target=columns[col-scoreColumn];
      if(!target){errors.push({row:index+1,column:col+1,reason:'Số cột điểm vượt quá đợt đang mở'});continue;}
      const grade=gradeValue(raw);
      if(grade==null){errors.push({row:index+1,column:col+1,reason:'Điểm phải từ 0 đến 10, tối đa hai chữ số thập phân'});continue;}
      const prior=scores?.[student.id]?.[target.id]??'';
      const overwritten=prior!=='' && Number(prior)!==Number(grade);
      const unique=student.id+'|'+target.id;
      if(used.has(unique)){errors.push({row:index+1,column:col+1,reason:'Ô điểm bị nhập trùng'});continue;}
      used.add(unique);
      entries.push({studentId:student.id,studentName:student.fullName,columnId:target.id,columnLabel:target.label||'',value:grade,previous:prior,overwritten});
    }
  }
  return {
    entries,errors,
    matched:processed.size,
    unmatched:Math.max(0,visible.length-processed.size),
    overwrites:entries.filter(item=>item.overwritten).length,
    processedRows:rows.length-firstDataRow,
  };
}

function assertExcelFile(file){
  if(!file||!/\.xlsx$/i.test(file.name||''))throw new Error('Chỉ hỗ trợ file Excel .xlsx.');
  if(!Number.isFinite(file.size)||file.size<1||file.size>MAX_BYTES)throw new Error('File Excel phải có dung lượng từ 1 byte đến 2 MB.');
}

export async function readGradebookXlsx(file,{sheet,includeRegularSheets=false}={}){
  assertExcelFile(file);
  const readExcelFile=(await import('read-excel-file/browser')).default;
  const buffer=await file.arrayBuffer();
  // read-excel-file v9 returns all sheets with {sheet,data}.
  // The legacy getSheets option was removed in v8.
  const sheets=await readExcelFile(buffer);
  const sheetNames=(sheets||[]).map(item=>item.sheet).filter(Boolean);
  if(!sheetNames.length||sheetNames.length>MAX_SHEETS)throw new Error('File Excel không có worksheet hợp lệ hoặc vượt giới hạn 12 sheet.');
  const chosen=sheetNames.includes(sheet)?sheet:sheetNames[0];
  const rows=sheets.find(item=>item.sheet===chosen)?.data||[];
  if(rows.length>MAX_ROWS || rows.some(row=>row.length>MAX_COLUMNS))
    throw new Error('Bảng Excel vượt giới hạn 350 dòng hoặc 60 cột. Hãy chia file thành nhiều đợt.');
  const normalize=rows=>rows.map(row=>row.map(cell=>cell==null?'':cell));
  const regularSheets=includeRegularSheets&&sheetNames.some(name=>/^TX[1-4]$/.test(name))
    ?sheets.filter(item=>/^TX[1-4]$/.test(item.sheet)).map(item=>{
      if(item.data.length>MAX_ROWS||item.data.some(row=>row.length>MAX_COLUMNS))throw new Error('Sheet '+item.sheet+' vượt giới hạn kích thước.');
      return {name:item.sheet,rows:normalize(item.data)};
    }):null;
  return {sheetNames,selectedSheet:chosen,rows:normalize(rows),regularSheets,fileName:file.name};
}

/** Round-trip template: exact workspace/subject/semester/component binding.
 *  Student and column IDs are stable even when the teacher sorts the roster. */
const QUICK_MAX=20;
const isQuickRegular=scope=>/^regular-[0-3]$/.test(scope.view);
function quickTemplateColumns(scope,columns){
  if(!isQuickRegular(scope))return columns;
  return Array.from({length:QUICK_MAX},(_,i)=>columns[i]||{id:'NEW:'+ (i+1),label:'Lần '+(i+1)});
}
export function quickGradeTemplateRows({scope,students,columns}){
  columns=quickTemplateColumns(scope,columns);
  return [
    ['AUGUSTVERSE SCORE TEMPLATE V1',scope.workspaceId,scope.subjectKey,scope.semesterId,scope.view,scope.className,scope.subjectName],
    ['ID cột (không sửa)','','','',...columns.map(c=>String(c.id))],
    ['STT','Mã học sinh','Họ và tên','ID học sinh (không sửa)',...columns.map(c=>c.label)],
    ...students.map((s,i)=>[i+1,String(s.code||''),s.fullName||'',String(s.id),...columns.map(()=> '')]),
  ];
}
export async function downloadQuickGradeTemplate(context){
  if(!context.students.length||!context.columns.length)throw new Error('Chưa có học sinh hoặc cột điểm.');
  if(context.students.length>347||(!isQuickRegular(context.scope)&&context.columns.length>56))throw new Error('Mẫu vượt giới hạn 347 học sinh hoặc 56 cột điểm.');
  const {downloadXlsx,xlsxCell}=await import('./xlsxExport.js');
  const raw=quickGradeTemplateRows(context);
  return downloadXlsx({creator:'AUGUSTVERSE',fileName:'Mau-nhap-diem-'+context.scope.className+'-'+context.scope.semesterId+'-'+context.scope.view+'.xlsx',sheets:[{
    name:'Nhập điểm',rows:raw.map((row,i)=>row.map((v,j)=>xlsxCell(v,i===2?'header':i<2?'metaLabel':j>=4?'number':'text',typeof v==='number'?'number':'text'))),
    columnWidths:[8,19,32,35,...quickTemplateColumns(context.scope,context.columns).map(()=>15)],freezeRows:3,
  },{name:'Hướng dẫn',rows:[['Chỉ điền các ô điểm từ cột E.'],['Điểm từ 0 đến 10, tối đa hai chữ số thập phân.'],['Ô trống không xóa điểm hiện có.'],['Không sửa ba dòng đầu, mã định danh học sinh hoặc cột điểm.'],['Đợt thường xuyên: tối đa 20 cột mỗi lần nhập. Cột NEW có điểm sẽ được tạo khi xác nhận.'],['Import vào đúng lớp, môn, học kỳ và thành phần điểm.'],['Kiểm tra kết quả rồi bấm Lưu điểm trên website.']],columnWidths:[60]}]});
}
export function previewQuickGradeTemplate({rows,scope,students,columns,scores}){
  const fail=reason=>({entries:[],errors:[{row:0,reason}],matched:0,overwrites:0});
  const metadata=rows?.[0]||[];
  if(metadata[0]!=='AUGUSTVERSE SCORE TEMPLATE V1')return fail('Không đúng file mẫu. Hãy tải mẫu từ thanh công cụ.');
  if([scope.workspaceId,scope.subjectKey,scope.semesterId,scope.view].some((v,i)=>String(metadata[i+1]??'')!==String(v??'')))return fail('File thuộc lớp, môn, học kỳ hoặc thành phần điểm khác.');
  const idRow=rows[1]||[], header=rows[2]||[];
  const nonempty=v=>String(v??'').trim()!=='';
  const width=Math.max(0,...[idRow,header,...rows.slice(3)].map(row=>{
    let end=row.length;while(end>4&&!nonempty(row[end-1]))end--;
    return end-4;
  }));
  const regular=isQuickRegular(scope);
  if(width<1||width>(regular?QUICK_MAX:columns.length))return fail('Số cột điểm không hợp lệ. Tối đa '+(regular?QUICK_MAX:columns.length)+' cột mỗi lần nhập.');
  const targets=[],newColumns=[];
  for(let i=0;i<width;i++){
    const id=String(idRow[i+4]??'').trim(), label=String(header[i+4]??'').trim();
    if(columns[i]){
      if(id!==String(columns[i].id))return fail('Cột điểm đã thay đổi hoặc bị sắp xếp lại. Hãy tải mẫu mới.');
      targets.push(columns[i]);
    }else{
      if(!regular||(id!==''&&id!=='NEW:'+(i+1))||label!=='Lần '+(i+1))return fail('Cột điểm mới không hợp lệ. Hãy tải mẫu mới.');
      const col={id:'NEW:'+(i+1),label};
      targets.push(col);newColumns.push(col);
    }
  }
  if(!regular&&width!==columns.length)return fail('Cột điểm đã thay đổi. Hãy tải mẫu mới.');
  if(rows[2]?.[3]!=='ID học sinh (không sửa)')return fail('Thiếu cột định danh học sinh.');
  // Reuse strict numeric validation, never interpret shorthand (e.g. 96).
  const result=previewGradebookExcelImport({rows,students:students.map(s=>({...s,code:String(s.id)})),columns:targets,scores,firstDataRow:3,studentColumn:3,scoreColumn:4,matchBy:'code'});
  const lastNew=newColumns.reduce((last,col,i)=>result.entries.some(entry=>entry.columnId===col.id)?i:last,-1);
  return {...result,newColumns:newColumns.slice(0,lastNew+1)};
}

/** Four regular rounds, independently scope-bound and validated before any draft mutation. */
export function allRegularTemplateSheets({scope,students,rounds}){
  return Array.from({length:4},(_,i)=>({
    name:'TX'+(i+1),
    rows:quickGradeTemplateRows({scope:{...scope,view:'regular-'+i},students,columns:rounds[i].columns})
  }));
}
export async function downloadAllRegularTemplate(context){
  if(!context.students.length||context.students.length>347||context.rounds?.length!==4)throw new Error('Không thể tạo mẫu bốn đợt điểm cho lớp này.');
  const {downloadXlsx,xlsxCell}=await import('./xlsxExport.js');
  return downloadXlsx({creator:'AUGUSTVERSE',fileName:'Mau-nhap-diem-'+context.scope.className+'-'+context.scope.semesterId+'-TX1-TX4.xlsx',sheets:[
    ...allRegularTemplateSheets(context).map(sheet=>({
      name:sheet.name,rows:sheet.rows.map((row,i)=>row.map((v,j)=>xlsxCell(v,i===2?'header':i<2?'metaLabel':j>=4?'number':'text',typeof v==='number'?'number':'text'))),
      columnWidths:[8,19,32,35,...Array(20).fill(15)],freezeRows:3
    })),
    {name:'Hướng dẫn',rows:[['Điền điểm vào bốn sheet TX1, TX2, TX3, TX4 (mỗi sheet tối đa 20 cột).'],['Giữ nguyên tên sheet, ba dòng đầu và ID.'],['Ô trống không xóa điểm cũ; chỉ tạo cột mới khi cần.'],['Điểm từ 0 đến 10, tối đa hai chữ số thập phân.'],['Import một lần và bấm Lưu điểm sau khi kiểm tra.']],columnWidths:[80]}
  ]});
}
export function previewAllRegularTemplate({sheets,scope,students,rounds}){
  const fail=reason=>({entries:[],errors:[{row:0,reason}],matched:0,overwrites:0,newColumns:[],rounds:[]});
  if(rounds?.length!==4||sheets?.length!==4||new Set(sheets.map(s=>s.name)).size!==4)return fail('File cần đủ bốn sheet TX1, TX2, TX3, TX4.');
  const results=[];
  for(let i=0;i<4;i++){
    const name='TX'+(i+1),sheet=sheets.find(s=>s.name===name);
    if(!sheet)return fail('Thiếu sheet '+name);
    const preview=previewQuickGradeTemplate({rows:sheet.rows,scope:{...scope,view:'regular-'+i},students,columns:rounds[i].columns,scores:rounds[i].scores});
    results.push({...preview,name,roundIndex:i,entries:preview.entries.map(entry=>({...entry,roundIndex:i})),newColumns:(preview.newColumns||[]).map(col=>({...col,roundIndex:i})),errors:preview.errors.map(error=>({...error,reason:name+': '+error.reason}))});
  }
  const errors=results.flatMap(r=>r.errors),entries=results.flatMap(r=>r.entries);
  return {entries,errors,matched:new Set(entries.map(e=>e.studentId)).size,overwrites:entries.filter(e=>e.overwritten).length,newColumns:results.flatMap(r=>r.newColumns),rounds:results};
}
/** Atomic in-memory patch. Never mutate original rounds on validation failure. */
export function applyAllRegularImport(rounds,entries,newColumns,studentIds,makeColumn){
  if(rounds.length!==4)return null;
  const valid=new Set(studentIds);
  const next=rounds.map((round,i)=>{
    const additions=newColumns.filter(col=>col.roundIndex===i);
    if(additions.length&&(round.columns.length+additions.length>20||additions.some((col,j)=>col.id!=='NEW:'+(round.columns.length+j+1))))return null;
    const columns=round.columns.slice(),scores={...round.scores},ids=new Map(columns.map(col=>[col.id,col.id]));
    for(const col of additions){const created=makeColumn(columns.length+1,col.label);columns.push(created);ids.set(col.id,created.id);}
    for(const entry of entries.filter(entry=>entry.roundIndex===i)){
      const id=ids.get(entry.columnId);
      if(!id||!valid.has(entry.studentId)||gradeValue(entry.value)==null)return null;
      scores[entry.studentId]={...scores[entry.studentId],[id]:entry.value};
    }
    return {...round,columns,scores};
  });
  if(next.some(round=>!round)||entries.some(e=>!Number.isInteger(e.roundIndex)||e.roundIndex<0||e.roundIndex>3)||newColumns.some(e=>!Number.isInteger(e.roundIndex)||e.roundIndex<0||e.roundIndex>3))return null;
  return next;
}
