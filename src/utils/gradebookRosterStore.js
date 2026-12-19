import { isSupabaseConfigured, supabase } from './supabase.js';

const ROSTER_TABLE = 'bes_class_rosters';
const LOCAL_PREFIX = 'bes-class-roster-v1';

function text(value, fallback = '') {
  const normalized = String(value ?? '').trim();
  return normalized || fallback;
}

function lower(value) {
  return text(value).toLocaleLowerCase('vi');
}

function userId(user) {
  return text(user?.id || user?.authId || user?.email, 'guest');
}

function rosterLocalKey(rosterKey) {
  return `${LOCAL_PREFIX}:${rosterKey}`;
}

function readJson(key, fallback = null) {
  if (typeof localStorage === 'undefined') return fallback;
  try {
    const parsed = JSON.parse(localStorage.getItem(key) || 'null');
    return parsed == null ? fallback : parsed;
  } catch {
    return fallback;
  }
}

function writeJson(key, value) {
  if (typeof localStorage === 'undefined') return false;
  try {
    localStorage.setItem(key, JSON.stringify(value));
    return true;
  } catch {
    return false;
  }
}

function personKey(student = {}) {
  const code = lower(student.code);
  if (code) return `code:${code}`;
  const name = lower(student.fullName).normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/đ/g, 'd');
  const birthDate = text(student.birthDate);
  const gender = lower(student.gender);
  return `person:${name}|${birthDate}|${gender}`;
}

function assignedClassProfile(profile = {}) {
  return Boolean(text(profile.assignmentDepartmentId) || text(profile.assignmentSource));
}

export function makeGradebookRosterIdentity(user, workspace) {
  const profile = workspace?.classProfile || {};
  const className = text(profile.className, 'Lớp bộ môn');
  const schoolYear = text(profile.schoolYear, 'unknown-year');
  const grade = text(profile.grade);
  const assigned = assignedClassProfile(profile);
  const scope = assigned ? 'class' : `owner:${lower(userId(user))}`;
  return {
    rosterKey: assigned
      ? `class:${lower(schoolYear)}||${lower(className)}`
      : `${scope}||${lower(schoolYear)}||${lower(className)}`,
    departmentId: '',
    className,
    schoolYear,
    grade,
    scope: assigned ? 'assigned-class' : 'owner',
    legacyDepartmentId: text(profile.assignmentDepartmentId),
  };
}

export function makeLegacyGradebookRosterIdentity(user, workspace) {
  const profile = workspace?.classProfile || {};
  const departmentId = text(profile.assignmentDepartmentId);
  const className = text(profile.className, 'Lớp bộ môn');
  const schoolYear = text(profile.schoolYear, 'unknown-year');
  const grade = text(profile.grade);
  if (!departmentId) return makeGradebookRosterIdentity(user, workspace);
  return {
    rosterKey: `department:${lower(departmentId)}||${lower(schoolYear)}||${lower(className)}`,
    departmentId,
    className,
    schoolYear,
    grade,
    scope: 'legacy-department',
    legacyDepartmentId: departmentId,
  };
}

export function projectSharedRosterStudents(students = []) {
  const seen = new Set();
  const exactRows = new Set();
  return (Array.isArray(students) ? students : []).filter((student) => {
    // Older device caches may still contain the same record twice. Skip only
    // byte-for-byte-equivalent snapshots; never silently coalesce conflicting
    // grades, statuses, names or identities.
    const fingerprint = JSON.stringify(student);
    if (exactRows.has(fingerprint)) return false;
    exactRows.add(fingerprint);
    return true;
  }).map((student) => {
    const key = personKey(student);
    const suffix = seen.has(key) ? `:${text(student.id, String(seen.size + 1))}` : '';
    seen.add(key);
    return {
      rosterStudentId: text(student.rosterStudentId || student.id, `${key}${suffix}`),
      rosterPersonKey: `${key}${suffix}`,
      code: text(student.code),
      fullName: text(student.fullName),
      birthDate: text(student.birthDate),
      gender: text(student.gender),
      active: student.active !== false && !student.deletedAt && !['deleted','archived','transferred'].includes(student.lifecycleStatus),
      archivedAt: student.archivedAt || '',
      archivedReason: text(student.archivedReason),
    };
  }).filter((student) => student.fullName || student.code);
}

