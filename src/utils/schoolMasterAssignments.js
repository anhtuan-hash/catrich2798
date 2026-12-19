import { SCHOOL_CLASS_REGISTRY_TABLE, normalizeSchoolClassRegistry, SCHOOL_CLASS_BLUEPRINTS } from './schoolClassRegistry.js';
import { applyAssignmentLocks } from './schoolClassAssignmentLock.js';

const text = value => String(value ?? '').trim();
const normalize = payload => applyAssignmentLocks(normalizeSchoolClassRegistry(payload), payload?.assignmentLocks);
const expected = new Set(SCHOOL_CLASS_BLUEPRINTS.map(item => item.className));
const isManager = user => Boolean(user?.id && user.approved !== false && ['admin','department_head'].includes(user.role));

export function validateAssignmentRegistry(payload) {
  const rows = payload?.classes;
  if (!Array.isArray(rows) || rows.length !== expected.size ||
    new Set(rows.map(row => row.className)).size !== expected.size ||
    rows.some(row => !expected.has(row.className))) {
    throw new Error('Chưa đọc đủ danh mục 27 lớp; không thể thay đổi phân công.');
  }
  return normalize(payload);
}

export async function loadMasterAssignments(client,user) {
  if (!client || !isManager(user)) throw new Error('Không có quyền quản lý danh mục lớp.');
  const {data,error} = await client.from(SCHOOL_CLASS_REGISTRY_TABLE)
    .select('payload,updated_at').eq('owner_id',user.id).maybeSingle();
  if(error) throw new Error(error.message);
  if(!data?.payload || !data.updated_at) throw new Error('Chưa có danh mục phân công chuẩn trên cloud.');
  return {registry:validateAssignmentRegistry(data.payload),payload:data.payload,revision:data.updated_at};
}

// Only the fetched registry is allowed to become a write base: a stale local
// snapshot or a default empty registry cannot overwrite real assignments.
export async function saveMasterAssignments(client,user,snapshot,producer) {
  if (!client || !isManager(user) || !snapshot?.revision || !snapshot.payload) throw new Error('Chưa xác minh được quyền hoặc phiên bản danh mục lớp.');
  const before = validateAssignmentRegistry(snapshot.registry);
  const next = validateAssignmentRegistry(producer(before));
  // Preserve unknown metadata and every student array byte-for-byte by touching
  // only assignment fields and lock snapshots, never the rest of the registry.
  const payload = {...snapshot.payload, updatedAt:next.updatedAt, assignmentLocks:next.assignmentLocks,
    classes:snapshot.payload.classes.map(row=>({...row,assignment:next.classes.find(c=>c.className===row.className).assignment}))};
  const {data,error} = await client.from(SCHOOL_CLASS_REGISTRY_TABLE)
    .update({payload,updated_at:new Date().toISOString()})
    .eq('owner_id',user.id).eq('updated_at',snapshot.revision)
    .select('payload,updated_at').maybeSingle();
  if(error || !data?.updated_at || !data?.payload) throw new Error(error?.message || 'Phân công vừa thay đổi trên thiết bị khác. Hãy tải lại.');
  return {registry:validateAssignmentRegistry(data.payload),payload:data.payload,revision:data.updated_at};
}

const matches = (key,account) => Boolean(text(key) && (text(key)===text(account?.id) ||
  (text(account?.email) && text(key).toLowerCase()===text(account.email).toLowerCase())));
const classSort = (a,b) => a.localeCompare(b,'vi',{numeric:true});
export function projectMemberAssignment(registry,account,membershipCount=1) {
  // The registry has teacher IDs, not per-department subject IDs. Do not
  // guess which of two departments owns a teacher's class assignment.
  if (!registry || !account?.id || membershipCount!==1) {
    return {teachingClasses:[],teachingGrades:[],homeroomClass:'',assignmentVerified:false};
  }
  const rows=validateAssignmentRegistry(registry).classes;
  const teachingClasses=rows.filter(row=>(row.assignment?.subjectTeacherIds || []).some(id=>matches(id,account)))
    .map(row=>row.className).sort(classSort);
  const homerooms=rows.filter(row=>matches(row.assignment?.homeroomTeacherId,account)).map(row=>row.className);
  return {teachingClasses,teachingGrades:[...new Set(teachingClasses.map(className=>className.split('.')[0]))],
    homeroomClass:homerooms.length===1?homerooms[0]:'',assignmentVerified:homerooms.length<=1};
}
