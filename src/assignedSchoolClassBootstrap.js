import { AUTH_EVENT, getCurrentUser } from './utils/auth.js';
import {
  getCurrentHomeroomWorkspaceId,
  listHomeroomWorkspaces,
  loadHomeroomWorkspace,
  makeDefaultHomeroomWorkspace,
  normalizeHomeroomWorkspace,
  saveHomeroomWorkspace,
  setCurrentHomeroomWorkspaceId,
} from './utils/homeroomClassWorkspaceStore.js';
import { HOMEROOM_CLASS_TYPE, SUBJECT_CLASS_TYPE } from './utils/homeroomClassTypes.js';
import {
  normalizeSchoolClassName,
} from './utils/schoolClassRegistry.js';
import { isSupabaseConfigured, supabase } from './utils/supabase.js';
import { verifyAssignedRosterRows, reconcileVerifiedHomeroomRoster, planAssignedWorkspaceTarget } from './utils/verifiedAssignedRoster.js';
import { masterStudentActive } from './utils/schoolMasterRoster.js';

const ASSIGNED_CLASSES_RPC = 'get_my_assigned_school_classes';
const RPC_TIMEOUT_MS = 3500;
const RETRY_DELAY_MS = 1600;
const syncPromises = new Map();
let installed = false;
let retryTimer = 0;
let retryShouldPreferHomeroom = false;
let previousHomeroomRoute = false;

function text(value, fallback = '') {
  const normalized = String(value ?? '').trim();
  return normalized || fallback;
}

function userKey(user) {
  return text(user?.id || user?.authId || user?.email, 'guest').toLowerCase();
}

function isHomeroomRoute() {
  return /homeroom|chu-nhiem|gvcn/i.test(window.location.hash || '');
}

function deterministicWorkspaceId(className, schoolYear) {
  const slug = `${className}-${schoolYear}`
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '');
  return `school-${slug || 'class'}`;
}

function academicYear() {
  const today = new Date();
  const startYear = today.getMonth() >= 6 ? today.getFullYear() : today.getFullYear() - 1;
  return `${startYear}-${startYear + 1}`;
}

function withTimeout(promise, timeoutMs = RPC_TIMEOUT_MS) {
  return Promise.race([
    promise,
    new Promise((resolve) => window.setTimeout(() => resolve({
      data: null,
      error: { message: 'Timed out while loading assigned school classes.', code: 'BES_TIMEOUT' },
    }), timeoutMs)),
  ]);
}

function normalizeAssignedRow(row, user) {
  const payload = row?.class_payload && typeof row.class_payload === 'object' ? row.class_payload : {};
  const className = normalizeSchoolClassName(row?.class_name || payload.className);
  if (!className) return null;
  const assignmentType = ['homeroom', 'subject', 'managed'].includes(row?.assignment_type)
    ? row.assignment_type
    : 'subject';
  const students = Array.isArray(payload.students) ? payload.students : [];
  const activeStudentCount = students.filter(masterStudentActive).length;
  return {
    registryOwnerId: text(row?.registry_owner_id),
    registryUpdatedAt: text(row?.registry_updated_at || payload.updatedAt),
    className,
    grade: text(payload.grade, className.split('.')[0]),
    schoolYear: text(payload.schoolYear, academicYear()),
    semester: text(payload.semester, 'Học kỳ I'),
    room: text(payload.room),
    assignmentType,
    students,
    masterRosterVerified: payload.masterRosterVerified === true,
    masterRosterRevision: text(payload.masterRosterRevision),
    activeStudentCount,
    expectedCount: Number(payload.expectedCount || 0) || 0,
  };
}

export async function listAssignedSchoolClasses(user) {
  if (!isSupabaseConfigured || !supabase || !user?.id) {
    return { ok: true, offline: true, items: [] };
  }
  const result = await withTimeout(supabase.rpc(ASSIGNED_CLASSES_RPC));
  if (result?.error) {
    return {
      ok: false,
      items: [],
      message: result.error.message || 'Không tải được lớp đã phân công.',
      missingRpc: result.error.code === '42883' || /get_my_assigned_school_classes/i.test(result.error.message || ''),
    };
  }
  const byClass = new Map();
  const verifiedRows = await verifyAssignedRosterRows(supabase, result?.data || []);
  verifiedRows.forEach((row) => {
    const item = normalizeAssignedRow(row, user);
    if (!item) return;
    const current = byClass.get(item.className);
    if (!current || Date.parse(item.registryUpdatedAt || 0) >= Date.parse(current.registryUpdatedAt || 0)) {
      byClass.set(item.className, item);
    }
  });
  return { ok: true, items: [...byClass.values()] };
}

