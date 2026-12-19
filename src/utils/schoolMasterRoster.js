// Master Data wave 1: the existing class:<year>||<class> rows are authoritative.
// No grade, assessment, attendance or teacher-workspace payloads are written here.
import { SCHOOL_CLASS_BLUEPRINTS, normalizeSchoolClassName } from './schoolClassRegistry.js';

const classes = new Set(SCHOOL_CLASS_BLUEPRINTS.map(item => item.className));
const text = value => String(value ?? '').trim();
const codeKey = value => text(value).toLowerCase();
const identityKey = row => codeKey(masterStudentId(row));
export const masterRosterKey = (year, className) => {
  const normalized = normalizeSchoolClassName(className);
  if (!/^20\d\d-20\d\d$/.test(year) || !classes.has(normalized)) throw new Error('Lớp hoặc năm học không hợp lệ.');
  return `class:${year}||${normalized}`;
};
export const masterStudentId = row => text(row?.rosterStudentId || row?.id);
export const masterStudentActive = row => row?.active !== false && !row?.deletedAt
  && !['deleted','archived','transferred'].includes(row?.lifecycleStatus);
export const masterActiveCount = rows => (rows || []).filter(masterStudentActive).length;

export function indexMasterRosters(rows, year) {
  const result = new Map();
  for (const row of rows || []) {
    const className = normalizeSchoolClassName(row.class_name);
    if (!className || row.roster_key !== masterRosterKey(year, className) || row.school_year !== year) continue;
    if (result.has(className) || !Array.isArray(row.students)) throw new Error('Danh sách chuẩn trùng hoặc sai định dạng.');
    result.set(className, row);
  }
  return result;
}

export async function loadMasterRosters(client, year) {
  if (!client) throw new Error('Chưa kết nối Supabase.');
  const {data, error} = await client.from('bes_class_rosters')
    .select('roster_key,class_name,school_year,students,updated_at')
    .eq('school_year', year).like('roster_key', 'class:%');
  if (error) throw new Error(error.message || 'Không đọc được danh sách chuẩn.');
  return indexMasterRosters(data, year);
}

function uniqueRows(rows) {
  const ids = new Set();
  for (const row of rows) {
    const id = masterStudentId(row);
    if (!id || ids.has(codeKey(id))) throw new Error('Có định danh học sinh thiếu hoặc trùng. Cần đối chiếu trước khi sửa.');
    ids.add(codeKey(id));
  }
}

export function planMasterMutation(snapshot, className, operation, now = new Date().toISOString(), newId = () => crypto.randomUUID()) {
  const record = snapshot.get(className);
  if (!record?.updated_at) throw new Error('Chưa có danh sách chuẩn hoặc phiên bản lớp.');
  uniqueRows(record.students);
  const before = record.students;
  if (operation.type === 'add') {
    if (snapshot.size !== classes.size) throw new Error('Chưa tải đủ 27 lớp để kiểm tra trùng mã học sinh.');
    const code = text(operation.student?.code);
    const fullName = text(operation.student?.fullName);
    if (!code || !fullName) throw new Error('Mã học sinh và họ tên là bắt buộc.');
    for (const row of snapshot.values()) {
      if (row.students.some(s => codeKey(s.code) === codeKey(code))) throw new Error('Mã học sinh đã tồn tại. Hãy kiểm tra lớp cũ hoặc hồ sơ ngừng học.');
    }
    const id = text(newId());
    if (!id || [...snapshot.values()].some(r=>r.students.some(s=>identityKey(s)===codeKey(id)))) throw new Error('Không tạo được mã định danh duy nhất.');
    return { record, students: [...before, {
      rosterStudentId: id, rosterPersonKey: `code:${codeKey(code)}`, code, fullName,
      birthDate: text(operation.student.birthDate), gender: text(operation.student.gender),
      active: true, archivedAt: '', archivedReason: '',
    }], changed: 1 };
  }
  if (!['delete','restore'].includes(operation.type)) throw new Error('Thao tác không hợp lệ.');
  const ids = new Set((operation.ids || []).map(text).filter(Boolean));
  if (!ids.size) throw new Error('Chưa chọn học sinh.');
  const selected = before.filter(row => ids.has(masterStudentId(row)));
  if (selected.length !== ids.size || selected.some(row => masterStudentActive(row) !== (operation.type === 'delete'))) {
    throw new Error('Danh sách đã thay đổi. Hãy tải lại trước khi thao tác.');
  }
  if (operation.type === 'restore') {
    if (snapshot.size !== classes.size) throw new Error('Chưa tải đủ 27 lớp để xác minh mã học sinh.');
    for (const row of selected) {
      if (row.lifecycleStatus==='transferred') throw new Error('Hồ sơ đã chuyển lớp; hãy chuyển lại từ lớp hiện hành, không khôi phục trực tiếp.');
      const code = codeKey(row.code), id=identityKey(row);
      if ([...snapshot].some(([otherClass,other]) => other.students.some(student =>
        (otherClass !== className || identityKey(student) !== id) && masterStudentActive(student) &&
        (identityKey(student) === id || (code && codeKey(student.code) === code)))))
        throw new Error('Học sinh đã hoạt động ở danh sách khác. Hãy đối chiếu trước khi khôi phục.');
    }
  }
  const students = before.map(row => {
    if (!ids.has(masterStudentId(row))) return row;
    if (operation.type === 'delete') return {
      ...row, active: false, archivedAt: now, archivedReason: 'TTCM xóa khỏi danh sách lớp',
      ...(row.lifecycleStatus ? {lifecycleStatus:'deleted'} : {}),
    };
    return {
      ...row, active: true, archivedAt: '', archivedReason: '',
      ...(row.lifecycleStatus ? {lifecycleStatus:'active'} : {}),
      ...(row.deletedAt ? {deletedAt:'', deletedBy:'', deletedReason:''} : {}),
      ...(row.inactiveAt ? {inactiveAt:'', inactiveReason:''} : {}),
    };
  });
  return { record, students, changed: ids.size };
}

