import { createHash } from 'node:crypto';
import LZString from 'lz-string';
import { load } from 'cheerio';

export const SCHOOL_PAGE = 'https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3';
const ORIGIN = 'https://cm.pek.edu.vn';
const CONTROLLER = 'VietSchool.vn.Controllers.ThoiKhoaBieuController';
const METHODS = new Set(['loadTKB','LoadGV','LoadDSLop','LoadTo','loadTKBGV']);
const assert = (condition, message) => { if (!condition) throw new Error(message); };
const clean = value => String(value ?? '').replace(/\s+/g,' ').trim();

// Parse the widget's legacy data literal, never execute remote JavaScript.
// Accept only primitive values, arrays, and plain object keys; allow array holes.
export function parseLiteral(input) {
  assert(typeof input === 'string' && input.length < 2_000_000, 'Invalid source response size');
  let pos = 0;
  const ws = () => { while (/\s/.test(input[pos] || '') && pos < input.length) pos++; };
  const expect = token => { ws(); assert(input[pos] === token, 'Invalid source literal'); pos++; };
  function readString() {
    const quote = input[pos++]; let out = '';
    while (pos < input.length) {
      const c = input[pos++];
      if (c === quote) return out;
      if (c !== '\\') { out += c; continue; }
      const esc = input[pos++];
      if (esc === 'u') {
        const hex = input.slice(pos,pos+4); assert(/^[0-9a-f]{4}$/i.test(hex),'Invalid unicode'); out += String.fromCharCode(parseInt(hex,16)); pos += 4;
      } else {
        const escapes = {n:'\n',r:'\r',t:'\t',b:'\b',f:'\f','\\':'\\',"'":"'",'"':'"','/':'/'};
        assert(Object.hasOwn(escapes,esc),'Invalid source escape'); out += escapes[esc];
      }
    }
    throw new Error('Unterminated source string');
  }
  function value(depth=0) {
    assert(depth < 30,'Source literal too deep'); ws(); const c=input[pos];
    if (c === "'" || c === '"') return readString();
    if (c === '[') {
      pos++; const items=[]; ws();
      while (input[pos] !== ']') {
        assert(pos < input.length,'Invalid array');
        if (input[pos] === ',') { items.push(null); pos++; ws(); continue; }
        items.push(value(depth+1)); ws(); if (input[pos] === ']') break; expect(','); ws();
      }
      expect(']'); return items;
    }
    if (c === '{') {
      pos++; const obj=Object.create(null); ws();
      while (input[pos] !== '}') {
        assert(pos < input.length,'Invalid object');
        let key;
        if (input[pos] === "'" || input[pos] === '"') key=readString();
        else { const m=input.slice(pos).match(/^[A-Za-z_$][\w$]*/); assert(m,'Invalid key'); key=m[0]; pos+=key.length; }
        assert(!['__proto__','constructor','prototype'].includes(key) && !Object.hasOwn(obj,key),'Unsafe source key');
        expect(':'); obj[key]=value(depth+1); ws(); if(input[pos] === '}') break; expect(','); ws();
      }
      expect('}'); return obj;
    }
    const match=input.slice(pos).match(/^(?:-?\d+(?:\.\d+)?(?:[eE][+-]?\d+)?|true|false|null)(?![\w$])/);
    assert(match,'Unexpected source token'); pos+=match[0].length;
    return JSON.parse(match[0]);
  }
  const result=value(); ws(); assert(pos===input.length,'Trailing source content'); return result;
}

