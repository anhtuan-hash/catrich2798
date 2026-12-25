// Read-only adapter for the official VietSchool timetable service published
// by PEK's iframe. Fixed school and methods; no arbitrary upstream URL,
// code evaluation or student lookup.
export const FRAME='https://cm.pek.edu.vn/vi/thoikhoabieu/main/frame/3/';
const SCHOOL='001063d2-0000-0000-0000-000000000000';
export const DIRECT_ENDPOINT='https://vietschool.vn/Home/Invoke';
const CONTROLLER='VietSchool.vn.Controllers.ThoiKhoaBieuController';
const METHODS=new Set(['loadTKB','LoadGV','LoadDSLop','loadTKBGV','loadTKBHS']);
const bad=()=>{throw new Error('Dữ liệu nguồn PEK không đúng cấu trúc đã kiểm chứng.');};
const boundedId=v=>/^\d{1,9}$/.test(String(v));
const sleep=ms=>new Promise(resolve=>setTimeout(resolve,ms));
export class PekSourceError extends Error {
  constructor(stage,reason,detail=''){
    super('PEK '+stage+': '+reason);
    this.name='PekSourceError';this.stage=stage;this.reason=reason;this.detail=detail;
  }
}
// Only allow short, fixed diagnostic labels; never log response bodies, URLs,
// credentials, rosters, or user IDs.
const stageOf=method=>({loadTKB:'weeks',LoadGV:'teachers',LoadDSLop:'classes',loadTKBGV:'teacher-grid',loadTKBHS:'class-grid'}[method]||'source');
const formatError=(stage,error)=>error instanceof PekSourceError?error:new PekSourceError(stage,'format');
const safeNetworkCode=error=>{
  const candidates=[error?.cause?.code,error?.code,error?.name,...(Array.isArray(error?.cause?.errors)?error.cause.errors.map(e=>e?.code):[])];
  return candidates.find(c=>typeof c==='string'&&/^(?:[A-Z][A-Z0-9_]{1,45}|TimeoutError|AbortError|TypeError)$/.test(c))||'NETWORK';
};
export const pekErrorCode=e=>e instanceof PekSourceError?['PEK',e.stage,e.reason,e.detail].filter(Boolean).join('-').toUpperCase():'PEK-UNEXPECTED';