function findLocalStudent(shared, localStudents, usedIds, authoritative) {
  const available=localStudents.filter(item=>!usedIds.has(item.id));
  if(!authoritative){
    const sharedCode=lower(shared.code);
    if(sharedCode){const matched=available.find(item=>lower(item.code)===sharedCode);if(matched)return matched;}
    return available.find(item=>personKey(item)===personKey(shared))||null;
  }
  const rosterId=text(shared.rosterStudentId || shared.id);
  if(rosterId){
    const byId=available.filter(item=>text(item.rosterStudentId || item.id)===rosterId);
    if(byId.length===1)return byId[0];
    if(byId.length>1)return null;
  }
  const sharedCode = lower(shared.code);
  if (sharedCode) {
    const byCode = available.filter(item=>lower(item.code)===sharedCode);
    if(byCode.length===1)return byCode[0];
    if(byCode.length>1)return null;
  }
  const sharedPerson = personKey(shared);
  // A legacy record without code may be matched only with adequate demographics,
  // not an ambiguous name. Never move grades between two possible people.
  if(!text(shared.birthDate)||!text(shared.gender))return null;
  const byPerson=available.filter(item=>personKey(item)===sharedPerson);
  return byPerson.length===1?byPerson[0]:null;
}

export function mergeSharedRosterIntoWorkspace(workspace, rosterStudents = [], {authoritative=false}={}) {
  if (!workspace || !Array.isArray(rosterStudents) || (!rosterStudents.length && !authoritative)) return workspace;
  const localStudents = Array.isArray(workspace.students) ? workspace.students : [];
  const usedIds = new Set();
  const merged = rosterStudents.map((shared) => {
    const local = findLocalStudent(shared, localStudents, usedIds, authoritative);
    if (local?.id) usedIds.add(local.id);
    return {
      ...(local || {}),
      id: local?.id || text(shared.rosterStudentId || shared.id, shared.rosterPersonKey),
      rosterStudentId: text(shared.rosterStudentId || shared.id),
      rosterPersonKey: text(shared.rosterPersonKey, personKey(shared)),
      code: text(shared.code),
      fullName: text(shared.fullName),
      birthDate: text(shared.birthDate),
      gender: text(shared.gender),
      active: shared.active !== false && !shared.deletedAt &&
        !['deleted','archived','transferred'].includes(shared.lifecycleStatus),
      archivedAt: shared.archivedAt || shared.deletedAt || '',
      archivedReason: text(shared.archivedReason),
      notes: text(local?.notes),
    };
  });

  // In assigned classes, unmatched old records stay in the teacher's archive,
  // with the same ID, marks and notes. They are not counted in the active roster
  // or auto-promoted back into the master list. Private classes retain the old
  // additive behavior. Only verified canonical data can set authoritative=true.
  localStudents.forEach((local) => {
    if (!local?.id || usedIds.has(local.id)) return;
    merged.push(authoritative && local.active!==false ? {
      ...local,active:false,
      archivedReason:local.archivedReason || 'Không có trong danh sách chuẩn; giữ lịch sử sổ điểm',
    }:local);
  });

  return { ...workspace, students: merged };
}

function saveLocalRosterForIdentity(identity, students, metadata = {}) {
  const row = {
    ...identity,
    students: projectSharedRosterStudents(students),
    updatedAt: new Date().toISOString(),
    ...metadata,
  };
  writeJson(rosterLocalKey(identity.rosterKey), row);
  return row;
}

function saveLocalRoster(user, workspace, students, metadata = {}) {
  return saveLocalRosterForIdentity(makeGradebookRosterIdentity(user, workspace), students, metadata);
}

function loadLocalRoster(user, workspace) {
  const identity = makeGradebookRosterIdentity(user, workspace);
  const canonical = readJson(rosterLocalKey(identity.rosterKey), null);
  if (canonical) return canonical;
  const legacy = makeLegacyGradebookRosterIdentity(user, workspace);
  if (legacy.rosterKey === identity.rosterKey) return null;
  return readJson(rosterLocalKey(legacy.rosterKey), null);
}

function isMissingRosterTable(error) {
  const code = String(error?.code || '').toUpperCase();
  const message = String(error?.message || '').toLowerCase();
  return code === '42P01'
    || code === 'PGRST205'
    || (message.includes(ROSTER_TABLE) && (
      message.includes('does not exist')
      || message.includes('schema cache')
      || message.includes('could not find')
    ));
}

async function selectCloudRoster(identity) {
  return supabase
    .from(ROSTER_TABLE)
    .select('roster_key,department_id,class_name,school_year,grade,students,created_by,updated_by,updated_at')
    .eq('roster_key', identity.rosterKey)
    .maybeSingle();
}

function cloudRowToLocal(identity, data, source = 'roster-cloud') {
  return saveLocalRosterForIdentity(identity, data.students || [], {
    createdBy: data.created_by || '',
    updatedBy: data.updated_by || '',
    updatedAt: data.updated_at || new Date().toISOString(),
    source,
  });
}