export function decodeResult(text) {
  const data=parseLiteral(text);
  assert(data.Type==='ServiceResult' && !data.Error,'School source returned an error');
  if (data.Data?.Type==='String') return data.Data.Data;
  assert(data.Data?.Type==='DataTable','Unexpected source data type');
  const { Columns, Rows }=data.Data.Data;
  assert(Array.isArray(Columns)&&Array.isArray(Rows),'Invalid source table');
  return Rows.map(row=>Object.fromEntries(Columns.map((col,i)=>[col.Name,row[i]??null])));
}
export function sourceDate(value) {
  const m=String(value).match(/^(\d{2})-(\d{2})-(\d{4})$/);
  assert(m,'Invalid effective date'); const day=`${m[3]}-${m[2]}-${m[1]}`;
  assert(new Date(day+'T00:00:00Z').toISOString().slice(0,10)===day,'Invalid effective date'); return day;
}
export const schoolToday = (now=new Date()) => new Intl.DateTimeFormat('en-CA',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'2-digit',day:'2-digit'}).format(now);

export function parseTeacherTable(markup, teacher) {
  const $=load(markup), table=$('table#printTable');
  assert(table.length===1,'Expected exactly one teacher timetable');
  const rows=table.find('tr').toArray();
  assert(rows.length===11,'Unexpected teacher timetable rows');
  const hdr=$(rows[0]).children('th').map((_,el)=>clean($(el).text())).get();
  assert(JSON.stringify(hdr)===JSON.stringify(['Buổi','Tiết','Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7']),'Unexpected teacher timetable headers');
  const slots=[];
  for (let i=0;i<10;i++) {
    const cells=$(rows[i+1]).children('td').toArray();
    const shift=i<5?'S':'C', period=i%5+1;
    if (period===1) { assert(cells.length===8 && clean($(cells.shift()).text())===shift,'Unexpected session label'); }
    assert(cells.length===7&&clean($(cells.shift()).text())===String(period),'Unexpected period');
    cells.forEach((cell,dayIndex)=>{
      const label=clean($(cell).text());
      if (!label||label==='-') return;
      const m=label.match(/^(.+?)\s+-\s+(.+)$/);
      assert(m,'Unrecognized lesson cell');
      slots.push({teacherId:teacher.id,className:m[1],subject:m[2],day:dayIndex+2,shift,period});
    });
  }
  return slots;
}
const defaultFetch=async(url,init={})=>{
  const response=await fetch(url,{...init,redirect:'error',signal:AbortSignal.timeout(18000)});
  if(!response.ok){
    const stage=url===SCHOOL_PAGE?'school-page':url.startsWith(ORIGIN+'/vi/thoikhoabieu/main/frame/')?'school-frame':'school-lookup';
    throw Object.assign(new Error(`School HTTP ${response.status} (${stage})`),{sourceStatus:response.status,sourceStage:stage});
  }
  const length=Number(response.headers.get('content-length')||0);
  assert(length<=2_000_000,'Oversized response');
  const text=await response.text(); assert(text.length<=2_000_000,'Oversized response'); return text;
};
export async function createSchoolSource(request=defaultFetch) {
  const home=await request(SCHOOL_PAGE), $=load(home);
  const frame=$('#tkbpgFrame').attr('src');
  assert(frame==='/vi/thoikhoabieu/main/frame/3/','School timetable frame changed');
  const markup=await request(ORIGIN+frame);
  const config=markup.match(/window\.VSTKB\s*=\s*(\{[^\r\n]+\});/);
  assert(config,'Timetable source configuration missing');
  const cfg=JSON.parse(config[1]);
  assert(cfg.upstreamOrigin==='https://vietschool.vn' && cfg.proxyTemplate==='/vi/thoikhoabieu/main/proxy/VSTKBTOKEN/','School source changed');
  const match=cfg.upstreamPath.match(/^\/thoikhoabieu\/tracuuthoikhoabieu\/([0-9a-f-]{36})\/(\d+)$/i);
  assert(match&&cfg.sourcePageUrl===cfg.upstreamOrigin+cfg.upstreamPath,'Invalid timetable source');
  const schoolId=match[1];
  async function call(method,...args) {
    assert(METHODS.has(method),'Unsupported read');
    const token=Buffer.from(JSON.stringify({u:cfg.upstreamOrigin+'/Home/Invoke',r:cfg.sourcePageUrl})).toString('hex');
    const params=args.map(String).map(v=>{assert(/^[a-z0-9-]+$/i.test(v),'Unexpected source identifier');return "'"+v+"'";});
    const parameter=LZString.compressToUTF16("{Type:'Array',ValueType:'Object',Data:["+params.join(',')+"]}");
    const body=new URLSearchParams({className:CONTROLLER,functionName:method,parameter});
    return decodeResult(await request(ORIGIN+cfg.proxyTemplate.replace('VSTKBTOKEN',token),{
      method:'POST',headers:{'Content-Type':'application/x-www-form-urlencoded; charset=UTF-8','X-Requested-With':'XMLHttpRequest','Origin':ORIGIN,'Referer':ORIGIN+frame},body
    }));
  }
  return {
    versions:async()=> {
      const rows=await call('loadTKB',schoolId);
      const versions=rows.filter(r=>r.congbows===true).map(r=>({id:String(r.TKBID),name:clean(r.Ten),effectiveDate:sourceDate(r.NgayApDung)}));
      assert(versions.length>0 && versions.length<=200 && versions.every(v=>/^\d+$/.test(v.id)&&v.name),'Invalid published versions');
      assert(new Set(versions.map(v=>v.id)).size===versions.length,'Duplicate source version');
      return versions.sort((a,b)=>b.effectiveDate.localeCompare(a.effectiveDate)||Number(b.id)-Number(a.id));
    },
    teachers:async(version)=> {
      const rows=await call('LoadGV',schoolId,version);
      const result=rows.map(r=>({id:String(r.TeacherID),name:clean(r.TenNguoiDung)}));
      assert(result.length>0&&result.length<=200&&result.every(r=>/^\d+$/.test(r.id)&&r.name),'Invalid roster');
      assert(new Set(result.map(x=>x.id)).size===result.length,'Duplicate teachers');
      return result;
    },
    classes:async(version)=> {
      const rows=await call('LoadDSLop',schoolId,version);
      const result=rows.map(r=>({id:String(r.LopID),name:clean(r.TenLop)}));
      assert(result.length>0&&result.length<=150&&result.every(r=>/^\d+$/.test(r.id)&&r.name),'Invalid classes');
      assert(new Set(result.map(x=>x.name)).size===result.length,'Duplicate class names');
      return result;
    },
    teacherSlots:async(version,teacher)=>parseTeacherTable(await call('loadTKBGV',teacher.id,version,schoolId),teacher),
  };
}