// Compare-and-swap one class; never overwrite a concurrent update or save locally
// as if the school's canonical write succeeded. The existing history trigger records changes.
export async function commitMasterMutation(client, user, year, snapshot, className, operation) {
  if (!user?.id || !['admin','department_head'].includes(user.role)) throw new Error('Không có quyền quản lý danh sách chuẩn.');
  const latest = await loadMasterRosters(client, year);
  const original = snapshot.get(className);
  if (!original || latest.get(className)?.updated_at !== original.updated_at) {
    throw new Error('Danh sách vừa thay đổi. Hãy tải lại trước khi lưu.');
  }
  const plan = planMasterMutation(latest, className, operation);
  const {data,error} = await client.from('bes_class_rosters')
    .update({students:plan.students, updated_by:user.id, updated_at:new Date().toISOString()})
    .eq('roster_key',plan.record.roster_key).eq('updated_at',plan.record.updated_at)
    .select('roster_key,class_name,school_year,students,updated_at').maybeSingle();
  if (error || !data) throw new Error(error?.message || 'Phiên bản danh sách đã thay đổi; chưa lưu thao tác.');
  latest.set(className, data);
  return {snapshot:latest, changed:plan.changed};
}

// Import is additive and identity-preserving: absence in Excel is not deletion.
// A code found in another class is ambiguous (the transfer workflow is separate).
export function planMasterImport(snapshot, parsed, makeId = () => crypto.randomUUID()) {
  if (snapshot.size !== classes.size) throw new Error('Phải tải đủ 27 danh sách chuẩn trước khi nhập.');
  const existing = new Map();
  for (const [className, record] of snapshot) {
    uniqueRows(record.students);
    for (const student of record.students) {
      const code = codeKey(student.code);
      if (!code) continue;
      const previous=existing.get(code);
      if (previous) {
        // A transferred membership may retain the same ID and code in the old class.
        // Never resolve conflicting identities or two live memberships by row order.
        if(identityKey(previous.student)!==identityKey(student) ||
          (previous.student.lifecycleStatus!=='transferred' && student.lifecycleStatus!=='transferred'))
          throw new Error('Có mã học sinh trùng trong dữ liệu chuẩn; cần đối chiếu trước khi nhập.');
        if(previous.student.lifecycleStatus==='transferred' && student.lifecycleStatus!=='transferred')
          existing.set(code,{className,student});
      } else existing.set(code,{className,student});
    }
  }
  const allIds=new Set([...snapshot.values()].flatMap(record=>record.students.map(identityKey)));
  const seen = new Set(), plans = [];
  let added = 0, updated = 0, skippedInactive = 0;
  for (const [className,incoming] of Object.entries(parsed?.rosters || {})) {
    const record = snapshot.get(className);
    if (!record || !Array.isArray(incoming)) throw new Error('Lớp trong tệp không thuộc danh sách chuẩn.');
    let students = [...record.students], changed = 0;
    for (const row of incoming) {
      const code = text(row.code), key = codeKey(code), fullName = text(row.fullName);
      if (!key || !fullName) throw new Error('Lớp '+className+': mỗi học sinh trong tệp cần mã và họ tên.');
      if (seen.has(key)) throw new Error('Tệp có mã học sinh trùng giữa các lớp hoặc dòng.');
      seen.add(key);
      const previous = existing.get(key);
      if (previous?.student.lifecycleStatus==='transferred') throw new Error('Hồ sơ đã chuyển lớp; cần đối chiếu danh sách hiện hành trước khi nhập.');
      if (previous && previous.className !== className) throw new Error('Mã học sinh thuộc lớp khác; cần chuyển lớp rõ ràng trước khi nhập.');
      if (previous && !masterStudentActive(previous.student)) { skippedInactive++; continue; }
      if (previous) {
        const patch = {fullName};
        for (const field of ['birthDate','gender']) if(text(row[field])) patch[field] = text(row[field]);
        if (Object.entries(patch).every(([field,value])=>text(previous.student[field])===value)) continue;
        students = students.map(student=>masterStudentId(student)===masterStudentId(previous.student)?{...student,...patch}:student);
        updated++; changed++;
      } else {
        // Legacy code-less records must be reconciled explicitly, not duplicated.
        if ([...snapshot.values()].some(other=>other.students.some(student=>!codeKey(student.code)
          && text(student.fullName).toLocaleLowerCase('vi')===fullName.toLocaleLowerCase('vi')))) {
          throw new Error('Có hồ sơ cùng tên chưa có mã; cần đối chiếu trước khi nhập.');
        }
        const id = text(makeId());
        if(!id||allIds.has(codeKey(id))) throw new Error('Không tạo được định danh duy nhất.');
        allIds.add(codeKey(id));
        students.push({rosterStudentId:id,rosterPersonKey:`code:${key}`,code,fullName,
          birthDate:text(row.birthDate),gender:text(row.gender),active:true,archivedAt:'',archivedReason:''});
        added++; changed++;
      }
    }
    uniqueRows(students);
    if (changed) plans.push({record,students,changed});
  }
  return {plans,added,updated,skippedInactive};
}

