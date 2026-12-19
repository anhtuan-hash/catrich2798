// Consumers may read the master; only Brian Team may change membership.
import { masterRosterKey, masterStudentId, masterStudentActive } from './schoolMasterRoster.js';

const text = value => String(value ?? '').trim();
const list = value => Array.isArray(value) ? value : [];
const fold = value => text(value).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
const demographics = student => text(student?.birthDate) && text(student?.fullName)
  ? fold(student.fullName) + '|' + text(student.birthDate) : '';
const validStudents = students => {
  if (!Array.isArray(students)) return false;
  const ids = students.map(masterStudentId);
  return ids.every(Boolean) && new Set(ids).size === ids.length;
};

// Compatibility bridge until the reviewed RPC migration is applied. Never
// interpret a legacy registry snapshot or an unauthorized row as an empty class.
export async function verifyAssignedRosterRows(client, rows) {
  const entries = list(rows).map(row => {
    const payload = row?.class_payload || {};
    let key = '';
    try { key = masterRosterKey(payload.schoolYear, row.class_name); } catch { /* invalid key */ }
    return {row,payload,key};
  });
  const keys = [...new Set(entries.filter(e => e.key && e.payload.masterRosterVerified === undefined).map(e => e.key))];
  let exact = new Map();
  if (keys.length && client) {
    try {
      const {data,error} = await client.from('bes_class_rosters')
        .select('roster_key,school_year,class_name,students,updated_at').in('roster_key',keys);
      if (!error) exact = new Map(list(data).filter(row => keys.includes(row.roster_key)).map(row => [row.roster_key,row]));
    } catch { /* unverified: no reconciliation */ }
  }
  return entries.map(({row,payload,key}) => {
    const record = exact.get(key);
    const recordValid = record && record.school_year === payload.schoolYear && record.class_name === row.class_name
      && record.updated_at && validStudents(record.students);
    const rpcValid = key && payload.masterRosterVerified === true && payload.masterRosterRevision && validStudents(payload.students);
    const verified = Boolean(rpcValid || recordValid);
    return {...row,class_payload:{...payload,
      masterRosterVerified:verified,
      masterRosterRevision:rpcValid ? payload.masterRosterRevision : recordValid ? record.updated_at : '',
      students:rpcValid ? payload.students : recordValid ? record.students : [],
    }};
  });
}

export function reconcileVerifiedHomeroomRoster(workspace, snapshot) {
  if (!snapshot?.masterRosterVerified || !snapshot.masterRosterRevision || !validStudents(snapshot.students)) return workspace;
  const existing = list(workspace.students);
  const used = new Set();
  const masterIds = new Set(snapshot.students.map(masterStudentId));
  const next = snapshot.students.map(master => {
    const id = masterStudentId(master);
    let matches = existing.filter(old => masterStudentId(old) === id);
    // Only link an old local row without a durable master ID, and only if unique.
    if (!matches.length) {
      matches = existing.filter(old => !text(old.rosterStudentId) && !masterIds.has(text(old.id)) &&
        ((text(master.code) && fold(old.code) === fold(master.code)) ||
         (demographics(master) && demographics(old) === demographics(master))));
    }
    if (matches.length > 1 || (matches[0] && used.has(matches[0]))) throw new Error('Hồ sơ cũ có định danh không rõ ràng; chưa thể đồng bộ an toàn.');
    const old = matches[0] || {};
    if (matches[0]) used.add(old);
    const active = masterStudentActive(master);
    return {...old, id:old.id || id, rosterStudentId:id, code:text(master.code),fullName:text(master.fullName),
      birthDate:text(master.birthDate),gender:text(master.gender),active,
      lifecycleStatus:active ? 'active' : master.lifecycleStatus || 'archived',
      deletedAt:active ? '' : text(master.deletedAt), deletedReason:active ? '' : text(master.deletedReason),
      deletedBy:active ? '' : text(master.deletedBy), archivedAt:active ? '' : text(master.archivedAt),
      inactiveAt:active ? '' : text(master.inactiveAt || master.archivedAt || snapshot.masterRosterRevision),
      inactiveReason:active ? '' : text(master.inactiveReason || master.archivedReason || master.deletedReason),
      transferClass:active ? '' : text(master.transferClass),createdAt:old.createdAt || master.createdAt || snapshot.masterRosterRevision,
    };
  });
  // Retain existing IDs and history for a student no longer enrolled.
  existing.filter(old => !used.has(old)).forEach(old => next.push({...old,active:false,
    lifecycleStatus:old.lifecycleStatus === 'deleted' ? 'deleted' : 'archived',
    inactiveAt:old.inactiveAt || snapshot.masterRosterRevision,
    inactiveReason:old.inactiveReason || 'Không còn trong danh sách chuẩn Brian Team',
  }));
  return {...workspace,students:next};
}

export const MASTER_MEMBERSHIP_MESSAGE = 'Danh sách và phân công lớp được quản lý tại Brian Team. Giáo viên chỉ cập nhật hồ sơ nghiệp vụ.';
export function isMasterHomeroomWorkspace(workspace, assignedId = '') {
  return workspace?.schoolAssignment?.source === 'school-class-registry'
    || Boolean(assignedId && workspace?.id === assignedId)
    || /^school-\d+-\d+-20\d\d-20\d\d$/.test(text(workspace?.id));
}
const fields = ['id','rosterStudentId','code','fullName','birthDate','gender','active','lifecycleStatus','deletedAt','deletedReason','deletedBy','archivedAt','inactiveAt','inactiveReason','transferClass'];
export function changesMasterMembership(before,after) {
  const profileFields = ['className','schoolYear','classType','grade','studentCountTarget'];
  if (profileFields.some(field => text(before?.classProfile?.[field]) !== text(after?.classProfile?.[field]))) return true;
  if (text(before?.id) !== text(after?.id) || text(before?.status) !== text(after?.status)) return true;
  const signature = workspace => JSON.stringify(list(workspace?.students).map(s => fields.map(f => f === 'active' ? s[f] !== false : text(s[f]))).sort((a,b) => JSON.stringify(a).localeCompare(JSON.stringify(b))));
  return signature(before) !== signature(after);
}

// Never let a returning GVCN revive a prior archive or guess which of two
// active workspaces holds the authentic class history.
export function planAssignedWorkspaceTarget(catalog,className,schoolYear,baseId){
  const rows=list(catalog);
  const active=rows.filter(item=>text(item.className)===className&&text(item.schoolYear)===schoolYear&&item.status!=='archived');
  if(active.length>1)return {ok:false,reason:'AMBIGUOUS_ACTIVE_WORKSPACE'};
  if(active.length===1)return {ok:true,workspaceId:active[0].id,existing:true};
  const occupied=new Set(rows.map(item=>item.id));
  for(let index=0;index<=100;index++){
    const id=index===0?baseId:baseId+'-reassigned-'+index;
    if(!occupied.has(id))return {ok:true,workspaceId:id,existing:false};
  }
  return {ok:false,reason:'WORKSPACE_ID_EXHAUSTED'};
}