function signature(item) {
  return [
    item.registryOwnerId,
    item.className,
    item.registryUpdatedAt,
    item.masterRosterRevision,
    item.assignmentType,
    item.students.length,
    item.activeStudentCount,
  ].join('|');
}

async function loadExistingWorkspace(user, catalog, className, schoolYear) {
  const target=planAssignedWorkspaceTarget(catalog.map(item=>({...item,className:normalizeSchoolClassName(item.className)})),className,schoolYear,deterministicWorkspaceId(className,schoolYear));
  if(!target.ok)return {blocked:target.reason};
  if(!target.existing)return {workspaceId:target.workspaceId,workspace:null};
  const loaded = await loadHomeroomWorkspace(user, target.workspaceId);
  if(!loaded.ok||loaded.offline||loaded.empty||loaded.conflict||loaded.workspace?.id!==target.workspaceId||
    loaded.workspace?.status==='archived'||normalizeSchoolClassName(loaded.workspace?.classProfile?.className)!==className||
    loaded.workspace?.classProfile?.schoolYear!==schoolYear)return {blocked:'UNVERIFIED_EXISTING_WORKSPACE'};
  return {workspaceId:target.workspaceId,workspace:loaded.workspace};
}

async function syncAssignedSchoolClassWorkspacesInternal(user, options = {}) {
  const preferHomeroom = options.preferHomeroom === true;
  // Loading or saving a workspace currently persists that workspace locally and
  // may incidentally move the current-workspace pointer. Capture the user's real
  // selection before any background reconciliation so the loop itself can never
  // decide which class opens.
  const selectionBeforeSync = getCurrentHomeroomWorkspaceId(user);
  const assignmentResult = await listAssignedSchoolClasses(user, { force: true });
  if (!assignmentResult.ok || !assignmentResult.items.length) {
    if(typeof window!=='undefined'){delete window.__besAssignedHomeroomWorkspaceId;window.dispatchEvent(new CustomEvent('bes-homeroom-access-invalidated'));}
    return { ...assignmentResult, changed: 0, preferredWorkspaceId: '', homeroomWorkspaceId: '', selectionBeforeSync };
  }

  const catalogResult = await listHomeroomWorkspaces(user);
  if(!catalogResult.ok||catalogResult.offline)return {ok:false,changed:0,items:assignmentResult.items,message:'Chưa xác minh được danh mục lớp trên cloud; không tự ghi đè hồ sơ.'};
  const catalog = catalogResult.items || [];
  const occupied = new Set(catalog.map(meta=>meta.id));
  const reserved = (catalogResult.reservedWorkspaceIds || []).filter(id=>!occupied.has(id)).map(id=>({id,status:'archived',reserved:true}));
  const sorted = [...assignmentResult.items].sort((a, b) => {
    const rank = (item) => item.assignmentType === 'homeroom' ? 2 : item.assignmentType === 'subject' ? 1 : 0;
    return rank(a) - rank(b) || a.className.localeCompare(b.className, 'vi');
  });
  let changed = 0;
  const blocked = [];
  const synced = [];
  let preferredWorkspaceId = '';
  let homeroomWorkspaceId = '';

  for (const item of sorted) {
    if (!item.masterRosterVerified) { blocked.push({className:item.className, reason:"UNVERIFIED_ROSTER"}); continue; }
    const existing = await loadExistingWorkspace(user, [...catalog,...reserved], item.className, item.schoolYear);
    if(existing.blocked){blocked.push({className:item.className,reason:existing.blocked});continue;}
    const workspaceId = existing.workspaceId;
    const classType = item.assignmentType === 'homeroom'
      ? HOMEROOM_CLASS_TYPE
      : (item.assignmentType === 'managed' && existing.workspace?.classProfile?.classType
        ? existing.workspace.classProfile.classType
        : SUBJECT_CLASS_TYPE);
    // Demoting an existing homeroom workspace sanitizes parent/contact fields.
    // Do not silently erase them; a GVCN handover requires reviewed archival.
    if (existing.workspace?.classProfile?.classType === HOMEROOM_CLASS_TYPE && classType === SUBJECT_CLASS_TYPE) {
      blocked.push({className:item.className,reason:'HOMEROOM_HANDOVER_REQUIRED'});
      continue;
    }
    if (item.assignmentType === 'homeroom' && catalog.some(meta => meta.id !== workspaceId &&
      meta.status !== 'archived' && meta.classType === HOMEROOM_CLASS_TYPE)) {
      blocked.push({className:item.className,reason:'HOMEROOM_HANDOVER_REQUIRED'});
      continue;
    }
    const itemSignature = signature(item);

    if (
      existing.workspace?.schoolAssignment?.signature === itemSignature
      && existing.workspace?.classProfile?.classType === classType
      && existing.workspace?.status !== 'archived'
    ) {
      synced.push(workspaceId);
      if (item.assignmentType === 'homeroom') {
        homeroomWorkspaceId = workspaceId;
        preferredWorkspaceId = workspaceId;
      }
      continue;
    }

    const base = existing.workspace || normalizeHomeroomWorkspace({
      ...makeDefaultHomeroomWorkspace(user),
      id: workspaceId,
      classProfile: {
        ...makeDefaultHomeroomWorkspace(user).classProfile,
        className: item.className,
        grade: item.grade,
        schoolYear: item.schoolYear,
      },
    }, user);
    const importedAt = item.registryUpdatedAt || new Date().toISOString();
    let reconciled;
    try { reconciled = reconcileVerifiedHomeroomRoster(base, item); }
    catch { blocked.push({className:item.className,reason:"AMBIGUOUS_IDENTITY"}); continue; }
    const next = normalizeHomeroomWorkspace({
      ...reconciled,
      id: workspaceId,
      status: 'active',
      archivedAt: '',
      semester: item.semester,
      classProfile: {
        ...(reconciled.classProfile || {}),
        classType,
        className: item.className,
        grade: item.grade,
        schoolYear: item.schoolYear,
        room: item.room || reconciled.classProfile?.room || '',
        adviserName: text(user?.name || user?.email),
        adviserEmail: text(user?.email),
        studentCountTarget: item.activeStudentCount,
      },
      schoolAssignment: {
        source: 'school-class-registry',
        registryOwnerId: item.registryOwnerId,
        assignmentType: item.assignmentType,
        signature: itemSignature,
        masterRosterRevision: item.masterRosterRevision,
        syncedAt: new Date().toISOString(),
      },
      updatedAt: importedAt,
    }, user);

    const saved = await saveHomeroomWorkspace(next, user);
    if (saved.ok && !saved.offline) {
      changed += 1; synced.push(workspaceId);
      if (item.assignmentType === 'homeroom') {
        homeroomWorkspaceId = workspaceId; preferredWorkspaceId = workspaceId;
      }
    }
    else { blocked.push({className:item.className,reason:"WORKSPACE_SAVE_FAILED"}); }
  }

  if (!preferredWorkspaceId) preferredWorkspaceId = synced[0] || '';
  const currentExists = catalog.some((item) => item.id === selectionBeforeSync && item.status !== 'archived')
    || synced.includes(selectionBeforeSync);
  const shouldOpenHomeroom = Boolean(preferHomeroom && homeroomWorkspaceId);
  let selectedWorkspaceId = selectionBeforeSync;

  if (shouldOpenHomeroom) {
    selectedWorkspaceId = homeroomWorkspaceId;
  } else if (!currentExists || selectionBeforeSync === 'default') {
    selectedWorkspaceId = preferredWorkspaceId || selectionBeforeSync;
  }

  // Restore/commit the intended selection after all background loads and saves.
  // This neutralizes selection drift caused by persistence side effects above.
  const incidentalSelection = getCurrentHomeroomWorkspaceId(user);
  if (selectedWorkspaceId && incidentalSelection !== selectedWorkspaceId) {
    setCurrentHomeroomWorkspaceId(user, selectedWorkspaceId);
  }

  if (typeof window !== 'undefined') {
    // Always publish the authoritative homeroom id. Consumers may have mounted
    // while reconciliation was running even when no workspace payload changed.
    window.dispatchEvent(new CustomEvent('bes-school-class-assignment-synced', {
      detail: {
        changed,
        blocked,
        preferredWorkspaceId,
        homeroomWorkspaceId,
        selectedWorkspaceId,
        selectionBeforeSync,
        incidentalSelection,
        openDefaultHomeroom: shouldOpenHomeroom,
        classIds: synced,
      },
    }));
    if (changed || incidentalSelection !== selectedWorkspaceId) {
      window.dispatchEvent(new CustomEvent('bes-homeroom-store-updated'));
    }
  }

  // When entering Homeroom the server assignment is authoritative even if the
  // stored pointer was already correct. Always emit navigation: React may have
  // mounted earlier with a stale pointer and otherwise would require a reload.
  if (shouldOpenHomeroom && isHomeroomRoute()) {
    window.setTimeout(() => {
      window.dispatchEvent(new CustomEvent('bes-homeroom-command', {
        detail: {
          type: 'homeroom.navigate',
          workspaceId: homeroomWorkspaceId,
          tab: 'overview',
          // This sync can run again after the app is already open. The receiver
          // preserves the current tab when this workspace is already active.
          preserveTab: true,
          source: 'assigned-school-class-sync',
        },
      }));
    }, 0);
  }

  return {
    ok: true,
    changed,
    blocked,
    preferredWorkspaceId,
    homeroomWorkspaceId,
    selectedWorkspaceId,
    selectionBeforeSync,
    items: assignmentResult.items,
  };
}

