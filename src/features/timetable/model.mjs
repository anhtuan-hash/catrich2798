export const SCHEMA = 'brian.pek.timetable.v1';
export const SOURCE = 'https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3';
export const keyOf = (kind,id) => JSON.stringify([kind,id]);
const fail = msg => {throw new Error(msg);};
const str = (v,n=500) => typeof v==='string'&&v.length>0&&v.length<=n;
export function validateSnapshot(d) {
  if(!d||d.schema!==SCHEMA||d.source!==SOURCE||d.complete!==true||!Array.isArray(d.errors)||d.errors.length) fail('File không phải bản xuất hoàn chỉnh từ Brian Sync.');
  if(!d.week||!str(d.week.id,64)||!str(d.week.name)||typeof d.exportedAt!=='string'||!Number.isFinite(Date.parse(d.exportedAt)))fail('Thông tin phiên bản không hợp lệ.');
  if(!Array.isArray(d.scope)||!d.scope.length||new Set(d.scope).size!==d.scope.length||d.scope.some(k=>!['teacher','class'].includes(k)))fail('Phạm vi không hợp lệ.');
  if(!Array.isArray(d.entities)||!Array.isArray(d.expected)||!d.entities.length||d.entities.length>500||d.expected.length!==d.entities.length)fail('Danh mục chưa đầy đủ.');
  const entities=new Map(),expected=new Map();
  for(const [list,map] of [[d.entities,entities],[d.expected,expected]]) {
    for(const e of list) {
      if(!e||!d.scope.includes(e.kind)||!str(e.id,64)||!str(e.name,250))fail('Danh mục không hợp lệ.');
      const k=keyOf(e.kind,e.id); if(map.has(k))fail('Trùng danh mục.');map.set(k,e.name);
    }
  }
  if([...expected].some(([k,name])=>entities.get(k)!==name)||d.scope.some(k=>!d.entities.some(e=>e.kind===k)))fail('Thiếu đối tượng trong phạm vi.');
  if(!Array.isArray(d.records)||d.records.length!==entities.size*60)fail('Số ô TKB chưa đầy đủ.');
  const seen=new Set();
  for(const r of d.records){
    if(!r||entities.get(keyOf(r.kind,r.entityId))!==r.entityName||r.weekId!==d.week.id||r.weekLabel!==d.week.name||!Number.isInteger(r.day)||r.day<2||r.day>7||!['S','C'].includes(r.session)||!Number.isInteger(r.period)||r.period<1||r.period>5||typeof r.raw!=='string'||r.raw.length>1000||r.empty!==(r.raw===''||r.raw==='-'))fail('Có ô TKB không hợp lệ.');
    const k=JSON.stringify([r.kind,r.entityId,r.day,r.session,r.period]);
    if(seen.has(k))fail('Trùng ô TKB.');seen.add(k);
  }
  if(d.teamsComplete===true){
    if(!Array.isArray(d.teams)||!d.teams.length||d.teams.length>500||!Array.isArray(d.expectedTeams)||d.expectedTeams.length!==d.teams.length)fail('Danh sách tổ chưa đầy đủ.');
    const expectedTeams=new Map();
    for(const t of d.expectedTeams){if(!t||!str(t.id,64)||!str(t.name,250)||expectedTeams.has(t.id))fail('Danh mục tổ không hợp lệ.');expectedTeams.set(t.id,t.name);}
    const ids=new Set();
    for(const t of d.teams){
      if(!t||ids.has(t.id)||expectedTeams.get(t.id)!==t.name||!Array.isArray(t.columns)||!t.columns.length||t.columns.length>500||t.columns.some(c=>!str(c,250))||!Array.isArray(t.rows)||t.rows.length!==60)fail('Bảng tổ không hợp lệ.');
      ids.add(t.id);
      for(let i=0;i<60;i++){
        const r=t.rows[i];
        if(!r||r.day!==Math.floor(i/10)+2||r.session!==(i%10<5?'S':'C')||r.period!==i%5+1||!Array.isArray(r.cells)||r.cells.length!==t.columns.length||r.cells.some(c=>typeof c!=='string'||c.length>1000))fail('Thiếu ô thời khóa biểu tổ.');
      }
    }
  }else if(d.teams!==undefined||d.expectedTeams!==undefined||d.teamsComplete!==undefined)fail('Dữ liệu tổ chưa được xác minh đầy đủ.');
  return d;
}
export function slotsFor(d,kind,id,days=[2,3,4,5,6,7]) {
  return d.records.filter(r=>r.kind===kind&&r.entityId===id&&days.includes(r.day));
}
// Exact slot, subject and class tokens. VietSchool may publish one teacher slot
// for several classes (e.g. "11.5 - 11.6 - HĐHN"); match only explicitly listed
// class names present in this snapshot. Preserve the unmodified raw cell.
export function teachersFor(d,slot) {
  if(slot.kind!=='class'||slot.empty)return [];
  const classNames=new Set(d.entities.filter(e=>e.kind==='class').map(e=>e.name));
  const suffix=' - '+slot.raw;
  return [...new Set(d.records.filter(r=>{
    if(r.kind!=='teacher'||r.empty||r.day!==slot.day||r.session!==slot.session||r.period!==slot.period||!r.raw.endsWith(suffix))return false;
    const classes=r.raw.slice(0,-suffix.length).split(' - ');
    return classes.includes(slot.entityName)&&classes.every(name=>classNames.has(name));
  }).map(r=>r.entityName))];
}
export function displayPeriods(slots,session) {
  const standard=session==='S'?4:3;
  const extras=slots.filter(r=>r.session===session&&!r.empty).map(r=>r.period);
  return Array.from({length:Math.max(standard,...extras)},(_,i)=>i+1);
}