export async function loadSharedGradebookRoster(user, workspace) {
  if (!workspace) return { ok: true, roster: null, source: 'no-workspace' };
  const identity = makeGradebookRosterIdentity(user, workspace);
  const local = loadLocalRoster(user, workspace);
  if (!isSupabaseConfigured || !supabase || !user?.id) {
    return { ok: true, offline: true, roster: local, source: local ? 'roster-local' : 'no-cloud' };
  }

  let { data, error } = await selectCloudRoster(identity);
  if (error) {
    return {
      ok: false,
      roster: local,
      source: isMissingRosterTable(error) ? 'roster-table-pending' : 'roster-cloud-error',
      message: error.message || 'Không thể tải danh sách lớp dùng chung.',
      missingTable: isMissingRosterTable(error),
      optional: true,
    };
  }

  if (!data && identity.scope === 'assigned-class') {
    return {ok:false,roster:local,source:'roster-master-missing',
      message:'Danh sách chuẩn chưa sẵn sàng. Cần kiểm tra tại Brian Team.'};
  }

  if (!data) return { ok: true, roster: local, source: local ? 'roster-local' : 'roster-cloud-empty' };
  const roster = cloudRowToLocal(identity, data, 'roster-cloud');
  return { ok: true, roster, source: 'roster-cloud' };
}

export async function saveSharedGradebookRoster(user, workspace) {
  if (!workspace) return { ok: false, message: 'Không có lớp để lưu danh sách.' };
  const identity = makeGradebookRosterIdentity(user, workspace);
  if(identity.scope==='assigned-class')return {ok:false,blocked:true,source:'roster-master-readonly',
    message:'Danh sách chuẩn chỉ chỉnh sửa tại Brian Team.'};
  const local = saveLocalRoster(user, workspace, workspace.students || []);
  if (!isSupabaseConfigured || !supabase || !user?.id) {
    return { ok: true, offline: true, roster: local, source: 'roster-local' };
  }

  const selectResult = await supabase
    .from(ROSTER_TABLE)
    .select('roster_key,created_by')
    .eq('roster_key', identity.rosterKey)
    .maybeSingle();

  if (selectResult.error) {
    const missingTable = isMissingRosterTable(selectResult.error);
    return {
      ok: false,
      roster: local,
      source: missingTable ? 'roster-table-pending' : 'roster-cloud-error',
      message: selectResult.error.message || 'Không thể kiểm tra danh sách lớp dùng chung.',
      missingTable,
      optional: true,
    };
  }

  const now = new Date().toISOString();
  let error = null;
  if (selectResult.data) {
    ({ error } = await supabase
      .from(ROSTER_TABLE)
      .update({
        department_id: identity.departmentId,
        class_name: identity.className,
        school_year: identity.schoolYear,
        grade: identity.grade,
        students: local.students,
        updated_by: user.id,
        updated_at: now,
      })
      .eq('roster_key', identity.rosterKey));
  } else {
    ({ error } = await supabase
      .from(ROSTER_TABLE)
      .insert({
        roster_key: identity.rosterKey,
        department_id: identity.departmentId,
        class_name: identity.className,
        school_year: identity.schoolYear,
        grade: identity.grade,
        students: local.students,
        created_by: user.id,
        updated_by: user.id,
        created_at: now,
        updated_at: now,
      }));
  }

  if (error) {
    return {
      ok: false,
      roster: local,
      source: isMissingRosterTable(error) ? 'roster-table-pending' : 'roster-cloud-error',
      message: error.message || 'Không thể đồng bộ danh sách lớp dùng chung.',
      missingTable: isMissingRosterTable(error),
      optional: true,
    };
  }

  return { ok: true, roster: { ...local, updatedAt: now }, source: 'roster-cloud' };
}

export async function hydrateGradebookWithSharedRoster(user, workspace) {
  if (!workspace) return { workspace, source: 'no-workspace', roster: null };
  const result = await loadSharedGradebookRoster(user, workspace);
  if (makeGradebookRosterIdentity(user,workspace).scope==='assigned-class') {
    if(result.ok && result.source==='roster-cloud' && Array.isArray(result.roster?.students)){
      return {...result,workspace:mergeSharedRosterIntoWorkspace(workspace,result.roster.students,{authoritative:true})};
    }
    return {...result,workspace};
  }
  if (result.roster?.students?.length) {
    const hydrated = mergeSharedRosterIntoWorkspace(workspace, result.roster.students);
    // Owner-scoped private classes still support their original roster behavior.
    return {
      ...result,
      workspace: hydrated,
    };
  }

  if ((workspace.students || []).length) {
    const seed = await saveSharedGradebookRoster(user, workspace);
    return { ...seed, workspace, seeded: seed.ok };
  }

  return { ...result, workspace };
}