export async function commitMasterImport(client,user,year,snapshot,planned) {
  if (!user?.id || !['admin','department_head'].includes(user.role)) throw new Error('Không có quyền nhập danh sách chuẩn.');
  const latest = await loadMasterRosters(client,year);
  if(latest.size!==snapshot.size || [...snapshot].some(([name,row])=>latest.get(name)?.updated_at!==row.updated_at))
    throw new Error('Danh sách vừa thay đổi. Hãy đọc lại tệp và xác nhận.');
  const completed = [];
  for (const plan of planned.plans) {
    const {data,error} = await client.from('bes_class_rosters')
      .update({students:plan.students,updated_by:user.id,updated_at:new Date().toISOString()})
      .eq('roster_key',plan.record.roster_key).eq('updated_at',plan.record.updated_at)
      .select('roster_key,class_name,school_year,students,updated_at').maybeSingle();
    if (error || !data) return {completed,failed:plan.record.class_name,message:error?.message||'Phiên bản đã thay đổi.',snapshot:latest};
    latest.set(data.class_name,data); completed.push(data.class_name);
  }
  return {completed,failed:null,snapshot:latest};
}

// A move keeps the historical membership in the old class and activates the
// same master identity in the destination. The server recomputes this plan
// while locking both rows; the client never writes the two arrays separately.
export function planMasterTransfer(snapshot,year,from,to,studentId,reason,now=new Date().toISOString()){
  if(snapshot.size!==classes.size)throw Error('Chưa tải đủ 27 lớp để xác minh chuyển lớp.');
  if(from===to||!classes.has(from)||!classes.has(to))throw Error('Chọn một lớp đích khác lớp hiện tại.');
  const source=snapshot.get(from),target=snapshot.get(to);
  if(!source?.updated_at||!target?.updated_at||source.roster_key!==masterRosterKey(year,from)||target.roster_key!==masterRosterKey(year,to))throw Error('Thiếu danh sách chuẩn hoặc phiên bản lớp.');
  if(!text(reason)||text(reason).length>500)throw Error('Nhập lý do chuyển lớp (tối đa 500 ký tự).');
  for(const record of snapshot.values())uniqueRows(record.students);
  const id=codeKey(studentId);
  const original=source.students.find(s=>identityKey(s)===id);
  if(!id||!original||!masterStudentActive(original))throw Error('Học sinh không còn hoạt động tại lớp nguồn.');
  const code=codeKey(original.code);
  for(const [className,record] of snapshot){
    for(const row of record.students){
      if(className===from&&identityKey(row)===id)continue;
      if((identityKey(row)===id&&masterStudentActive(row))||
        (code&&codeKey(row.code)===code&&(identityKey(row)!==id||masterStudentActive(row))))
        throw Error('Định danh hoặc mã học sinh xung đột giữa các lớp; cần đối chiếu.');
    }
  }
  const prior=target.students.find(s=>identityKey(s)===id);
  if(prior&&prior.lifecycleStatus!=='transferred')throw Error('Lớp đích có hồ sơ cũ cần đối chiếu trước khi chuyển.');
  const archived={...original,active:false,lifecycleStatus:'transferred',archivedAt:now,archivedReason:text(reason),transferClass:to,inactiveAt:now,inactiveReason:text(reason)};
  const enrolled={...prior,...original,rosterStudentId:masterStudentId(original),active:true,lifecycleStatus:'active',archivedAt:'',archivedReason:'',inactiveAt:'',inactiveReason:'',deletedAt:'',deletedBy:'',deletedReason:'',transferClass:'',transferredFromClass:from,transferredAt:now};
  return {
    source,target,studentId:masterStudentId(original),
    sourceStudents:source.students.map(s=>identityKey(s)===id?archived:s),
    targetStudents:prior?target.students.map(s=>identityKey(s)===id?enrolled:s):[...target.students,enrolled],
  };
}