export function syncAssignedSchoolClassWorkspaces(user, options = {}) {
  const key = `${userKey(user)}:${options.preferHomeroom === true ? 'prefer-homeroom' : 'sync-only'}`;
  if (syncPromises.has(key)) return syncPromises.get(key);
  const task = syncAssignedSchoolClassWorkspacesInternal(user, options)
    .catch((error) => ({ ok: false, changed: 0, items: [], message: error?.message || String(error) }))
    .finally(() => syncPromises.delete(key));
  syncPromises.set(key, task);
  return task;
}

export async function prepareAssignedSchoolClasses(options = {}) {
  const user = await getCurrentUser();
  if (!user?.id || user.approved === false) return { ok: true, changed: 0, items: [] };
  const preferHomeroom = options.preferHomeroom ?? isHomeroomRoute();
  return syncAssignedSchoolClassWorkspaces(user, { ...options, preferHomeroom });
}

function scheduleRetry(delay = RETRY_DELAY_MS, preferHomeroom = false) {
  retryShouldPreferHomeroom = retryShouldPreferHomeroom || preferHomeroom;
  window.clearTimeout(retryTimer);
  retryTimer = window.setTimeout(() => {
    const shouldPrefer = retryShouldPreferHomeroom;
    retryShouldPreferHomeroom = false;
    prepareAssignedSchoolClasses({ preferHomeroom: shouldPrefer }).catch(() => {});
  }, delay);
}

export function installAssignedSchoolClassSync() {
  if (installed || typeof window === 'undefined') return;
  installed = true;
  previousHomeroomRoute = isHomeroomRoute();

  window.addEventListener(AUTH_EVENT, () => scheduleRetry(250, isHomeroomRoute()));
  window.addEventListener('hashchange', () => {
    const currentHomeroomRoute = isHomeroomRoute();
    const enteringHomeroomApp = currentHomeroomRoute && !previousHomeroomRoute;
    previousHomeroomRoute = currentHomeroomRoute;
    if (currentHomeroomRoute) scheduleRetry(120, enteringHomeroomApp);
  });
  window.addEventListener('bes-school-class-registry-updated', () => scheduleRetry(120, false));
  window.addEventListener('bes-class-roster-updated', () => { if (isHomeroomRoute()) scheduleRetry(180, false); });
  window.addEventListener('online', () => { if (isHomeroomRoute()) scheduleRetry(300, false); });
  window.addEventListener('focus', () => { if (isHomeroomRoute()) scheduleRetry(400, false); });
}
