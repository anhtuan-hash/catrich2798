import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';
import { createMissingRpcCooldown } from './missingRpcCooldown.js';
import { getRuntimeClient } from '../services/runtime/core.js';
import {
  getCurrentHomeroomWorkspaceId,
  HOMEROOM_STORE_EVENT,
  loadLocalHomeroomWorkspace,
} from './homeroomStore.js';
import { APP_USAGE_EVENT, getRecentAppUsage } from './appUsage.js';
import { AUTOSAVE_EVENT } from './autosave.js';
import { RESOURCE_EVENT, loadResourceLibrary } from './resourceLibrary.js';
import {
  WORK_HUB_DELIVERY_EVENT,
  listWorkHubNotifications,
  rememberWorkHubItem,
} from './workHubDelivery.js';
import { loadVerifiedAssignedSchoolDirectory, schoolYearInVietnam } from './verifiedSchoolDirectory.js';
import { isOfficialDashboardClass, summarizeDashboardMasterHomeroom } from './dashboardMasterHomeroom.js';
import { fetchHomeroomAccess,localWorkspaceAllowed,HOMEROOM_ACCESS_EVENT } from './homeroomAccess.js';
import { isAdminRole, isDepartmentLeaderRole } from './roles.js';
import { dashboardDayOffset, dashboardLocalDayKey, isDashboardActionableTask, isDashboardSchedule, isDashboardTeachingPeriod } from './dashboardClassification.js';

const DAY = 86400000;
const DONE = new Set(['completed', 'approved', 'archived', 'cancelled']);
const WORK_LOCAL_PREFIX = 'bes-work-hub-v1093-local';
const SCHEDULE_CACHE_KEY = 'bes-system-work-schedule-cache-v1';
const DRAFT_PREFIX = 'bes-global-draft-v1084';
const WORKSPACE_EVENT = 'bes-workspace-updated';
const AI_CONFIG_SOURCE_MODULE = 'english-hub-ai-websites';
const WORK_DASHBOARD_MAX_ITEMS = 500;
// Cover current and following month, without implying earlier history is complete.
const DASHBOARD_MONTHS_AHEAD = 2;
function calendarWindow(now = new Date()) {
  return { start: new Date(now.getFullYear(), now.getMonth(), 1),
    end: new Date(now.getFullYear(), now.getMonth() + DASHBOARD_MONTHS_AHEAD, 1) };
}
const WORK_DASHBOARD_RPC = 'bes_dashboard_work_hub_v2';
const compactRpcCooldown=createMissingRpcCooldown();
const WORK_DASHBOARD_COLUMNS = [
  'id',
  'title',
  'description',
  'item_type',
  'status',
  'priority',
  'visibility',
  'owner_id',
  'created_by',
  'assignee_ids',
  'watcher_ids',
  'due_at',
  'source_module',
  'metadata',
  'created_at',
  'updated_at',
].join(',');

export const DASHBOARD_REFRESH_EVENT = 'bes-work-dashboard-refresh';
export const DASHBOARD_SOURCE_EVENTS = [
  HOMEROOM_STORE_EVENT,
  HOMEROOM_ACCESS_EVENT,
  'bes-class-roster-updated',
  'bes-school-class-registry-updated',
  APP_USAGE_EVENT,
  AUTOSAVE_EVENT,
  RESOURCE_EVENT,
  WORK_HUB_DELIVERY_EVENT,
  WORKSPACE_EVENT,
  DASHBOARD_REFRESH_EVENT,
];

const array = (value) => (Array.isArray(value) ? value : []);
const text = (value, fallback = '') => String(value ?? '').trim() || fallback;

function isHiddenSystemWorkItem(item) {
  return item?.source_module === AI_CONFIG_SOURCE_MODULE || item?.metadata?.hidden_from_work_hub === true;
}

function isScheduleWorkItem(item) {
  return item?.item_type === 'schedule' || item?.metadata?.schedule_event === true;
}

function isSharedDepartmentSchedule(item) {
  if (!isScheduleWorkItem(item)) return false;
  return item?.visibility === 'department'
    || item?.metadata?.schedule_notify_all === true
    || item?.metadata?.assignment_scope === 'department'
    || item?.metadata?.assignment_scope === 'all_teachers';
}