export function snapshotHash(payload) {
  return createHash('sha256').update(JSON.stringify(payload)).digest('hex');
}
export function validateSnapshot(payload) {
  assert(payload.teachers.length&&payload.classes.length&&payload.slots.length,'Empty timetable snapshot');
  const classes=new Set(payload.classes.map(c=>c.name)), teachers=new Set(payload.teachers.map(t=>t.id)), seen=new Set();
  for(const s of payload.slots) {
    assert(teachers.has(s.teacherId)&&classes.has(s.className)&&s.subject&&s.day>=2&&s.day<=7&&['S','C'].includes(s.shift)&&s.period>=1&&s.period<=5,'Unmapped timetable entry');
    const key=[s.teacherId,s.day,s.shift,s.period].join(':');
    assert(!seen.has(key),'Duplicate teacher slot'); seen.add(key);
  }
  return payload;
}
export async function collectSnapshot(source, version, {pause=ms=>new Promise(r=>setTimeout(r,ms)), concurrency=2}={}) {
  const teachers=await source.teachers(version.id);
  const classes=await source.classes(version.id);
  const slots=[];
  for(let i=0;i<teachers.length;i+=concurrency) {
    const batch=await Promise.all(teachers.slice(i,i+concurrency).map(t=>source.teacherSlots(version.id,t)));
    slots.push(...batch.flat()); if(i+concurrency<teachers.length) await pause(350);
  }
  return validateSnapshot({version,teachers,classes,slots});
}