export async function commitMasterTransfer(client,user,year,snapshot,from,to,studentId,reason){
  if(!client||!user?.id||!['admin','department_head'].includes(user.role))throw Error('Không có quyền chuyển lớp học sinh.');
  if(typeof client.rpc!=='function')throw Error('Máy chủ chưa hỗ trợ chuyển lớp an toàn.');
  const plan=planMasterTransfer(snapshot,year,from,to,studentId,reason);
  const {data,error}=await client.rpc('bes_master_transfer_student_v2',{
    p_year:year,p_from:from,p_to:to,p_student_id:plan.studentId,
    p_source_revision:plan.source.updated_at,p_target_revision:plan.target.updated_at,p_reason:text(reason)
  });
  if(error)throw Error(error.code==='PGRST202'||error.code==='42883'
    ?'Chuyển lớp an toàn chưa được kích hoạt trên máy chủ. Không có thao tác chuyển lớp nào được thực hiện.'
    : (error.message||'Chưa xác nhận được kết quả chuyển lớp. Tải lại trước khi thử lại.'));
  if(data?.committed!==true||data?.student_id!==plan.studentId||data?.from!==from||data?.to!==to)
    throw Error('Máy chủ chưa xác nhận kết quả chuyển lớp. Tải lại danh sách trước khi thử lại.');
  try{
    const fresh=await loadMasterRosters(client,year);
    if(fresh.size!==classes.size||!fresh.get(to)?.students.some(row=>masterStudentId(row)===plan.studentId&&masterStudentActive(row))||
      !fresh.get(from)?.students.some(row=>masterStudentId(row)===plan.studentId&&row.lifecycleStatus==='transferred'&&!masterStudentActive(row)))
      throw Error('Danh sách sau khi chuyển chưa được xác minh.');
    return {committed:true,snapshot:fresh,changed:1};
  }catch{
    return {committed:true,snapshot:null,changed:1,refreshWarning:'Máy chủ đã xác nhận chuyển lớp. Chưa tải lại đủ danh sách; hãy tải lại trước khi thao tác tiếp.'};
  }
}