function parseDate(value) {
  if (!value) return null;
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? null : date;
}

function startOfDay(value = new Date()) {
  const date = parseDate(value) || new Date();
  date.setHours(0, 0, 0, 0);
  return date;
}

function addDays(value, amount) {
  const date = startOfDay(value);
  date.setDate(date.getDate() + amount);
  return date;
}

function dayDistance(value, now = new Date()) {
  // Local-calendar arithmetic must not drift at daylight-saving boundaries.
  return dashboardDayOffset(value, now);
}

export function getDashboardDueState(value, done = false, now = new Date()) {
  if (!value || done) return 'normal';
  const days = dayDistance(value, now);
  if (days === null) return 'normal';
  if (days < 0) return 'overdue';
  if (days === 0) return 'today';
  if (days <= 3) return 'soon';
  return 'normal';
}

export function formatDashboardDate(value, language = 'vi', { time = false } = {}) {
  const date = parseDate(value);
  if (!date) return language === 'vi' ? 'Chưa đặt hạn' : 'No date';
  return new Intl.DateTimeFormat(language === 'vi' ? 'vi-VN' : 'en-US', time
    ? { dateStyle: 'short', timeStyle: 'short' }
    : { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

export function dashboardDueLabel(value, done = false, language = 'vi', now = new Date()) {
  const state = getDashboardDueState(value, done, now);
  const days = dayDistance(value, now);
  if (language !== 'vi') {
    if (state === 'overdue') return `${Math.abs(days)}d overdue`;
    if (state === 'today') return 'Due today';
    if (state === 'soon') return `Due in ${days}d`;
    return formatDashboardDate(value, language);
  }
  if (state === 'overdue') return `Quá hạn ${Math.abs(days)} ngày`;
  if (state === 'today') return 'Đến hạn hôm nay';
  if (state === 'soon') return `Còn ${days} ngày`;
  return formatDashboardDate(value, language);
}

function safeLocalJson(key, fallback = null) {
  if (typeof window === 'undefined') return fallback;
  try { return JSON.parse(window.localStorage.getItem(key) || 'null') ?? fallback; }
  catch { return fallback; }
}

function readLocalWork(user) {
  return array(safeLocalJson(`${WORK_LOCAL_PREFIX}:${user?.id || user?.email || 'guest'}`, []))
    .filter((item) => !isHiddenSystemWorkItem(item));
}

function readCachedSchedule() {
  return array(safeLocalJson(SCHEDULE_CACHE_KEY, []))
    .filter((item) => !isHiddenSystemWorkItem(item) && isScheduleWorkItem(item));
}

function mergeWorkItems(...sources) {
  const map = new Map();
  sources.flatMap(array).forEach((item) => {
    if (!item || isHiddenSystemWorkItem(item)) return;
    const key = String(
      item.id
      || item.localId
      || item.metadata?.schedule_fingerprint
      || `${item.due_at || item.metadata?.schedule_start_at || ''}:${item.title || ''}`,
    );
    if (!key || key === ':') return;
    map.set(key, { ...(map.get(key) || {}), ...item });
  });
  return [...map.values()];
}

function dashboardRpcRows(data) {
  if (Array.isArray(data)) return data;
  if (Array.isArray(data?.items)) return data.items;
  return [];
}

function normalizeWork(item, user) {
  const userId = String(user?.id || '');
  const assignees = array(item?.assignee_ids).map(String);
  const watchers = array(item?.watcher_ids).map(String);
  const directlyRelated = Boolean(userId) && (
    assignees.includes(userId)
    || watchers.includes(userId)
    || String(item?.created_by || '') === userId
    || String(item?.owner_id || '') === userId
  );
  const sharedSchedule = isSharedDepartmentSchedule(item);
  const mine = directlyRelated || sharedSchedule;
  const schedule = isScheduleWorkItem(item);
  const status = text(item?.status, 'assigned');
  const entityId = item?.id || '';
  return {
    id: `work:${entityId || item?.localId || Math.random().toString(36).slice(2)}`,
    source: 'work',
    sourceLabel: schedule ? 'Lịch làm việc chung' : 'Trung tâm công việc',
    tone: item?.priority === 'urgent' ? 'danger' : item?.priority === 'high' ? 'warning' : 'work',
    title: text(item?.title, schedule ? 'Lịch làm việc chưa đặt tên' : 'Công việc chưa đặt tên'),
    description: text(item?.description || item?.metadata?.schedule_note),
    date: item?.metadata?.schedule_start_at || item?.due_at || item?.date || item?.deadline || '',
    owner: sharedSchedule
      ? text(item?.metadata?.schedule_owner_text, 'Toàn tổ')
      : mine
        ? 'Của tôi'
        : text(item?.owner_name || item?.created_by_email, 'Đồng nghiệp'),
    status,
    priority: text(item?.priority, 'normal'),
    done: DONE.has(status.toLowerCase()),
    route: 'work-hub',
    target: schedule && entityId ? `#/work-hub?view=schedule&event=${encodeURIComponent(entityId)}` : '',
    entityId,
    updatedAt: item?.updated_at || '',
    completedAt: item?.completed_at || item?.metadata?.completed_at || '',
    mine,
    sharedSchedule,
    schedule,
    raw: item,
  };
}

function normalizeResource(item) {
  return {
    id: `resource:${item?.cloudId || item?.id}`,
    source: 'resource',
    sourceLabel: 'Kho học liệu',
    tone: item?.status === 'pending' ? 'approval' : 'resource',
    title: text(item?.title || item?.fileName, 'Học liệu chưa đặt tên'),
    description: text(item?.description || item?.aiSummary || item?.category),
    date: item?.updatedAt || item?.createdAt || item?.created_at || '',
    owner: text(item?.uploaderName || item?.uploader_name),
    status: text(item?.status, 'pending'),
    done: item?.status === 'approved',
    route: 'resource-library',
    entityId: item?.cloudId || item?.id || '',
    raw: item,
  };
}

function collectDrafts(user) {
  if (typeof window === 'undefined') return [];
  const token = text(user?.id || user?.email, 'guest').replace(/[^a-zA-Z0-9._/-]+/g, '-').slice(0, 180);
  const prefix = `${DRAFT_PREFIX}:${token}:`;
  const drafts = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key?.startsWith(prefix)) continue;
    const value = safeLocalJson(key);
    if (!value || typeof value !== 'object') continue;
    const route = key.slice(prefix.length);
    drafts.push({
      id: `draft:${route}`,
      target: `#/${route}`,
      title: text(value.titleVi || value.title || value.formTitle || route),
      icon: 'DR',
      accent: '#d86f38',
      updatedAt: value.savedAt || value.updatedAt || 0,
      kind: 'draft',
    });
  }
  return drafts.sort((a, b) => new Date(b.updatedAt || 0) - new Date(a.updatedAt || 0)).slice(0, 5);
}

function attendanceRows(workspace, isoDate) {
  const daily = workspace?.attendance?.[isoDate];
  if (Array.isArray(daily)) return daily;
  if (daily && typeof daily === 'object') return Object.values(daily);
  return Object.entries(workspace?.attendanceSessions || {})
    .filter(([key]) => key.startsWith(isoDate))
    .flatMap(([, value]) => array(value?.rows || value));
}

function buildHomeroom(workspace, now = new Date(), masterSummary = null) {
  if (!workspace) return null;
  // Attendance is keyed by the local school day, not UTC (which can lag in Viet Nam).
  const iso = dashboardLocalDayKey(now);
  const students = array(workspace.students).filter((item) => item?.active !== false);
  const absentToday = attendanceRows(workspace, iso).filter((row) => {
    const status = text(row?.status || row?.attendance).toLowerCase();
    return ['absent', 'vắng', 'unexcused', 'excused', 'late'].includes(status);
  }).length;
  const reminders = array(workspace.reminders).filter((item) => !item?.done && item?.status !== 'done');
  const alerts = array(workspace.alerts).filter((item) => !item?.resolved && item?.status !== 'resolved');
  const upcoming = array(workspace.schedule).filter((item) => {
    const days = dayDistance(item?.date || item?.startAt, now);
    return days !== null && days >= 0 && days <= 14;
  });
  return {
    className: text(workspace.classProfile?.className, 'Lớp chủ nhiệm'),
    studentCount: students.length,
    absentToday,
    reminders: reminders.length,
    alerts: alerts.length,
    upcoming,
    route: 'homeroom',
    ...(masterSummary || {}),
  };
}

async function loadWork(user, now = new Date()) {
  const localItems = mergeWorkItems(readLocalWork(user), readCachedSchedule());
  const client = getRuntimeClient();
  if (client && user?.id) {
    try {
      const { start: rangeStart, end: rangeEnd } = calendarWindow(now);
      const probeCompactRpc=!mainSiteModulesDisabled || compactRpcCooldown.shouldProbe();
      const compactResult = probeCompactRpc ? await client.rpc(WORK_DASHBOARD_RPC, {
        p_range_start: rangeStart.toISOString(),
        p_range_end: rangeEnd.toISOString(),
        p_recent_limit: WORK_DASHBOARD_MAX_ITEMS,
        p_upcoming_limit: WORK_DASHBOARD_MAX_ITEMS,
      }) : null;
      if(mainSiteModulesDisabled && probeCompactRpc)compactRpcCooldown.observe(compactResult?.error);
      if (compactResult && !compactResult.error) {
        const rows = dashboardRpcRows(compactResult.data);
        return {
          items: mergeWorkItems(localItems, rows),
          source: 'cloud-compact',
          // The compact RPC is intentionally bounded. Flag possible truncation.
          limited: rows.length >= WORK_DASHBOARD_MAX_ITEMS,
        };
      }

      // Preserve the complete Dashboard on older databases or during a staged rollout.
      const [summaryResult, upcomingResult] = await Promise.all([
        client
          .from('work_hub_items')
          .select(WORK_DASHBOARD_COLUMNS)
          .order('updated_at', { ascending: false })
          .limit(WORK_DASHBOARD_MAX_ITEMS),
        client
          .from('work_hub_items')
          .select(WORK_DASHBOARD_COLUMNS)
          .gte('due_at', rangeStart.toISOString())
          .lt('due_at', rangeEnd.toISOString())
          .order('due_at', { ascending: true })
          .limit(WORK_DASHBOARD_MAX_ITEMS),
      ]);
      if (!summaryResult.error || !upcomingResult.error) {
        const cloudItems = mergeWorkItems(summaryResult.data || [], upcomingResult.data || []);
        return {
          items: mergeWorkItems(localItems, cloudItems),
          source: summaryResult.error || upcomingResult.error ? 'cloud-partial-fallback' : 'cloud-fallback',
          limited: (summaryResult.data || []).length >= WORK_DASHBOARD_MAX_ITEMS
            || (upcomingResult.data || []).length >= WORK_DASHBOARD_MAX_ITEMS
            || Boolean(summaryResult.error || upcomingResult.error),
        };
      }
    } catch { /* local fallback */ }
  }
  return { items: localItems, source: localItems.length ? 'local' : 'empty' };
}

async function loadResources() {
  const local = loadResourceLibrary();
  return { items: array(local?.items).map(normalizeResource), source: array(local?.items).length ? 'local' : 'empty' };
}

async function loadHomeroom(user, now) {
  if (!user?.id) return { workspace: null, source: 'empty' };
  const id = getCurrentHomeroomWorkspaceId(user);
  const workspace = loadLocalHomeroomWorkspace(user, id);
  if (!workspace) return { workspace: null, source: 'empty' };
  const access=await fetchHomeroomAccess(getRuntimeClient(),user);
  if(!localWorkspaceAllowed(access,workspace))return {workspace:null,source:'homeroom-access-revoked'};
  if (!isOfficialDashboardClass(workspace)) return { workspace, source: 'local-private-summary' };
  if (workspace.classProfile?.schoolYear !== schoolYearInVietnam(now)) return { workspace: null, source: 'historical' };
  // Failed verification must not expose a cached official roster or class timeline
  // after a homeroom reassignment; sourceErrors reports any network/RPC failure.
  const directory = await loadVerifiedAssignedSchoolDirectory(getRuntimeClient(), { year: schoolYearInVietnam(now) });
  const masterSummary = summarizeDashboardMasterHomeroom(workspace, directory, dashboardLocalDayKey(now), now);
  return masterSummary ? { workspace, masterSummary, source: 'brian-team-master-v2+local-records' }
    : { workspace: null, source: 'master-homeroom-unverified' };
}

function workflowHealth(items, now = new Date()) {
  const open = items.filter((item) => !item.done);
  const completed = items.length - open.length;
  return {
    progress: items.length ? Math.round((completed / items.length) * 100) : 0,
    open: open.length,
    overdue: open.filter((item) => getDashboardDueState(item.date, false, now) === 'overdue').length,
    pending: items.filter((item) => item.status === 'submitted').length,
    completed,
    total: items.length,
  };
}

export function createEmptyDashboardSnapshot(currentUser) {
  const leader = isAdminRole(currentUser?.role) || isDepartmentLeaderRole(currentUser?.role);
  return {
    generatedAt: '',
    role: leader ? 'leader' : 'teacher',
    leader,
    admin: isAdminRole(currentUser?.role),
    stats: { today: 0, todayEvents: 0, overdue: 0, mineOverdue: 0, dueSoon: 0, mineDueSoon: 0, openTasks: 0, mineOpenTasks: 0, pendingApproval: 0, upcoming: 0, notifications: 0 },
    coverageLimited: false,
    timeline: [],
    attention: [],
    professional: [],
    approvals: [],
    continueItems: [],
    recentResources: [],
    homeroom: null,
    workflowHealth: { progress: 0, open: 0, overdue: 0, pending: 0, completed: 0, total: 0 },
    notifications: [],
    sourceErrors: [],
    calendarCoverage: null,
    sources: { workHub: 'loading', resources: 'loading', homeroom: 'loading' },
  };
}

export async function loadDashboardSnapshot(currentUser, now = new Date()) {
  const leader = isAdminRole(currentUser?.role) || isDepartmentLeaderRole(currentUser?.role);
  const sourceErrors = [];
  const settled = await Promise.allSettled([
    loadWork(currentUser, now),
    loadResources(),
    loadHomeroom(currentUser, now),
    listWorkHubNotifications(currentUser?.id, 30),
  ]);
  const value = (index, fallback, source) => {
    const result = settled[index];
    if (result.status === 'fulfilled') return result.value;
    sourceErrors.push({ source, message: result.reason?.message || String(result.reason || source) });
    return fallback;
  };
  const workResult = value(0, { items: mergeWorkItems(readLocalWork(currentUser), readCachedSchedule()), source: 'local' }, 'workHub');
  const resourceResult = value(1, { items: [], source: 'empty' }, 'resources');
  const homeroomResult = value(2, { workspace: null, source: 'empty' }, 'homeroom');
  const notifications = value(3, [], 'notifications');
  const workItems = array(workResult.items).filter((item) => !isHiddenSystemWorkItem(item)).map((item) => normalizeWork(item, currentUser));
  const relevantWork = leader ? workItems : workItems.filter((item) => item.mine);
  const resources = array(resourceResult.items);
  const homeroom = buildHomeroom(homeroomResult.workspace, now, homeroomResult.masterSummary);
  const homeroomTimeline = array(homeroom?.upcoming).map((item, index) => ({
    id: `homeroom:schedule:${item?.id || index}`,
    source: 'homeroom', sourceLabel: homeroom.className, tone: 'homeroom',
    title: text(item?.title || item?.name, 'Lịch lớp'),
    description: text(item?.description || item?.note),
    date: item?.date || item?.startAt || '', owner: '', status: text(item?.status),
    done: item?.status === 'completed', route: 'homeroom', entityId: item?.id || '',
  }));
  const { start: scheduleStart, end: scheduleEnd } = calendarWindow(now);
  const timeline = [...relevantWork.filter((item) => item.schedule || !item.done), ...homeroomTimeline]
    .filter((item) => !isDashboardTeachingPeriod(item))
    .filter((item) => {
      const date = parseDate(item.date);
      return date && date.getTime() >= scheduleStart.getTime() && date.getTime() < scheduleEnd.getTime();
    })
    .sort((a, b) => (parseDate(a.date)?.getTime() || 0) - (parseDate(b.date)?.getTime() || 0));
  // Only unfinished work items belong to the task/overdue cards. A calendar
  // event does not become a missed task when its start time passes. Resources
  // pending review appear in the separate approval bucket, not in overdue.
  const allAttention = relevantWork.filter(isDashboardActionableTask);
  const completedWork = relevantWork.filter((item) => !isDashboardSchedule(item) && item.done);
  const attention = [...allAttention].sort((a, b) => {
    const rank = { overdue: 0, today: 1, soon: 2, normal: 3 };
    return rank[getDashboardDueState(a.date, a.done, now)] - rank[getDashboardDueState(b.date, b.done, now)]
      || (parseDate(a.date)?.getTime() || Number.MAX_SAFE_INTEGER) - (parseDate(b.date)?.getTime() || Number.MAX_SAFE_INTEGER);
  });
  const allApprovals = leader
    ? [...resources.filter((item) => item.status === 'pending'), ...relevantWork.filter((item) => !isDashboardSchedule(item) && item.status === 'submitted')]
    : [];
  const approvals = allApprovals;
  const drafts = collectDrafts(currentUser);
  const recentApps = getRecentAppUsage(currentUser, 8);
  const continueMap = new Map();
  [...drafts, ...recentApps].forEach((item) => {
    const target = item.target || '#/apps';
    if (!continueMap.has(target)) continueMap.set(target, {
      id: item.id || target, target,
      title: text(item.titleVi || item.title, 'Tiếp tục công việc'),
      icon: text(item.icon, 'GO'), accent: item.accent || item.color || '#315fc4',
      updatedAt: item.savedAt || item.lastActiveAt || item.lastUsedAt || item.openedAt || 0,
      kind: item.kind || 'workspace',
    });
  });
  // Count across the full permitted dataset, before truncating items for display.
  const stats = {
    today: allAttention.filter((item) => getDashboardDueState(item.date, item.done, now) === 'today').length,
    todayEvents: timeline.filter((item) => dayDistance(item.date, now) === 0).length,
    overdue: allAttention.filter((item) => getDashboardDueState(item.date, item.done, now) === 'overdue').length,
    urgentOpen: allAttention.filter((item) => ['urgent', 'high'].includes(item.priority)).length,
    mineOverdue: allAttention.filter((item) => item.mine && getDashboardDueState(item.date, item.done, now) === 'overdue').length,
    dueSoon: allAttention.filter((item) => getDashboardDueState(item.date, item.done, now) === 'soon').length,
    mineDueSoon: allAttention.filter((item) => item.mine && getDashboardDueState(item.date, item.done, now) === 'soon').length,
    openTasks: allAttention.length,
    completedTasks: completedWork.length,
    totalTasksInView: allAttention.length + completedWork.length,
    mineOpenTasks: allAttention.filter((item) => item.mine).length,
    pendingApproval: allApprovals.length,
    upcoming: timeline.length,
    notifications: array(notifications).length,
  };
  return {
    generatedAt: new Date().toISOString(),
    role: leader ? 'leader' : 'teacher', leader, admin: isAdminRole(currentUser?.role),
    stats, timeline, attention,
    coverageLimited: Boolean(workResult.limited),
    calendarCoverage: { start: scheduleStart.toISOString(), end: scheduleEnd.toISOString(), limited: Boolean(workResult.limited) },
    professional: [...relevantWork].sort((a, b) => (parseDate(b.raw?.updated_at || b.date)?.getTime() || 0) - (parseDate(a.raw?.updated_at || a.date)?.getTime() || 0)).slice(0, 10),
    approvals,
    continueItems: [...continueMap.values()].sort((a, b) => Number(b.updatedAt || 0) - Number(a.updatedAt || 0)).slice(0, 6),
    recentResources: [...resources].sort((a, b) => (parseDate(b.date)?.getTime() || 0) - (parseDate(a.date)?.getTime() || 0)).slice(0, 6),
    homeroom,
    workflowHealth: workflowHealth(relevantWork.filter((item) => !isDashboardSchedule(item)), now),
    notifications: array(notifications), sourceErrors,
    sources: { workHub: workResult.source, resources: resourceResult.source, homeroom: homeroomResult.source },
  };
}

export function openDashboardTarget(item) {
  if (!item) return;
  if (item.route === 'work-hub' && item.entityId) rememberWorkHubItem(item.entityId);
  const target = item.target || (item.route ? `#/${item.route}` : '#/dashboard');
  if (window.location.hash === target) window.dispatchEvent(new CustomEvent(DASHBOARD_REFRESH_EVENT));
  else window.location.hash = target;
}