// The upstream protocol uses LZ dictionary compression with 15-bit UTF-16
// output and least-significant-bit-first codes. Implemented
// here only for the known, bounded timetable parameter strings.
export function compressParameter(args){
  if(!args.every(a=>typeof a==='string'&&/^[\da-f-]+$/i.test(a)))bad();
  const input="{Type:'Array',ValueType:'Object',Data:["+args.map(a=>"'"+a+"'").join(',')+"]}";
  const dict=new Map(),pending=new Set();let next=3,width=2,remain=2,word='',bits=0,value=0,out='';
  function bit(b){value=(value<<1)|b;if(++bits===15){out+=String.fromCharCode(value+32);value=0;bits=0;}}
  function code(n,size){for(let i=0;i<size;i++){bit(n&1);n>>>=1;}}
  function grow(){if(--remain===0){remain=2**width;width++;}}
  function emit(w){
    if(pending.has(w)){const c=w.charCodeAt(0);code(c<256?0:1,width);code(c,c<256?8:16);pending.delete(w);grow();}
    else code(dict.get(w),width);
    grow();
  }
  for(const c of input){
    if(!dict.has(c)){dict.set(c,next++);pending.add(c);}
    if(dict.has(word+c)){word+=c;continue;}
    if(word)emit(word);dict.set(word+c,next++);word=c;
  }
  if(word)emit(word);code(2,width);do{bit(0);}while(bits!==0);
  return out;
}
// The legacy response is a data literal, not strict JSON (single quotes,
// unquoted keys, trailing commas and omitted array cells). Parse data only.
export function parseLiteral(source){
  if(typeof source!=='string'||source.length>2_000_000)bad();
  let i=0,nodes=0;const ws=()=>{while(/\s/.test(source[i]||'')&&i<source.length)i++;};
  function string(){const q=source[i++];let s='';while(i<source.length){
    const c=source[i++];if(c===q)return s;if(c!=='\\'){s+=c;continue;}
    const e=source[i++];const simple={n:'\n',r:'\r',t:'\t',b:'\b',f:'\f',v:'\v',"\\":"\\","'":"'","\"":"\"","/":"/"};
    if(Object.hasOwn(simple,e)){s+=simple[e];continue;}
    if(e==='x'||e==='u'){const count=e==='x'?2:4,h=source.slice(i,i+count);if(h.length!==count||!/^[0-9a-f]+$/i.test(h))bad();s+=String.fromCharCode(parseInt(h,16));i+=count;continue;}bad();
  }bad();}
  function value(depth=0){
    ws();if(depth>30||++nodes>100000)bad();const c=source[i];
    if(c==="'"||c==='"')return string();
    if(c==='['){i++;const a=[];ws();while(source[i]!==']'){
      if(i>=source.length)bad();if(source[i]===','){a.push(null);i++;ws();continue;}
      a.push(value(depth+1));ws();if(source[i]===']')break;if(source[i++]!==',')bad();ws();}
      i++;return a;
    }
    if(c==='{'){i++;const obj=Object.create(null);ws();while(source[i]!=='}'){
      if(i>=source.length)bad();let k;if(source[i]==="'"||source[i]==='"')k=string();else{const m=/^[A-Za-z_$][\w$]*/.exec(source.slice(i));if(!m)bad();k=m[0];i+=k.length;}
      ws();if(source[i++]!==':'||['__proto__','prototype','constructor'].includes(k)||Object.hasOwn(obj,k))bad();obj[k]=value(depth+1);ws();if(source[i]==='}')break;if(source[i++]!==',')bad();ws();}
      i++;return obj;
    }
    const m=/^(?:true|false|null|-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?)/.exec(source.slice(i));if(!m)bad();i+=m[0].length;return JSON.parse(m[0]);
  }
  const result=value();ws();if(i!==source.length)bad();return result;
}
export function parseResult(raw){
  const v=parseLiteral(raw);if(v?.Type!=='ServiceResult'||v.Error||!v.Data)bad();
  if(v.Data.Type==='String'&&typeof v.Data.Data==='string')return v.Data.Data.replace(/\\r\\n/g,'');
  if(v.Data.Type!=='DataTable'||!Array.isArray(v.Data.Data?.Columns)||!Array.isArray(v.Data.Data?.Rows))bad();
  const cols=v.Data.Data.Columns.map(c=>c.Name);
  if(new Set(cols).size!==cols.length||cols.some(c=>typeof c!=='string'))bad();
  return v.Data.Data.Rows.map(r=>{if(!Array.isArray(r)||r.length!==cols.length)bad();return Object.fromEntries(cols.map((k,j)=>[k,r[j]]));});
}
export function parseFrame(html){
  const m=/window\.VSTKB\s*=\s*(\{[^\n]*\});/.exec(html);if(!m)bad();
  const cfg=JSON.parse(m[1]),url=new URL(cfg.sourcePageUrl);
  const expected=new RegExp('^/thoikhoabieu/tracuuthoikhoabieu/'+SCHOOL+'/(\\d{1,9})/?$');
  const match=expected.exec(url.pathname);
  if(url.origin!=='https://vietschool.vn'||url.search||url.hash||!match||cfg.proxyBase!=='/vi/thoikhoabieu/main/proxy/')bad();
  const token=Buffer.from(JSON.stringify({u:'https://vietschool.vn/Home/Invoke',r:url.href})).toString('hex');
  return {school:SCHOOL,weekId:match[1],endpoint:'https://cm.pek.edu.vn/vi/thoikhoabieu/main/proxy/'+token+'/'};
}
async function requestText(url,options={},fetcher=fetch,stage='frame'){
  for(let attempt=0;attempt<2;attempt++){
    let response,raw;
    try{
      response=await fetcher(url,{...options,redirect:'manual',cache:'no-store',signal:AbortSignal.timeout(25000)});
      if(response.ok)raw=await response.text();
    }catch(error){
      const code=safeNetworkCode(error);
      // Do not repeat TLS certificate failures, intentional denials, or other
      // permanent errors. The school endpoint is read-only.
      const transient=/^(?:ETIMEDOUT|ECONNRESET|ECONNREFUSED|EAI_AGAIN|UND_ERR_(?:CONNECT_TIMEOUT|HEADERS_TIMEOUT|BODY_TIMEOUT|SOCKET)|TimeoutError|AbortError)$/i.test(code);
      if(attempt===0&&transient){await sleep(750);continue;}
      throw new PekSourceError(stage,'network',code);
    }
    if(!response.ok){
      if(attempt===0&&[502,503,504].includes(response.status)){await sleep(750);continue;}
      throw new PekSourceError(stage,'http',String(response.status));
    }
    if(typeof raw!=='string'||raw.length>2_000_000)throw new PekSourceError(stage,'format');
    return raw;
  }
}
export async function invoke(frame,method,args,fetcher=fetch){
  if(!METHODS.has(method))bad();
  const stage=stageOf(method);
  const raw=await requestText(frame.endpoint,{method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest','Referer':frame.endpoint===DIRECT_ENDPOINT?'https://vietschool.vn/':FRAME},body:new URLSearchParams({className:CONTROLLER,functionName:method,parameter:compressParameter(args)})},fetcher,stage);
  try{return parseResult(raw);}catch(error){throw formatError(stage,error);}
}
function roster(rows,kind,idField,nameField){
  if(!Array.isArray(rows)||!rows.length||rows.length>500)bad();
  const seen=new Set();
  return rows.map(row=>{
    const id=String(row[idField]),name=typeof row[nameField]==='string'?row[nameField].trim():'';
    if(!boundedId(id)||id==='0'||!name||name.length>250||seen.has(id))bad();seen.add(id);return {kind,id,name};
  });
}
export function latestPublishedWeek(rows,defaultId){
  if(!Array.isArray(rows)||!rows.length)bad();
  const candidates=rows.filter(w=>w.congbows===true&&boundedId(w.TKBID)&&typeof w.DisplayValue==='string'&&w.DisplayValue.trim()).map(w=>{
    const m=/^(\d{1,2})-(\d{1,2})-(\d{4})$/.exec(w.NgayApDung||'');if(!m)bad();
    const d=new Date(Date.UTC(+m[3],+m[2]-1,+m[1]));if(d.getUTCDate()!==+m[1]||d.getUTCMonth()!==+m[2]-1)bad();
    return {w,time:d.getTime()};
  }).sort((a,b)=>b.time-a.time);
  if(!candidates.length)bad();
  // Preserve the official selected version if multiple versions have the same effective date.
  return (candidates.find(c=>c.time===candidates[0].time&&String(c.w.TKBID)===defaultId)||candidates[0]).w;
}
export async function getCatalog(fetcher=fetch){
  // PEK publishes this official VietSchool school/controller through an iframe.
  // The school's web proxy is a presentation layer, not the data source.
  // Read the provider directly using the exact verified public service and
  // school ID. This also avoids depending on an old week in the iframe URL.
  const frame={school:SCHOOL,weekId:null,endpoint:DIRECT_ENDPOINT};
  // Read the published dropdown every time. Use effective dates, not IDs.
  const weeks=await invoke(frame,'loadTKB',[frame.school],fetcher);let selected;
  try{selected=latestPublishedWeek(weeks,frame.weekId);}catch(error){throw formatError('weeks',error);}
  const weekId=String(selected.TKBID);
  const teachers=await invoke(frame,'LoadGV',[frame.school,weekId],fetcher);
  await sleep(350);
  const classes=await invoke(frame,'LoadDSLop',[frame.school,weekId],fetcher);
  let entities;
  try{entities=[...roster(teachers,'teacher','TeacherID','TenNguoiDung'),...roster(classes,'class','LopID','TenLop')];}catch(error){throw formatError('roster',error);}
  if(entities.length>500)bad();
  return {frame,week:{id:weekId,name:selected.DisplayValue.trim()},entities};
}
const named={amp:'&',lt:'<',gt:'>',quot:'"',apos:"'",nbsp:'\u00a0'};
function htmlText(s){
  return s.replace(/<[^>]*>/g,'').replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi,(_,e)=>{
    if(e[0]==='#'){const n=e[1].toLowerCase()==='x'?parseInt(e.slice(2),16):parseInt(e.slice(1),10);if(!Number.isInteger(n)||n>0x10ffff||n<0)bad();return String.fromCodePoint(n);}
    if(!Object.hasOwn(named,e))bad();return named[e];
  }).trim();
}
export function parseGrid(markup,kind){
  if(typeof markup!=='string'||markup.length>150000)bad();
  const tableId=kind==='teacher'?'printTable':'printTableHS';
  const match=new RegExp("<table\\b[^>]*\\bid\\s*=\\s*(['\"])"+tableId+"\\1[^>]*>([\\s\\S]*?)</table\\s*>",'i').exec(markup);
  if(!match)bad();
  const rows=[...match[2].matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr\s*>/gi)];
  const grid=[];
  for(let row=0;row<rows.length;row++){
    grid[row]??=[];let col=0;
    for(const cell of rows[row][1].matchAll(/<(td|th)\b([^>]*)>([\s\S]*?)<\/\1\s*>/gi)){
      while(grid[row][col]!==undefined)col++;
      const span=attr=>{const m=new RegExp('\\b'+attr+'\\s*=\\s*[\'" ]?(\\d+)','i').exec(cell[2]);const n=m?Number(m[1]):1;if(n<1||n>10)bad();return n;};
      const rs=span('rowspan'),cs=span('colspan'),v=htmlText(cell[3]);
      for(let a=0;a<rs;a++){grid[row+a]??=[];for(let b=0;b<cs;b++){if(grid[row+a][col+b]!==undefined)bad();grid[row+a][col+b]=v;}}
      col+=cs;
    }
  }
  const expected=['Buổi','Tiết','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7'];
  if(rows.length!==11||grid.length!==11||grid.some(r=>r.length!==8||Array.from(r).some(v=>typeof v!=='string'))||expected.some((v,i)=>grid[0][i]!==v))bad();
  for(let i=1;i<=10;i++)if(grid[i][0]!== (i<=5?'S':'C')||grid[i][1]!==String((i-1)%5+1))bad();
  return grid;
}
export async function getBatch(catalog,offset,fetcher=fetch){
  const size=catalog.batchSize??2;
  if(![2,4].includes(size)||!Number.isInteger(offset)||offset<0||offset>=catalog.entities.length||offset%size!==0)bad();
  const pair=catalog.entities.slice(offset,offset+size);
  const records=[];
  // At most one upstream request at any instant within a batch.
  for(let i=0;i<pair.length;i++){
    const e=pair[i];if(i)await sleep(500);
    const method=e.kind==='teacher'?'loadTKBGV':'loadTKBHS';
    const raw=await invoke(catalog.frame,method,[e.id,catalog.week.id,catalog.frame.school],fetcher);let grid;
    try{grid=parseGrid(raw,e.kind);}catch(error){throw formatError(stageOf(method),error);}
    records.push(...grid.slice(1).flatMap(row=>row.slice(2).map((raw,j)=>({kind:e.kind,entityId:e.id,entityName:e.name,weekId:catalog.week.id,weekLabel:catalog.week.name,day:j+2,session:row[0],period:Number(row[1]),raw,empty:raw===''||raw==='-'}))));
  }
  return records;
}
