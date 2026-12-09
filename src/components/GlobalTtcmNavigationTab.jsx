import React, { useCallback, useEffect, useId, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { getRuntimeClient, subscribeTable } from '../services/runtime/core.js';
import { useRuntimeCore } from '../services/runtime/useRuntimeCore.js';
import { isDepartmentLeaderRole, normalizeSystemRole, SYSTEM_ROLES } from '../utils/roles.js';
import { buildTeacherHistory } from '../utils/ttcmTeacherHistory.js';
import {
  WORK_HUB_ATTACHMENT_ACCEPT,
  WORK_HUB_MAX_ATTACHMENTS,
  createWorkHubAttachmentEditUrl,
  replaceSandboxAttachment,
  createWorkHubAttachmentUrl,
  downloadWorkHubAttachment,
  fetchWorkHubAttachmentBlob,
  getWorkHubAttachmentExtension,
  removeWorkHubSubmissionFiles,
  uploadWorkHubSubmissionFiles,
  validateWorkHubFiles,
} from '../utils/workHubDelivery.js';
import GlobalWorkScheduleCompatibleCenter from './GlobalWorkScheduleCompatibleCenter.jsx';
import PersonnelLookup from './PersonnelLookupGoogleV2.jsx';
import './GlobalWorkScheduleModern.css';
import './GlobalTtcmNavigationTab.css';
import './GlobalTtcmMultiAttachments.css';
import './GlobalTtcmPersonnel.css';
import './GlobalTtcmTeacherHistory.css';
import './GlobalTtcmTeacherReaderV2.css';
import './GlobalTtcmColorfulScheduleV2.css';
import './TtcmStandaloneApp.css';

const SIMULATED_WORK_SESSION=Object.freeze({user:Object.freeze({id:'offline-demo-admin'})});
const WORK_ITEM_COLUMNS = 'id,title,description,item_type,status,priority,visibility,owner_id,created_by,assignee_ids,watcher_ids,due_at,attachments,metadata,source_module,created_at,updated_at,submitted_at,reviewed_at,completed_at';
const LOCAL_FEED_PREFIX = 'bes-ttcm-feed-v1';
const READ_PREFIX = 'bes-ttcm-read-v1';

const CONTENT_TYPES = [
  { id: 'announcement', label: 'Thông báo', helper: 'Thông tin chỉ cần đọc', glyph: 'campaign', action: false },
  { id: 'resource', label: 'Gửi tài liệu', helper: 'Tệp dùng chung của tổ', glyph: 'folder', action: false },
  { id: 'feedback', label: 'Xin góp ý', helper: 'Giáo viên phản hồi ngay tại TTCM', glyph: 'edit', action: true },
  { id: 'acknowledgement', label: 'Yêu cầu xác nhận', helper: 'Cần xác nhận đã nhận', glyph: 'check', action: true },
  { id: 'task', label: 'Yêu cầu thực hiện', helper: 'Theo dõi và phản hồi ngay tại TTCM', glyph: 'task', action: true },
];

const HISTORY_FILE_FILTERS = [
  { id: 'all', label: 'Tất cả' },
  { id: 'first', label: 'Lần đầu' },
  { id: 'resubmitted', label: 'Nộp lại' },
  { id: 'pdf', label: 'PDF' },
  { id: 'word', label: 'Word' },
  { id: 'sheet', label: 'Excel' },
  { id: 'archive', label: 'ZIP/RAR' },
];

const GLYPHS = {
  campaign: 'M3 10v4h3l4 4V6L6 10H3Zm9-3.5v11l7 3V3.5l-7 3Z',
  folder: 'M3 5h7l2 2h9v12H3V5Zm2 4v8h14V9H5Z',
  edit: 'm4 16.5 9.9-9.9 3.5 3.5-9.9 9.9H4v-3.5ZM15.3 5.2l1.5-1.5a1 1 0 0 1 1.4 0l2.1 2.1a1 1 0 0 1 0 1.4l-1.5 1.5-3.5-3.5Z',
  check: 'm9.2 17.2-5-5 1.4-1.4 3.6 3.6 8.9-8.9 1.4 1.4-10.3 10.3Z',
  task: 'M5 3h14v18H5V3Zm3 4v2h8V7H8Zm0 4v2h8v-2H8Zm0 4v2h5v-2H8Z',
  bell: 'M12 22a2.4 2.4 0 0 0 2.3-2h-4.6a2.4 2.4 0 0 0 2.3 2Zm7-5H5l1.7-2.6V10a5.3 5.3 0 0 1 10.6 0v4.4L19 17Z',
  close: 'm6.4 5 5.6 5.6L17.6 5 19 6.4 13.4 12l5.6 5.6-1.4 1.4-5.6-5.6L6.4 19 5 17.6l5.6-5.6L5 6.4 6.4 5Z',
  add: 'M11 5h2v6h6v2h-6v6h-2v-6H5v-2h6V5Z',
  refresh: 'M18.4 5.6A8 8 0 1 0 20 14h-2.1a6 6 0 1 1-1-6.8L14 10h7V3l-2.6 2.6Z',
  people: 'M8 11a3 3 0 1 0 0-6 3 3 0 0 0 0 6Zm8-1a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5ZM8 13c-3.3 0-6 1.7-6 3.8V20h12v-3.2C14 14.7 11.3 13 8 13Zm8 0c-.8 0-1.6.1-2.3.3 1.4 1 2.3 2.2 2.3 3.5V20h6v-2.8c0-2.3-2.7-4.2-6-4.2Z',
  arrow: 'm10 6 6 6-6 6-1.4-1.4 4.6-4.6-4.6-4.6L10 6Z',
  download: 'M11 3h2v9l3-3 1.4 1.4L12 15.8l-5.4-5.4L8 9l3 3V3ZM5 18h14v2H5v-2Z',
  eye: 'M12 5c-5.5 0-9.5 5-10 7 .5 2 4.5 7 10 7s9.5-5 10-7c-.5-2-4.5-7-10-7Zm0 11a4 4 0 1 1 0-8 4 4 0 0 1 0 8Zm0-2a2 2 0 1 0 0-4 2 2 0 0 0 0 4Z',
  delete: 'M7 21a2 2 0 0 1-2-2V7h14v12a2 2 0 0 1-2 2H7Zm1-11v8h2v-8H8Zm6 0v8h2v-8h-2ZM8 4l1-1h6l1 1h4v2H4V4h4Z',
  calendar: 'M19 4h-1V2h-2v2H8V2H6v2H5c-1.1 0-2 .9-2 2v14h18V6c0-1.1-.9-2-2-2Zm0 16H5V9h14v11Z',
  history: 'M13 3a9 9 0 1 1-8.2 5.3L2 11V4h7L6.3 6.7A7 7 0 1 0 13 5v4h-2V3h2Zm-1 7h2v4.2l3 1.8-1 1.7-4-2.4V10Z',
};

function Icon({ name, size = 20 }) {
  return <svg className="ttcm-m3-icon" width={size} height={size} viewBox="0 0 24 24" aria-hidden="true"><path d={GLYPHS[name] || GLYPHS.task} /></svg>;
}

function localFeedKey(user) { return `${LOCAL_FEED_PREFIX}:${user?.id || user?.email || 'guest'}`; }
function readKey(user) { return `${READ_PREFIX}:${user?.id || user?.email || 'guest'}`; }
function readLocalItems(user) {
  try { const parsed = JSON.parse(localStorage.getItem(localFeedKey(user)) || '[]'); return Array.isArray(parsed) ? parsed : []; }
  catch { return []; }
}
function writeLocalItems(user, items) { try { localStorage.setItem(localFeedKey(user), JSON.stringify(items.slice(0, 180))); } catch { /* optional */ } }
function readReadIds(user) {
  try { const parsed = JSON.parse(localStorage.getItem(readKey(user)) || '[]'); return new Set(Array.isArray(parsed) ? parsed.map(String) : []); }
  catch { return new Set(); }
}
function writeReadIds(user, ids) { try { localStorage.setItem(readKey(user), JSON.stringify([...ids].slice(-500))); } catch { /* optional */ } }
function uniqueIds(values = []) { return [...new Set((values || []).filter(Boolean).map(String))]; }
function userIsAssignee(item, userId) { return Boolean(userId && uniqueIds(item?.assignee_ids).includes(String(userId))); }
function normalizeRole(value) { return String(value || '').trim().toLowerCase().replace(/[\s-]+/g, '_'); }
function departmentKey(person) {
  return String(person?.department_id || person?.department || person?.subject_group || person?.group_name || person?.subject || '').trim().toLowerCase();
}
function normalizePerson(profile) {
  return {
    id: profile?.id || profile?.user_id || profile?.profile_id || '',
    name: profile?.full_name || profile?.name || profile?.email || 'Giáo viên',
    email: profile?.email || '', role: profile?.role || 'teacher',
    department_id: profile?.department_id || profile?.departmentId || '',
    department: profile?.department || profile?.department_name || '',
    subject_group: profile?.subject_group || profile?.team || profile?.group_name || '',
    subject: profile?.subject || '',
  };
}
function formatDate(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' }).format(date);
}
function formatReaderTimestamp(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  const dayMonth = new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit' }).format(date);
  const time = new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(date);
  return dayMonth + ' · ' + time;
}
function formatFullDate(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit' }).format(date);
}
function formatHistoryDate(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}
function formatHistoryTime(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat('vi-VN', { hour: '2-digit', minute: '2-digit' }).format(date);
}
function historyRelativeLabel(value) {
  const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  const diffDays = Math.max(0, Math.floor((Date.now() - date.getTime()) / 86400000));
  if (diffDays === 0) return 'hôm nay';
  if (diffDays === 1) return '1 ngày trước';
  if (diffDays < 31) return `${diffDays} ngày trước`;
  return '';
}
function historySchoolYearLabel(value) { return String(value || '').replace('-', '–'); }
function historyItemTypeClass(label) {
  if (label === 'Yêu cầu thực hiện') return 'task';
  if (label === 'Xin góp ý') return 'feedback';
  if (label === 'Yêu cầu xác nhận') return 'acknowledgement';
  if (label === 'Tài liệu') return 'resource';
  if (label === 'Thông báo') return 'announcement';
  return 'content';
}
function historyFileClass(ext) {
  const value = String(ext || '').toLowerCase();
  if (value === 'pdf') return 'pdf';
  if (['doc', 'docx', 'odt', 'rtf'].includes(value)) return 'doc';
  if (['xls', 'xlsx', 'csv', 'ods'].includes(value)) return 'sheet';
  if (['ppt', 'pptx', 'odp'].includes(value)) return 'slides';
  if (['zip', 'rar', '7z', 'tar', 'gz'].includes(value)) return 'archive';
  return 'file';
}
function historyBodyNeedsExpansion(value) {
  const body = String(value || '');
  return body.length > 170 || body.split(/\r?\n/).length > 3;
}
function dateTimeLocalValue(value) {
  if (!value) return ''; const date = new Date(value); if (Number.isNaN(date.getTime())) return '';
  const local = new Date(date.getTime() - date.getTimezoneOffset() * 60000); return local.toISOString().slice(0, 16);
}
function dueLabel(value) {
  if (!value) return ''; const due = new Date(value); if (Number.isNaN(due.getTime())) return '';
  const ms = due.getTime() - Date.now(); if (ms <= 0) return 'Đã đến hạn';
  const days = Math.floor(ms / 86400000); const hours = Math.floor((ms % 86400000) / 3600000);
  if (days > 0) return `Còn ${days} ngày`; if (hours > 0) return `Còn ${hours} giờ`; return 'Sắp đến hạn';
}
function typeForItem(item) {
  const kind = item?.metadata?.ttcm_kind || String(item?.item_type || '').replace(/^ttcm_/, '');
  return CONTENT_TYPES.find((entry) => entry.id === kind) || CONTENT_TYPES[0];
}
function isActionItem(item) { return Boolean(item?.metadata?.ttcm_action_required || typeForItem(item).action); }
function isDoneItem(item) { return ['completed', 'approved', 'archived'].includes(String(item?.status || '').toLowerCase()); }
function isOverdueItem(item) { const due = item?.due_at ? new Date(item.due_at).getTime() : 0; return Boolean(due && due <= Date.now() && !isDoneItem(item)); }
function formatFileSize(value) {
  const bytes = Number(value || 0); if (!bytes) return '';
  if (bytes < 1024) return `${bytes} B`; if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(bytes >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}
function selectedFileKey(file) { return `${file?.name || ''}:${Number(file?.size || 0)}:${Number(file?.lastModified || 0)}`; }

export default function GlobalTtcmNavigationTab({ currentUser, language = 'vi', route, ttcmPageAllowed = false }) {
  const liveRuntime = useRuntimeCore();
  const runtime = currentUser?.sandbox===true ? {...liveRuntime,ready:true,session:SIMULATED_WORK_SESSION} : liveRuntime;
  const client = getRuntimeClient();
  const [host, setHost] = useState(null);
  const [pageHost, setPageHost] = useState(null);
  const open = route === 'work-hub' && ttcmPageAllowed;
  const [composeOpen, setComposeOpen] = useState(false);
  const [editingId, setEditingId] = useState('');
  const [workspaceView, setWorkspaceView] = useState('feed');
  const [selectedItemId, setSelectedItemId] = useState('');
  const [responseItem, setResponseItem] = useState(null);
  const [responseText, setResponseText] = useState('');
  const [responseFiles, setResponseFiles] = useState([]);
  const [responses, setResponses] = useState([]);
  const [responseViewerItem, setResponseViewerItem] = useState(null);
  const [fileViewer, setFileViewer] = useState(null);
  const [items, setItems] = useState(() => readLocalItems(currentUser));
  const [people, setPeople] = useState([]);
  const [historyTeacherId, setHistoryTeacherId] = useState('');
  const [historyQuery, setHistoryQuery] = useState('');
  const [historySchoolYear, setHistorySchoolYear] = useState('');
  const [historyFileFilter, setHistoryFileFilter] = useState('all');
  const [expandedHistoryIds, setExpandedHistoryIds] = useState(() => new Set());
  const [readIds, setReadIds] = useState(() => readReadIds(currentUser));
  const [filter, setFilter] = useState('all');
  const [feedQuery, setFeedQuery] = useState('');
  const [feedSort, setFeedSort] = useState('newest');
  const [feedExpanded, setFeedExpanded] = useState(false);
  const [kind, setKind] = useState('announcement');
  const [title, setTitle] = useState('');
  const [description, setDescription] = useState('');
  const [dueAt, setDueAt] = useState('');
  const [files, setFiles] = useState([]);
  const [selectedRecipients, setSelectedRecipients] = useState([]);
  const [recipientQuery, setRecipientQuery] = useState('');
  const [busy, setBusy] = useState(false);
  const [downloadAllBusyId, setDownloadAllBusyId] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [notice, setNotice] = useState('');
  const rootRef = useRef(null);
  const composerRef = useRef(null);
  const composerTitleId = useId();

  const systemRole = normalizeSystemRole(currentUser?.role, SYSTEM_ROLES.GUEST);
  const allowed = Boolean(currentUser && [SYSTEM_ROLES.ADMIN, SYSTEM_ROLES.DEPARTMENT_HEAD, SYSTEM_ROLES.TEACHER].includes(systemRole));
  const manager = isDepartmentLeaderRole(currentUser?.role);
  useEffect(() => {
    if (typeof document === 'undefined') return undefined;
    const findHost = () => {
      const nextHost = document.querySelector('.brian-nav__utility-ttcm');
      setHost((current) => current === nextHost ? current : nextHost);
      const nextPage = document.getElementById('ttcm-app-host');
      setPageHost(current => current === nextPage ? current : nextPage);
    };
    findHost(); const frame = window.requestAnimationFrame(findHost);
    const observer = new MutationObserver(findHost); observer.observe(document.body, { childList: true, subtree: true });
    return () => { window.cancelAnimationFrame(frame); observer.disconnect(); };
  }, []);

  useEffect(() => {
    const openTtcm = (event) => {
      const requestedView = event?.detail?.view;
      const nextView = ['schedule', 'personnel', 'history'].includes(requestedView) ? requestedView : 'feed';
      setWorkspaceView(nextView); setFilter(manager ? 'all' : 'unread'); setSelectedItemId('');
      if (!allowed) return;
      setComposeOpen(false); setError('');
      if (route !== 'work-hub') window.location.hash = '#/work-hub?view=' + nextView;
    };
    window.addEventListener('bes-ttcm-open', openTtcm);
    try {
      const pending = window.sessionStorage.getItem('bes-ttcm-open-on-load');
      if (pending) { window.sessionStorage.removeItem('bes-ttcm-open-on-load'); window.setTimeout(() => openTtcm({ detail: { view: pending } }), 0); }
    } catch { /* optional */ }
    return () => window.removeEventListener('bes-ttcm-open', openTtcm);
  }, [manager, allowed, route]);

  useEffect(() => {
    if (!open) { setComposeOpen(false); setResponseItem(null); setResponseViewerItem(null); setFileViewer(null); return; }
    const view = new URLSearchParams(window.location.hash.split('?')[1] || '').get('view');
    setWorkspaceView(['schedule','personnel','history'].includes(view) ? view : 'feed');
    setFilter(manager ? 'all' : 'unread'); setSelectedItemId('');
  }, [open, manager]);

  useEffect(() => {
    if (!open || typeof window === 'undefined') return undefined;
    const frame = window.requestAnimationFrame(() => {
      rootRef.current?.querySelectorAll('.ttcm-reader-list-scroll,.ttcm-reader-detail-scroll,.ttcm-editorial-rail').forEach(node => {node.scrollTop = 0;});
    });
    return () => window.cancelAnimationFrame(frame);
  }, [open, workspaceView]);

  useEffect(() => {
    if (!open || workspaceView !== 'feed') return;
    const list = rootRef.current?.querySelector('.ttcm-reader-list-scroll');
    if (list) list.scrollTop = 0;
    setFeedExpanded(false);
  }, [open, workspaceView, filter, feedSort, feedQuery]);

  useEffect(() => {
    if (!open || workspaceView !== 'feed') return;
    const detail = rootRef.current?.querySelector('.ttcm-reader-detail-scroll');
    if (detail) detail.scrollTop = 0;
  }, [open, workspaceView, selectedItemId]);

  useEffect(() => { setItems(readLocalItems(currentUser)); setReadIds(readReadIds(currentUser)); }, [currentUser?.id, currentUser?.email]);
  useEffect(() => () => { if (fileViewer?.objectUrl) URL.revokeObjectURL(fileViewer.objectUrl); }, [fileViewer?.objectUrl]);

  const loadFeed = useCallback(async ({ silent = false } = {}) => {
    if (!allowed || !currentUser?.id) return;
    if (!silent) setLoading(true); setError('');
    try {
      if (!client || !runtime.ready || !runtime.session) { setItems(readLocalItems(currentUser)); return; }
      const { data, error: loadError } = await client.from('work_hub_items').select(WORK_ITEM_COLUMNS)
        .eq('source_module', 'ttcm').order('created_at', { ascending: false }).limit(180);
      if (loadError) throw loadError;
      const visible = (data || []).filter((item) => {
        const assignees = uniqueIds(item.assignee_ids);
        if (manager) return item.created_by === currentUser.id || item.owner_id === currentUser.id || assignees.includes(currentUser.id);
        return assignees.includes(currentUser.id) || item.owner_id === currentUser.id;
      });
      setItems(visible); writeLocalItems(currentUser, visible);
    } catch (loadError) {
      setError(loadError?.message || 'Không thể đồng bộ kênh TTCM.'); setItems(readLocalItems(currentUser));
    } finally { if (!silent) setLoading(false); }
  }, [allowed, client, currentUser, manager, runtime.ready, runtime.session]);

  const loadResponses = useCallback(async () => {
    if (!manager || !client || !runtime.ready || !runtime.session) { setResponses([]); return; }
    const actionIds = items.filter(isActionItem).map((item) => item.id).filter(Boolean);
    if (!actionIds.length) { setResponses([]); return; }
    const { data, error: responseError } = await client.from('work_hub_comments')
      .select('id,item_id,author_id,body,comment_type,attachments,created_at').in('item_id', actionIds).order('created_at', { ascending: true });
    if (!responseError) setResponses(data || []);
  }, [client, items, manager, runtime.ready, runtime.session]);

  const loadPeople = useCallback(async () => {
    if (!manager || !client || !runtime.ready || !runtime.session) return;
    const attempts = ['id,full_name,email,role,department_id,department,subject_group,subject','id,full_name,email,role,department_id','id,full_name,email,role','id,email,role','user_id,full_name,email,role,department_id','profile_id,full_name,email,role,department_id'];
    let profiles = null;
    for (const columns of attempts) {
      const { data, error: peopleError } = await client.from('profiles').select(columns).limit(500);
      if (!peopleError) { profiles = data || []; break; }
      if (!/column .* does not exist|42703/i.test(peopleError.message || '')) break;
    }
    if (profiles) setPeople(profiles.map(normalizePerson).filter((person) => person.id));
  }, [client, manager, runtime.ready, runtime.session]);

  useEffect(() => {
    if (!allowed) return undefined;
    loadFeed({ silent: true }); if (manager) loadPeople();
    return subscribeTable({ key: `ttcm-feed-${currentUser?.id || 'guest'}`, table: 'work_hub_items', filter: 'source_module=eq.ttcm', onChange: () => loadFeed({ silent: true }) });
  }, [allowed, currentUser?.id, loadFeed, loadPeople, manager]);

  useEffect(() => {
    if (!open || !manager) return undefined;
    loadResponses();
    return subscribeTable({ key: `ttcm-responses-${currentUser?.id || 'manager'}`, table: 'work_hub_comments', onChange: () => loadResponses() });
  }, [currentUser?.id, loadResponses, manager, open]);

  useEffect(() => {
    if (!open) return undefined;
    const onKey = (event) => {
      if (event.key !== 'Escape') return;
      if (fileViewer) setFileViewer(null); else if (responseViewerItem) setResponseViewerItem(null); else if (responseItem) { setResponseItem(null); setResponseFiles([]); }
      else if (composeOpen) setComposeOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => { window.removeEventListener('keydown', onKey); };
  }, [composeOpen, fileViewer, open, responseItem, responseViewerItem]);

  useEffect(() => {
    const dialog = composerRef.current;
    if (!composeOpen || !open || !dialog) return undefined;

    const trigger = document.activeElement;
    const frame = window.requestAnimationFrame(() => dialog.focus());
    const keepFocusInside = (event) => {
      if (event.key !== 'Tab') return;
      const controls = [...dialog.querySelectorAll('button, input, select, textarea, a[href], [tabindex]')]
        .filter((element) => element.tabIndex >= 0 && !element.matches(':disabled') && element.getClientRects().length);
      const [first] = controls;
      const last = controls.at(-1);
      const active = document.activeElement;
      if ((!dialog.contains(active) || active === dialog) || (event.shiftKey ? active === first : active === last)) {
        event.preventDefault();
        (event.shiftKey ? last : first)?.focus();
      }
    };
    document.addEventListener('keydown', keepFocusInside);
    return () => {
      window.cancelAnimationFrame(frame);
      document.removeEventListener('keydown', keepFocusInside);
      trigger?.focus?.({ preventScroll: true });
    };
  }, [composeOpen, open]);

  const eligibleTeachers = useMemo(() => people.filter((person) => {
    if (!person?.id) return false;
    return !['student','learner','pupil','parent','guardian','guest','admin','administrator'].includes(normalizeRole(person.role));
  }), [people]);
  const currentProfile = useMemo(() => people.find((person) => String(person.id) === String(currentUser?.id)) || normalizePerson(currentUser), [currentUser, people]);
  const currentDepartment = departmentKey(currentProfile);
  const departmentTeachers = useMemo(() => {
    const others = eligibleTeachers.filter((person) => String(person.id) !== String(currentUser?.id));
    if (!currentDepartment) return others;
    const matched = others.filter((person) => departmentKey(person) === currentDepartment); return matched.length ? matched : others;
  }, [currentDepartment, currentUser?.id, eligibleTeachers]);
  const departmentRecipients = useMemo(() => {
    const byId = new Map();
    [currentProfile, ...departmentTeachers].forEach((person) => { if (person?.id) byId.set(String(person.id), person); });
    return [...byId.values()];
  }, [currentProfile, departmentTeachers]);
  const visibleRecipients = useMemo(() => {
    const needle = recipientQuery.trim().toLowerCase(); if (!needle) return departmentRecipients;
    return departmentRecipients.filter((person) => `${person.name} ${person.email}`.toLowerCase().includes(needle));
  }, [departmentRecipients, recipientQuery]);

  useEffect(() => {
    if (!manager) return;
    if (!departmentTeachers.length) { if (historyTeacherId) setHistoryTeacherId(''); return; }
    if (!departmentTeachers.some((person) => String(person.id) === String(historyTeacherId))) {
      setHistoryTeacherId(String(departmentTeachers[0].id));
    }
  }, [departmentTeachers, historyTeacherId, manager]);

  const historyTeacher = useMemo(() => departmentTeachers.find((person) => String(person.id) === String(historyTeacherId)) || null, [departmentTeachers, historyTeacherId]);
  const teacherHistory = useMemo(() => buildTeacherHistory({ items, responses, teacherId: historyTeacherId }), [historyTeacherId, items, responses]);
  const historyAcademicYears = useMemo(() => [...new Set(teacherHistory.timeline.map((entry) => entry.schoolYear).filter(Boolean))].sort().reverse(), [teacherHistory.timeline]);
  useEffect(() => {
    if (!manager) return;
    if (!historyAcademicYears.length) { if (historySchoolYear) setHistorySchoolYear(''); return; }
    if (!historySchoolYear || (historySchoolYear !== 'all' && !historyAcademicYears.includes(historySchoolYear))) setHistorySchoolYear(historyAcademicYears[0]);
  }, [historyAcademicYears, historySchoolYear, manager]);
  const yearHistoryTimeline = useMemo(() => historySchoolYear && historySchoolYear !== 'all' ? teacherHistory.timeline.filter((entry) => entry.schoolYear === historySchoolYear) : teacherHistory.timeline, [historySchoolYear, teacherHistory.timeline]);
  const yearHistoryFiles = useMemo(() => historySchoolYear && historySchoolYear !== 'all' ? teacherHistory.files.filter((file) => file.schoolYear === historySchoolYear) : teacherHistory.files, [historySchoolYear, teacherHistory.files]);
  const historySummary = useMemo(() => ({
    activityCount: yearHistoryTimeline.length,
    fileCount: yearHistoryFiles.length,
    itemCount: new Set(yearHistoryTimeline.map((entry) => entry.itemId).filter(Boolean)).size,
    latestAt: yearHistoryTimeline[0]?.createdAt || '',
  }), [yearHistoryFiles.length, yearHistoryTimeline]);
  const historyFileFilterCounts = useMemo(() => {
    const counts = { all: yearHistoryFiles.length, first: 0, resubmitted: 0, pdf: 0, word: 0, sheet: 0, archive: 0 };
    yearHistoryFiles.forEach((file) => {
      const ext = getWorkHubAttachmentExtension(file);
      if (file.statusId === 'submitted') counts.first += 1;
      if (file.statusId === 'resubmitted') counts.resubmitted += 1;
      if (ext === 'pdf') counts.pdf += 1;
      if (['doc', 'docx', 'odt', 'rtf'].includes(ext)) counts.word += 1;
      if (['xls', 'xlsx', 'csv', 'ods'].includes(ext)) counts.sheet += 1;
      if (['zip', 'rar', '7z', 'tar', 'gz'].includes(ext)) counts.archive += 1;
    });
    return counts;
  }, [yearHistoryFiles]);
  const historyNeedle = historyQuery.trim().toLowerCase();
  const visibleHistoryTimeline = useMemo(() => {
    if (!historyNeedle) return yearHistoryTimeline;
    return yearHistoryTimeline.filter((entry) => `${entry.label} ${entry.statusLabel} ${entry.itemTitle} ${entry.itemType} ${entry.body}`.toLowerCase().includes(historyNeedle));
  }, [historyNeedle, yearHistoryTimeline]);
  const visibleHistoryFiles = useMemo(() => yearHistoryFiles.filter((file) => {
    if (historyNeedle && !`${file.name || ''} ${file.itemTitle || ''} ${file.itemType || ''} ${file.statusLabel || ''}`.toLowerCase().includes(historyNeedle)) return false;
    const ext = getWorkHubAttachmentExtension(file);
    if (historyFileFilter === 'first') return file.statusId === 'submitted';
    if (historyFileFilter === 'resubmitted') return file.statusId === 'resubmitted';
    if (historyFileFilter === 'pdf') return ext === 'pdf';
    if (historyFileFilter === 'word') return ['doc', 'docx', 'odt', 'rtf'].includes(ext);
    if (historyFileFilter === 'sheet') return ['xls', 'xlsx', 'csv', 'ods'].includes(ext);
    if (historyFileFilter === 'archive') return ['zip', 'rar', '7z', 'tar', 'gz'].includes(ext);
    return true;
  }), [historyFileFilter, historyNeedle, yearHistoryFiles]);
  function toggleHistoryExpanded(entryId) {
    setExpandedHistoryIds((current) => { const next = new Set(current); if (next.has(entryId)) next.delete(entryId); else next.add(entryId); return next; });
  }

  function openHistoryItem(itemId) {
    const item = items.find((entry) => String(entry.id) === String(itemId));
    if (!item) return;
    setFilter('all');
    setSelectedItemId(String(item.id));
    setWorkspaceView('feed');
    markRead(item.id);
  }

  const unseenCount = useMemo(() => items.filter((item) => userIsAssignee(item, currentUser?.id) && !readIds.has(String(item.id))).length, [currentUser?.id, items, readIds]);
  const counts = useMemo(() => {
    const now = Date.now();
    return {
      all: items.length,
      unread: items.filter((item) => userIsAssignee(item, currentUser?.id) && !readIds.has(String(item.id))).length,
      action: items.filter(isActionItem).length,
      due: items.filter((item) => { const due = item.due_at ? new Date(item.due_at).getTime() : 0; return Boolean(due && due >= now && !isDoneItem(item)); }).length,
      done: items.filter(isDoneItem).length,
    };
  }, [currentUser?.id, items, readIds]);

  // Local projections of already-authorized feed/response state; no extra I/O.
  const upcomingItems = useMemo(() => items.filter(item => item.due_at && new Date(item.due_at).getTime() >= Date.now() && !isDoneItem(item)).sort((a,b) => new Date(a.due_at) - new Date(b.due_at)).slice(0,3), [items]);
  const recentTeacherFiles = useMemo(() => {
    if (!manager) return [];
    const visible = new Map(items.map(item => [String(item.id),item]));
    return [...responses].sort((a,b) => new Date(b.created_at || 0) - new Date(a.created_at || 0)).flatMap(entry => {
      const item = visible.get(String(entry.item_id));
      return item && Array.isArray(entry.attachments) ? entry.attachments.map((file,index) => ({file,item,entry,key:String(entry.id)+':'+index})) : [];
    }).slice(0,3);
  }, [manager,items,responses]);
  const totalTeacherFiles = useMemo(() => manager ? responses.filter(entry => items.some(item => String(item.id) === String(entry.item_id))).reduce((sum,entry) => sum + (Array.isArray(entry.attachments) ? entry.attachments.length : 0),0) : 0,[manager,items,responses]);
  const feedNeedle = feedQuery.trim().toLowerCase();
  const filteredItems = useMemo(() => {
    const visible = items.filter((item) => {
      if (filter === 'unread') {
        // Keep the open message in the reader while marking it read. Leaving it updates the unread list.
        const id = String(item.id);
        if (!userIsAssignee(item, currentUser?.id) || (readIds.has(id) && id !== selectedItemId)) return false;
      }
      if (filter === 'action' && !isActionItem(item)) return false;
      if (filter === 'due') { const due = item.due_at ? new Date(item.due_at).getTime() : 0; if (!(due && due >= Date.now() && !isDoneItem(item))) return false; }
      if (filter === 'done' && !isDoneItem(item)) return false;
      if (feedNeedle && !`${item.title || ''} ${item.description || ''} ${typeForItem(item).label}`.toLowerCase().includes(feedNeedle)) return false;
      return true;
    });
    return [...visible].sort((left, right) => {
      const leftTime = new Date(left.created_at || left.updated_at || 0).getTime() || 0;
      const rightTime = new Date(right.created_at || right.updated_at || 0).getTime() || 0;
      return feedSort === 'oldest' ? leftTime - rightTime : rightTime - leftTime;
    });
  }, [currentUser?.id, feedNeedle, feedSort, filter, items, readIds, selectedItemId]);

  const selectedItem = useMemo(() => selectedItemId ? filteredItems.find((item) => String(item.id) === String(selectedItemId)) || null : (manager ? filteredItems[0] || null : null), [filteredItems, selectedItemId, manager]);
  const editingAttachments = useMemo(() => {
    if (!editingId) return []; const editingItem = items.find((item) => String(item.id) === String(editingId));
    return Array.isArray(editingItem?.attachments) ? editingItem.attachments : [];
  }, [editingId, items]);

  useEffect(() => {
    if (selectedItemId && !filteredItems.some((item) => String(item.id) === String(selectedItemId))) setSelectedItemId('');
  }, [filteredItems, selectedItemId]);

  function responsesForItem(itemId) { return responses.filter((entry) => String(entry.item_id) === String(itemId)); }
  function responseAuthor(authorId) { const person = people.find((entry) => String(entry.id) === String(authorId)); return person?.name || person?.email || 'Giáo viên'; }
  function markRead(itemId) {
    const id = String(itemId || ''); if (!id) return;
    setReadIds((current) => { const next = new Set(current); next.add(id); writeReadIds(currentUser, next); return next; });
  }
  function markAllRead() { const next = new Set(readIds); items.forEach((item) => { if (userIsAssignee(item, currentUser?.id)) next.add(String(item.id)); }); setReadIds(next); writeReadIds(currentUser, next); }
  function openItem(item) { if (!item) return; setSelectedItemId(String(item.id)); markRead(item.id); }

  function beginCompose() {
    setEditingId(''); setComposeOpen(true); setKind('announcement'); setTitle(''); setDescription(''); setDueAt(''); setFiles([]);
    setRecipientQuery(''); setSelectedRecipients(departmentRecipients.map((person) => person.id)); setError(''); setNotice('');
  }
  function beginEdit(item) {
    if (!manager || !item) return; const canManage = item.created_by === currentUser?.id || item.owner_id === currentUser?.id; if (!canManage) return;
    setEditingId(String(item.id)); setKind(typeForItem(item).id); setTitle(item.title || ''); setDescription(item.description || '');
    setDueAt(dateTimeLocalValue(item.due_at)); setFiles([]); setRecipientQuery(''); setSelectedRecipients(uniqueIds([...(item.assignee_ids || []), currentUser?.id])); setError(''); setNotice(''); setComposeOpen(true);
  }
  function selectComposerFiles(event) {
    const incoming = Array.from(event.target.files || []); event.target.value = ''; if (!incoming.length) return;
    const seen = new Set(); const nextFiles = [...files, ...incoming].filter((candidate) => { const key = selectedFileKey(candidate); if (seen.has(key)) return false; seen.add(key); return true; });
    const validation = validateWorkHubFiles(nextFiles); if (!validation.ok) { setError(validation.message); return; }
    setFiles(nextFiles); setError('');
  }
  function removeComposerFile(index) { setFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)); setError(''); }
  function selectResponseFiles(event) {
    const incoming = Array.from(event.target.files || []); event.target.value = ''; if (!incoming.length) return;
    const seen = new Set(); const nextFiles = [...responseFiles, ...incoming].filter((candidate) => { const key = selectedFileKey(candidate); if (seen.has(key)) return false; seen.add(key); return true; });
    const validation = validateWorkHubFiles(nextFiles); if (!validation.ok) { setError(validation.message); return; }
    setResponseFiles(nextFiles); setError('');
  }
  function removeResponseFile(index) { setResponseFiles((current) => current.filter((_, fileIndex) => fileIndex !== index)); setError(''); }
  function toggleRecipient(id) {
    if (String(id) === String(currentUser?.id)) return;
    setSelectedRecipients((current) => current.includes(id) ? current.filter((value) => value !== id) : [...current, id]);
  }

  async function saveEditedCommunication(event) {
    event.preventDefault(); if (!manager || busy || !editingId) return;
    const existing = items.find((item) => String(item.id) === String(editingId)); if (!existing) { setError('Không tìm thấy nội dung cần chỉnh sửa.'); return; }
    if (!(existing.created_by === currentUser?.id || existing.owner_id === currentUser?.id)) { setError('Bạn không có quyền chỉnh sửa nội dung này.'); return; }
    if (!title.trim()) { setError('Vui lòng nhập tiêu đề.'); return; }
    const recipients = uniqueIds([...selectedRecipients, currentUser?.id]); if (!recipients.length) { setError('Vui lòng chọn ít nhất một người nhận nội dung.'); return; }
    const fileValidation = validateWorkHubFiles(files); if (!fileValidation.ok) { setError(fileValidation.message); return; }
    if (files.length && (!client || !runtime.ready || !runtime.session)) { setError('Cần kết nối hệ thống để tải các tệp đính kèm mới.'); return; }
    const type = CONTENT_TYPES.find((entry) => entry.id === kind) || CONTENT_TYPES[0];
    setBusy(true); setError(''); setNotice('');
    try {
      const editedAt = new Date().toISOString();
      const patch = { title: title.trim(), description: description.trim(), item_type: `ttcm_${kind}`,
        status: type.action ? (isDoneItem(existing) ? 'assigned' : (existing.status || 'assigned')) : 'completed', priority: kind === 'task' ? 'high' : 'normal',
        assignee_ids: recipients, due_at: dueAt ? new Date(dueAt).toISOString() : null,
        metadata: { ...(existing.metadata || {}), ttcm: true, ttcm_kind: kind, ttcm_action_required: type.action, notify_assignee: type.action, recipient_count: recipients.length, ttcm_edited_at: editedAt, ttcm_edited_by: currentUser.id }, updated_at: editedAt };
      let updated = { ...existing, ...patch };
      if (client && runtime.ready && runtime.session) {
        let replacements = [];
        if (files.length) { const upload = await uploadWorkHubSubmissionFiles({ files, itemId: existing.id, userId: currentUser.id }); if (!upload.ok) throw new Error(upload.message || 'Không thể tải các tệp đính kèm mới.'); replacements = upload.attachments || []; patch.attachments = replacements; }
        const { data, error: updateError } = await client.from('work_hub_items').update(patch).eq('id', existing.id).eq('created_by', currentUser.id).select(WORK_ITEM_COLUMNS).single();
        if (updateError) { if (replacements.length) await removeWorkHubSubmissionFiles(replacements).catch(() => {}); throw updateError; }
        updated = data;
        if (files.length) { const previous = Array.isArray(existing.attachments) ? existing.attachments : []; if (previous.length) removeWorkHubSubmissionFiles(previous).catch(() => {}); }
      }
      const next = items.map((item) => String(item.id) === String(updated.id) ? updated : item); setItems(next); writeLocalItems(currentUser, next);
      setEditingId(''); setComposeOpen(false); setFiles([]); setSelectedItemId(String(updated.id)); setNotice('Đã cập nhật nội dung trong phiên mô phỏng.'); window.setTimeout(() => setNotice(''), 3600);
    } catch (editError) { setError(editError?.message || 'Không thể cập nhật nội dung TTCM.'); } finally { setBusy(false); }
  }

  async function deleteCommunication(item) {
    if (!manager || busy || !item) return;
    if (!(item.created_by === currentUser?.id || item.owner_id === currentUser?.id)) return;

    const assignment = isActionItem(item);
    const confirmTitle = assignment ? 'Xóa việc đã giao' : 'Xóa nội dung';
    if (!window.confirm(language === 'en' ? `${assignment ? 'Delete assigned task' : 'Delete content'} “${item.title}”?\n\nThis content, its replies and associated files will be permanently removed from the department channel. This cannot be undone.` : `${confirmTitle} “${item.title}”?\n\nNội dung, phản hồi và các tệp liên quan sẽ biến mất khỏi Kênh TTCM. Hành động này không thể hoàn tác.`)) return;

    setBusy(true); setError(''); setNotice('');
    try {
      if (client && runtime.ready && runtime.session) {
        const itemAttachments = Array.isArray(item.attachments) ? item.attachments : [];
        const responseAttachments = responsesForItem(item.id)
          .flatMap((entry) => Array.isArray(entry.attachments) ? entry.attachments : []);
        const attachments = [...itemAttachments, ...responseAttachments];
        if (attachments.length) {
          const result = await removeWorkHubSubmissionFiles(attachments);
          if (!result.ok) throw new Error(result.message || 'Không thể xóa tệp liên quan.');
        }

        const { data: deletedRows, error: deleteError } = await client
          .from('work_hub_items')
          .delete()
          .eq('id', item.id)
          .eq('created_by', currentUser.id)
          .select('id');
        if (deleteError) throw deleteError;
        if (!deletedRows?.length) throw new Error('Không thể xóa việc đã giao hoặc bạn không còn quyền xóa nội dung này.');
      }

      const next = items.filter((entry) => String(entry.id) !== String(item.id));
      setItems(next);
      setResponses((current) => current.filter((entry) => String(entry.item_id) !== String(item.id)));
      writeLocalItems(currentUser, next);
      setSelectedItemId('');
      if (String(responseViewerItem?.id || '') === String(item.id)) setResponseViewerItem(null);
      if (String(responseItem?.id || '') === String(item.id)) setResponseItem(null);
      setNotice(assignment ? 'Đã xóa việc đã giao khỏi Kênh TTCM.' : 'Đã xóa nội dung TTCM.');
      window.setTimeout(() => setNotice(''), 3200);
    } catch (deleteError) {
      setError(deleteError?.message || (assignment ? 'Không thể xóa việc đã giao.' : 'Không thể xóa nội dung TTCM.'));
    } finally {
      setBusy(false);
    }
  }

  async function saveCommunication(event) {
    event.preventDefault(); if (!manager || busy) return; if (!title.trim()) { setError('Vui lòng nhập tiêu đề.'); return; }
    const recipients = uniqueIds([...selectedRecipients, currentUser?.id]); if (!recipients.length) { setError('Vui lòng chọn ít nhất một người nhận nội dung.'); return; }
    const fileValidation = validateWorkHubFiles(files); if (!fileValidation.ok) { setError(fileValidation.message); return; }
    if (files.length && (!client || !runtime.ready || !runtime.session)) { setError('Cần kết nối hệ thống để tải tệp đính kèm.'); return; }
    const type = CONTENT_TYPES.find((entry) => entry.id === kind) || CONTENT_TYPES[0]; setBusy(true); setError(''); setNotice('');
    try {
      const now = new Date().toISOString();
      const payload = { title: title.trim(), description: description.trim(), item_type: `ttcm_${kind}`, status: type.action ? 'assigned' : 'completed', priority: kind === 'task' ? 'high' : 'normal', visibility: 'department', owner_id: currentUser.id, created_by: currentUser.id, assignee_ids: recipients, watcher_ids: [], due_at: dueAt ? new Date(dueAt).toISOString() : null, attachments: [], metadata: { ttcm: true, ttcm_kind: kind, ttcm_action_required: type.action, notify_assignee: type.action, recipient_count: recipients.length, created_in: 'ttcm-material3-hub' }, source_module: 'ttcm' };
      let created = null;
      if (client && runtime.ready && runtime.session) {
        const { data, error: insertError } = await client.from('work_hub_items').insert(payload).select(WORK_ITEM_COLUMNS).single(); if (insertError) throw insertError; created = data;
        if (files.length && created?.id) {
          const upload = await uploadWorkHubSubmissionFiles({ files, itemId: created.id, userId: currentUser.id });
          if (!upload.ok) { await client.from('work_hub_items').delete().eq('id', created.id).eq('created_by', currentUser.id); throw new Error(upload.message || 'Không thể tải các tệp đính kèm.'); }
          const uploaded = upload.attachments || []; const { data: updated, error: attachmentError } = await client.from('work_hub_items').update({ attachments: uploaded, updated_at: new Date().toISOString() }).eq('id', created.id).select(WORK_ITEM_COLUMNS).single();
          if (attachmentError) { if (uploaded.length) await removeWorkHubSubmissionFiles(uploaded).catch(() => {}); await client.from('work_hub_items').delete().eq('id', created.id).eq('created_by', currentUser.id); throw attachmentError; } created = updated;
        }
      } else created = { ...payload, id: `ttcm-${Date.now()}`, created_at: now, updated_at: now };
      const next = [created, ...items.filter((item) => item.id !== created.id)]; setItems(next); writeLocalItems(currentUser, next); setComposeOpen(false); setFiles([]); setFilter('all'); setSelectedItemId(String(created.id));
      setNotice(type.action ? 'Đã tạo yêu cầu mô phỏng, không gửi thật.' : 'Đã tạo nội dung mô phỏng, không gửi thật.'); window.setTimeout(() => setNotice(''), 3600);
    } catch (saveError) { setError(saveError?.message || 'Không thể gửi nội dung TTCM.'); } finally { setBusy(false); }
  }

  function closeFileViewer() { setFileViewer(null); }
  async function previewAttachment(item, attachment) {
    markRead(item.id); setError(''); const target = { ...attachment, item_id: item.id }; const ext = getWorkHubAttachmentExtension(target);
    const base = { item, attachment: target, name: target.name || 'Tài liệu', ext, loading: true, kind: 'loading', error: '' }; setFileViewer(base);
    try {
      if (['doc','docx','xls','xlsx','ppt','pptx','odt','ods','odp'].includes(ext)) {
        const signedUrl = await createWorkHubAttachmentUrl(target); if (signedUrl) { const absoluteUrl = new URL(signedUrl, window.location.origin).href; const officeUrl = `https://view.officeapps.live.com/op/embed.aspx?src=${encodeURIComponent(absoluteUrl)}`; setFileViewer({ ...base, loading: false, kind: 'iframe', url: officeUrl, externalOffice: true }); return; }
      }
      const blob = await fetchWorkHubAttachmentBlob(target, { itemId: item.id });
      if (['txt','rtf','csv'].includes(ext) || String(blob.type || '').startsWith('text/')) { setFileViewer({ ...base, loading: false, kind: 'text', text: await blob.text() }); return; }
      const objectUrl = URL.createObjectURL(blob);
      if (['jpg','jpeg','png','webp','gif','svg'].includes(ext) || String(blob.type || '').startsWith('image/')) setFileViewer({ ...base, loading: false, kind: 'image', url: objectUrl, objectUrl });
      else if (['mp3','wav','ogg','m4a'].includes(ext) || String(blob.type || '').startsWith('audio/')) setFileViewer({ ...base, loading: false, kind: 'audio', url: objectUrl, objectUrl });
      else if (['mp4','webm','mov'].includes(ext) || String(blob.type || '').startsWith('video/')) setFileViewer({ ...base, loading: false, kind: 'video', url: objectUrl, objectUrl });
      else setFileViewer({ ...base, loading: false, kind: 'iframe', url: objectUrl, objectUrl });
    } catch (attachmentError) { setFileViewer({ ...base, loading: false, kind: 'error', error: attachmentError?.message || 'Không thể xem trước tệp.' }); }
  }
  async function downloadAttachment(item, attachment) { markRead(item.id); setError(''); const result = await downloadWorkHubAttachment({ ...attachment, item_id: item.id }, { itemId: item.id, fileName: attachment.name }); if (!result.ok) setError(result.message || 'Không thể tải tệp về máy.'); }
  async function downloadAllAttachments(item) {
    const attachments = Array.isArray(item?.attachments) ? item.attachments : [];
    if (!attachments.length || downloadAllBusyId) return;
    markRead(item.id);
    setError('');
    setNotice('');
    setDownloadAllBusyId(String(item.id));
    try {
      // A single ZIP avoids browser-level automatic multiple-download blocking.
      // Each file still passes through its original authenticated Work Hub API.
      const { default: JSZip } = await import('jszip');
      const zip = new JSZip();
      const usedNames = new Set();
      let totalBytes = 0;
      for (let index = 0; index < attachments.length; index += 1) {
        const attachment = attachments[index];
        const original = String(attachment.name || `tai-lieu-${index + 1}`).replace(/[\\/\\\\]/g, '_').slice(0, 150);
        const dot = original.lastIndexOf('.');
        const stem = dot > 0 ? original.slice(0, dot) : original;
        const extension = dot > 0 ? original.slice(dot) : '';
        let fileName = original;
        let suffix = 2;
        while (usedNames.has(fileName.toLocaleLowerCase())) {
          fileName = `${stem} (${suffix++})${extension}`;
        }
        usedNames.add(fileName.toLocaleLowerCase());
        const blob = await fetchWorkHubAttachmentBlob({ ...attachment, item_id: item.id }, {
          itemId: item.id, disposition: 'attachment',
        });
        totalBytes += blob.size;
        if (totalBytes > 150 * 1024 * 1024) {
          throw new Error('Bộ tệp vượt quá 150 MB để tạo ZIP trong trình duyệt. Vui lòng tải từng tệp.');
        }
        zip.file(fileName, blob);
      }
      const archive = await zip.generateAsync({
        type: 'blob', compression: 'DEFLATE', compressionOptions: { level: 3 },
      });
      const url = URL.createObjectURL(archive);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = `TTCM-tai-lieu-${String(item.id).slice(0, 8)}.zip`;
      anchor.style.display = 'none';
      document.body.appendChild(anchor);
      anchor.click();
      anchor.remove();
      window.setTimeout(() => URL.revokeObjectURL(url), 10000);
      setNotice(`Đã chuẩn bị ${attachments.length} tệp trong một bản ZIP.`);
    } catch (downloadError) {
      setError(downloadError?.message || 'Không thể tải toàn bộ tệp về máy.');
    } finally {
      setDownloadAllBusyId('');
    }
  }
  async function editAttachment(item, attachment) {
    markRead(item.id); setError('');
    if(attachment?.provider==='sandbox-local'){
      try{
        const blob=await fetchWorkHubAttachmentBlob(attachment);
        const ext=getWorkHubAttachmentExtension(attachment);
        setFileViewer({item,attachment,name:attachment.name,ext,kind:'sandbox-edit',loading:false,text:['txt','csv'].includes(ext)?await blob.text():null});
      }catch(e){setError(e.message);}
      return;
    }
    const popup = window.open('', '_blank', 'noopener,noreferrer');
    const result = await createWorkHubAttachmentEditUrl({ ...attachment, item_id: item.id }, { itemId: item.id });
    if (!result.ok) { if (popup) popup.close(); setError(result.message || 'Không thể mở tệp để chỉnh sửa.'); return; }
    if (popup) popup.location.href = result.url; else window.open(result.url, '_blank', 'noopener,noreferrer');
  }
  async function saveSandboxAttachment(file){
    if(!fileViewer||fileViewer.kind!=='sandbox-edit')return;
    const result=await replaceSandboxAttachment(fileViewer.attachment,file);
    if(!result.ok){setFileViewer(v=>({...v,error:result.message}));return;}
    setNotice('Đã lưu bản tệp mô phỏng trong phiên này.');
    setFileViewer(v=>({...v,kind:'sandbox-saved',error:''}));
  }
  function beginResponse(item) { markRead(item.id); setResponseItem(item); setResponseText(''); setResponseFiles([]); setError(''); }

  async function submitResponse(event) {
    event.preventDefault(); if (!responseItem || busy) return;
    if (!responseText.trim() && !responseFiles.length) { setError('Vui lòng nhập phản hồi hoặc đính kèm tệp.'); return; }
    const validation = validateWorkHubFiles(responseFiles); if (!validation.ok) { setError(validation.message); return; }
    if (!client || !runtime.ready || !runtime.session) { setNotice('Phản hồi cần kết nối hệ thống để gửi đến TTCM.'); return; }
    setBusy(true); setError('');
    let attachments = [];
    try {
      if (responseFiles.length) {
        const upload = await uploadWorkHubSubmissionFiles({ files: responseFiles, itemId: responseItem.id, userId: currentUser.id });
        if (!upload.ok) throw new Error(upload.message || 'Không thể tải tệp phản hồi.');
        attachments = upload.attachments || [];
      }
      const responseType = typeForItem(responseItem).id === 'feedback' ? 'feedback' : 'submission';
      const { error: responseError } = await client.from('work_hub_comments').insert({ item_id: responseItem.id, author_id: currentUser.id, body: responseText.trim() || 'Đã hoàn thành yêu cầu.', comment_type: responseType === 'feedback' ? 'review' : 'submission', attachments });
      if (responseError) { if (attachments.length) await removeWorkHubSubmissionFiles(attachments).catch(() => {}); throw responseError; }
      markRead(responseItem.id); setResponseItem(null); setResponseText(''); setResponseFiles([]); setNotice(responseType === 'feedback' ? 'Đã gửi góp ý trực tiếp đến TTCM.' : 'Đã gửi phản hồi/hoàn thành đến TTCM.'); window.setTimeout(() => setNotice(''), 3200);
    } catch (responseError) { setError(responseError?.message || 'Không thể gửi phản hồi đến TTCM.'); } finally { setBusy(false); }
  }
  async function acknowledge(item) {
    markRead(item.id); if (!client || !runtime.ready || !runtime.session) { setNotice('Đã ghi nhận xác nhận trên thiết bị này.'); return; }
    setBusy(true); setError('');
    try { const { error: ackError } = await client.from('work_hub_comments').insert({ item_id: item.id, author_id: currentUser.id, body: 'Đã xác nhận đã nhận thông tin.', comment_type: 'comment', attachments: [] }); if (ackError) throw ackError; setNotice('Đã xác nhận trong phiên mô phỏng.'); window.setTimeout(() => setNotice(''), 2800); }
    catch (ackError) { setError(ackError?.message || 'Không thể gửi xác nhận.'); } finally { setBusy(false); }
  }

  if (!allowed) return null;

  const tab = host ? createPortal(
    <button type="button" className={`brian-nav__ttcm-tab ${open ? 'is-active' : ''}`} aria-current={open ? 'page' : undefined}
      onClick={() => { if (!open) window.location.hash = '#/work-hub'; }}>
      <span>Tổ trưởng</span>{unseenCount > 0 ? <b className="brian-nav__ttcm-badge" aria-label={`${unseenCount} nội dung chưa đọc`}>{unseenCount > 99 ? '99+' : unseenCount}</b> : null}
    </button>, host,
  ) : null;

  const selectedType = selectedItem ? typeForItem(selectedItem) : null;
  const selectedAttachments = Array.isArray(selectedItem?.attachments) ? selectedItem.attachments : [];
  const selectedFeedIndex = filteredItems.findIndex(item => String(item.id) === String(selectedItem?.id));
  const visibleFeedItems = feedExpanded || selectedFeedIndex >= 5 ? filteredItems : filteredItems.slice(0, 5);
  const selectedUnread = Boolean(selectedItem && userIsAssignee(selectedItem, currentUser?.id) && !readIds.has(String(selectedItem.id)));
  const canManageSelected = Boolean(selectedItem && manager && (selectedItem.created_by === currentUser?.id || selectedItem.owner_id === currentUser?.id));
  const canActOnSelected = Boolean(selectedItem && userIsAssignee(selectedItem, currentUser?.id) && isActionItem(selectedItem));

  const panel = open && pageHost ? createPortal(
    <div className="ttcm-app-page" data-global-motion-isolate="true">
      <header className="ttcm-app-hero" data-av-dashboard-size="true">
        <img className="ttcm-app-art" src="/assets/hue-editorial/collection-2026/10-phu-van-lau.webp" srcSet="/assets/hue-editorial/collection-2026/10-phu-van-lau.webp 1x, /assets/hue-editorial/collection-2026/10-phu-van-lau@2x.webp 2x" alt="" decoding="async" />
        <div className="ttcm-app-copy">
          <span>{language === 'en' ? 'DEPARTMENT CHANNEL · AUGUSTVERSE' : 'KÊNH CHUYÊN MÔN · AUGUSTVERSE'}</span>
          <h1>{language === 'en' ? 'Department Channel' : 'Kênh TTCM'}</h1>
          <p>{language === 'en' ? 'Professional communication and department management' : manager ? 'Điều hành và giao tiếp với tổ chuyên môn' : 'Thông báo, tài liệu và yêu cầu từ TTCM'}</p>
        </div>
        <div className="ttcm-app-metrics" aria-label={language === 'en' ? 'Department overview' : 'Tổng quan kênh TTCM'}>
          {[
            ['campaign',language === 'en' ? 'Contents' : 'Nội dung',counts.all,'all'],
            ['check',language === 'en' ? 'Unread' : 'Chưa đọc',counts.unread,'unread'],
            ['task',language === 'en' ? 'Action items' : 'Cần xử lý',counts.action,'action'],
            ['calendar',language === 'en' ? 'Upcoming' : 'Hạn sắp tới',counts.due,'due'],
            ...(manager ? [['folder',language === 'en' ? 'Teacher files' : 'Tệp GV',totalTeacherFiles,'history']] : []),
          ].map(([icon,label,value,target]) => <button key={target} type="button" onClick={() => { if(target === 'history'){setWorkspaceView('history');loadPeople();loadResponses();}else{setWorkspaceView('feed');setFilter(target);setSelectedItemId('');} rootRef.current?.scrollIntoView({block:'start'}); }}><Icon name={icon} size={18}/><small>{label}</small><b>{value}</b></button>)}
        </div>
      </header>
      <section ref={rootRef} className="ttcm-m3-shell ttcm-reader-shell ttcm-app-workspace" data-ttcm-view={workspaceView} aria-label="Kênh TTCM">
        <div className="ttcm-m3-toolbar ttcm-reader-toolbar">
          <div className="ttcm-m3-workspace-tabs" role="group" aria-label="Khu vực TTCM">
            <button type="button" className={workspaceView === 'feed' ? 'is-selected' : ''} aria-pressed={workspaceView === 'feed'} onClick={() => setWorkspaceView('feed')}><Icon name="campaign" size={18} />Trao đổi</button>
            <button type="button" className={workspaceView === 'schedule' ? 'is-selected' : ''} aria-pressed={workspaceView === 'schedule'} onClick={() => setWorkspaceView('schedule')}><Icon name="calendar" size={18} />Lịch làm việc</button>
            <button type="button" className={workspaceView === 'personnel' ? 'is-selected' : ''} aria-pressed={workspaceView === 'personnel'} onClick={() => setWorkspaceView('personnel')}><Icon name="people" size={18} />Nhân sự</button>
            {manager ? <button type="button" className={workspaceView === 'history' ? 'is-selected' : ''} aria-pressed={workspaceView === 'history'} onClick={() => { setWorkspaceView('history'); loadPeople(); loadResponses(); }}><Icon name="history" size={18} />Lịch sử & File GV</button> : null}
          </div>
          <div className="ttcm-m3-top-actions">
            <button type="button" className="ttcm-m3-icon-button" onClick={() => { loadFeed(); if (manager && workspaceView === 'history') { loadPeople(); loadResponses(); } }} title="Làm mới" aria-label="Làm mới"><Icon name="refresh" /></button>
            {manager && workspaceView === 'feed' ? <button type="button" className="ttcm-m3-filled-button" onClick={beginCompose} aria-label="Tạo nội dung"><Icon name="add" size={18} /><span className="ttcm-m3-compose-label">Tạo nội dung</span></button> : null}
          </div>
        </div>

        {notice ? <div className="ttcm-m3-banner is-success">{notice}</div> : null}
        {error ? <div className="ttcm-m3-banner is-error">{error}</div> : null}

        {workspaceView === 'feed' ? (
          <div className="ttcm-reader-workspace ttcm-editorial-grid">
            <section className="ttcm-reader-list" aria-label="Danh sách thông báo">
              <header className="ttcm-reader-list-head">
                <div className="ttcm-reader-list-copy"><span>Thông báo mới nhất</span><small>{filteredItems.length}{feedQuery ? '/' + counts.all : ''} nội dung</small></div>
                <div className="ttcm-reader-list-tools">
                  <label className="ttcm-reader-search"><span aria-hidden="true">⌕</span><input type="search" value={feedQuery} onChange={(event) => setFeedQuery(event.target.value)} placeholder="Tìm kiếm thông báo…" aria-label="Tìm kiếm thông báo TTCM" /></label>
                  <select className="ttcm-reader-sort" value={feedSort} onChange={(event) => setFeedSort(event.target.value)} aria-label="Sắp xếp thông báo"><option value="newest">Mới nhất</option><option value="oldest">Cũ nhất</option></select>
                  <select className="ttcm-reader-filter-select" value={filter} onChange={event => {setFilter(event.target.value);setSelectedItemId('');}} aria-label={language === 'en' ? 'Filter messages' : 'Lọc thông báo'}>
                  {[
                    ['all', language === 'en' ? 'All' : 'Tất cả'],
                    ['unread', language === 'en' ? 'Unread' : 'Chưa đọc'],
                    ['action', language === 'en' ? 'Action items' : 'Cần xử lý'],
                    ['due', language === 'en' ? 'Upcoming' : 'Sắp đến hạn'],
                    ['done', language === 'en' ? 'Completed' : 'Hoàn tất'],
                  ].map(([id,label]) => <option key={id} value={id}>{label} ({counts[id]})</option>)}
                  </select>
                  {unseenCount > 0 ? <button type="button" className="ttcm-reader-mark-all-quiet" onClick={markAllRead} title="Đánh dấu tất cả đã đọc" aria-label="Đánh dấu tất cả đã đọc"><Icon name="check" size={16} /></button> : null}
                </div>
              </header>
              <div className="ttcm-reader-list-scroll" tabIndex={0} role="region" aria-label={language === 'en' ? 'Scrollable message list' : 'Danh sách thông báo có thể cuộn'}>
                {loading ? <div className="ttcm-reader-empty">Đang đồng bộ kênh TTCM…</div> : null}
                {!loading && visibleFeedItems.map((item) => {
                  const type = typeForItem(item); const unread = userIsAssignee(item, currentUser?.id) && !readIds.has(String(item.id));
                  const active = String(selectedItem?.id || '') === String(item.id); const attachments = Array.isArray(item.attachments) ? item.attachments : [];
                  const overdue = isOverdueItem(item); const done = isDoneItem(item);
                  const statusLabel = done ? 'Hoàn tất' : overdue ? 'Hết hạn' : unread ? 'Chưa đọc' : isActionItem(item) ? 'Cần xử lý' : 'Đã đọc';
                  const statusClass = done ? 'is-done' : overdue ? 'is-overdue' : unread ? 'is-unread' : isActionItem(item) ? 'is-action' : 'is-read';
                  return (
                    <article key={item.id} role="button" tabIndex={0} className={`ttcm-reader-card is-${type.id} ${unread ? 'is-unread' : ''} ${active ? 'is-selected' : ''}`}
                      onClick={() => openItem(item)} onKeyDown={(event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); openItem(item); } }}>
                      <span className="ttcm-reader-card-icon"><Icon name={type.glyph} size={20} /></span>
                      <div className="ttcm-reader-card-body">
                        <div className="ttcm-reader-card-titleline"><h3>{item.title}</h3><time>{formatReaderTimestamp(item.created_at || item.updated_at)}</time></div>
                        {item.description ? <p>{item.description}</p> : <p className="is-muted">Nhấn để xem nội dung chi tiết.</p>}
                        <div className="ttcm-reader-card-foot">
                          <span className={`ttcm-reader-card-status ${statusClass}`}><i />{statusLabel}</span>
                          {attachments.length ? <span className="ttcm-reader-card-filecount">{attachments.length} tệp</span> : null}
                        </div>
                      </div>
                    </article>
                  );
                })}
                {!loading && !filteredItems.length ? <div className="ttcm-reader-empty"><Icon name="campaign" size={30} /><strong>Không có nội dung phù hợp</strong><span>{feedQuery ? 'Thử từ khóa khác hoặc xóa tìm kiếm.' : (manager ? 'Tạo nội dung mới hoặc chọn bộ lọc khác.' : 'Thông báo mới từ TTCM sẽ xuất hiện tại đây.')}</span></div> : null}
              </div>
              {!loading && filteredItems.length > 5 ? <div className="ttcm-feed-expand"><button type="button" aria-expanded={visibleFeedItems.length === filteredItems.length} onClick={() => {if(selectedFeedIndex >= 5 && visibleFeedItems.length === filteredItems.length){setSelectedItemId(String(filteredItems[0]?.id || ''));setFeedExpanded(false);}else setFeedExpanded(value => !value);}}>{visibleFeedItems.length === filteredItems.length ? (language === 'en' ? 'Show fewer' : 'Thu gọn') : (language === 'en' ? 'View all' : 'Xem tất cả') + ' (' + filteredItems.length + ')'} <span aria-hidden="true">{visibleFeedItems.length === filteredItems.length ? '↑' : '→'}</span></button></div> : null}
            </section>

            <section className="ttcm-reader-detail" aria-label="Nội dung thông báo">
              <header className="ttcm-reader-detail-head">
                <button type="button" className="ttcm-reader-back" onClick={() => setSelectedItemId('')}>← Quay lại danh sách</button>
              </header>
              {selectedItem ? (
                <>
                  <div className="ttcm-reader-detail-scroll" tabIndex={0} role="region" aria-label={language === 'en' ? 'Scrollable message content' : 'Nội dung thông báo có thể cuộn'}>
                    <article className="ttcm-reader-detail-card">
                      <div className="ttcm-reader-detail-meta"><span className={`is-${selectedType?.id || 'announcement'}`}>{selectedType?.label || 'Thông báo'}</span><time>{formatFullDate(selectedItem.created_at || selectedItem.updated_at)}</time>{selectedUnread ? <b>Mới</b> : null}{selectedItem.due_at ? <em className={isOverdueItem(selectedItem) ? 'is-overdue' : ''}>{isOverdueItem(selectedItem) ? 'Hết hạn' : dueLabel(selectedItem.due_at)}</em> : null}</div>
                      <h2>{selectedItem.title}</h2>
                      <div className="ttcm-reader-message">{selectedItem.description ? selectedItem.description : 'TTCM chưa nhập nội dung mô tả bổ sung cho thông báo này.'}</div>

                      {selectedAttachments.length ? (
                        <section className="ttcm-reader-files">
                          <header><div><strong>Tệp đính kèm ({selectedAttachments.length})</strong><small>Tài liệu gắn với nội dung này</small></div><button type="button" disabled={Boolean(downloadAllBusyId)} onClick={() => downloadAllAttachments(selectedItem)}><Icon name="download" size={17} />{downloadAllBusyId === String(selectedItem.id) ? 'Đang tạo ZIP…' : 'Tải ZIP'}</button></header>
                          <div>
                            {selectedAttachments.map((attachment, index) => {
                              const ext = getWorkHubAttachmentExtension(attachment); const meta = [ext ? ext.toUpperCase() : 'FILE', formatFileSize(attachment.size)].filter(Boolean).join(' · ');
                              return (
                                <article key={`${attachment.path || attachment.name}-${index}`} className="ttcm-reader-file-row">
                                  <span className={`ttcm-reader-file-type is-${ext || 'file'}`}>{ext ? ext.slice(0, 4).toUpperCase() : 'FILE'}</span>
                                  <div><b>{attachment.name || `Tệp ${index + 1}`}</b><small>{meta}</small></div>
                                  <div className="ttcm-reader-file-actions">
                                    <button type="button" onClick={() => previewAttachment(selectedItem, attachment)} title="Xem trước"><Icon name="eye" size={18} /></button>
                                    {canManageSelected ? <button type="button" onClick={() => editAttachment(selectedItem, attachment)} title="Sửa trực tiếp"><Icon name="edit" size={18} /></button> : null}
                                    <button type="button" onClick={() => downloadAttachment(selectedItem, attachment)} title="Tải về"><Icon name="download" size={18} /></button>
                                  </div>
                                </article>
                              );
                            })}
                          </div>
                        </section>
                      ) : null}

                      {responsesForItem(selectedItem.id).length ? (
                        <section className="ttcm-reader-response-preview">
                          <header><div><Icon name="people" size={18} /><strong>Phản hồi ({responsesForItem(selectedItem.id).length})</strong></div><button type="button" onClick={() => { setResponseViewerItem(selectedItem); loadResponses(); }}>Xem tất cả →</button></header>
                          <div>{responsesForItem(selectedItem.id).slice(0, 3).map((entry) => { const author = responseAuthor(entry.author_id); const initials = author.trim().split(/\s+/).slice(-2).map((part) => part[0] || '').join('').toUpperCase(); return <article key={entry.id || `${entry.author_id}:${entry.created_at}`}><span>{initials || 'GV'}</span><div><b>{author}</b><p>{entry.body || 'Đã phản hồi nội dung này.'}</p></div><time>{formatFullDate(entry.created_at)}</time></article>; })}</div>
                        </section>
                      ) : null}
                    </article>
                  </div>
                  <footer className="ttcm-reader-detail-footer">
                    <span className="ttcm-reader-footer-spacer" />
                    {canActOnSelected ? (
                      <div className={manager ? 'ttcm-reader-manager-footer' : undefined}>
                        {manager && canManageSelected ? <button type="button" className="ttcm-reader-danger" disabled={busy} onClick={() => deleteCommunication(selectedItem)} title={isActionItem(selectedItem) ? 'Xóa việc đã giao' : 'Xóa nội dung'}><Icon name="delete" size={18} />{busy ? 'Đang xóa…' : (isActionItem(selectedItem) ? 'Xóa việc đã giao' : 'Xóa nội dung')}</button> : null}
                        {manager && canManageSelected ? <button type="button" className="ttcm-reader-secondary" onClick={() => beginEdit(selectedItem)}><Icon name="edit" size={18} />Chỉnh sửa</button> : null}
                        {manager && canManageSelected ? <button type="button" className="ttcm-reader-secondary" onClick={() => { setResponseViewerItem(selectedItem); loadResponses(); }}><Icon name="people" size={18} />Xem phản hồi</button> : null}
                        {selectedType?.id === 'acknowledgement'
                          ? <button type="button" className="ttcm-reader-primary" disabled={busy} onClick={() => acknowledge(selectedItem)}><Icon name="check" size={18} />Xác nhận đã nhận</button>
                          : <button type="button" className="ttcm-reader-primary" onClick={() => beginResponse(selectedItem)}><Icon name="arrow" size={18} />{selectedType?.id === 'feedback' ? 'Gửi góp ý' : 'Phản hồi / hoàn thành'}</button>}
                      </div>
                    ) : canManageSelected ? (
                      <div className="ttcm-reader-manager-footer"><button type="button" className="ttcm-reader-danger" disabled={busy} onClick={() => deleteCommunication(selectedItem)} title={isActionItem(selectedItem) ? 'Xóa việc đã giao' : 'Xóa nội dung'}><Icon name="delete" size={18} />{busy ? 'Đang xóa…' : (isActionItem(selectedItem) ? 'Xóa việc đã giao' : 'Xóa nội dung')}</button><button type="button" className="ttcm-reader-secondary" onClick={() => beginEdit(selectedItem)}><Icon name="edit" size={18} />Chỉnh sửa</button><button type="button" className="ttcm-reader-secondary" onClick={() => { setResponseViewerItem(selectedItem); loadResponses(); }}><Icon name="people" size={18} />Xem phản hồi</button></div>
                    ) : (
                      <button type="button" className={`ttcm-reader-primary ${selectedUnread ? '' : 'is-done'}`} onClick={() => markRead(selectedItem.id)} disabled={!selectedUnread}><Icon name="check" size={18} />{selectedUnread ? 'Đánh dấu đã đọc' : 'Đã đọc'}</button>
                    )}
                  </footer>
                </>
              ) : <div className="ttcm-reader-detail-empty"><span><Icon name="campaign" size={32} /></span><strong>Chọn một thông báo để đọc</strong><p>Nội dung, tệp đính kèm và phản hồi sẽ hiển thị tại đây.</p></div>}
            </section>
            <aside className="ttcm-editorial-rail" aria-label={language === 'en' ? 'Workspace overview' : 'Tổng quan công việc'}>
              <section className="ttcm-rail-section">
                <header><h3><Icon name="calendar" size={19}/>{language === 'en' ? 'Upcoming deadlines' : 'Hạn xử lý sắp tới'}</h3><button type="button" onClick={() => setWorkspaceView('schedule')}>{language === 'en' ? 'Calendar' : 'Xem lịch'} →</button></header>
                {upcomingItems.length ? upcomingItems.map(item => <button key={item.id} className="ttcm-rail-entry" type="button" onClick={event => {setFilter('all');setFeedQuery('');openItem(item);if(window.matchMedia('(max-width: 760px)').matches){event.stopPropagation();rootRef.current?.setAttribute('data-mobile-detail-open','true');}}}><span className="ttcm-rail-date"><b>{new Date(item.due_at).getDate()}</b><small>{language === 'en' ? 'M' : 'Th'}{new Date(item.due_at).getMonth()+1}</small></span><span><strong>{item.title}</strong><small>{formatFullDate(item.due_at)}</small></span></button>) : <p className="ttcm-rail-empty">{language === 'en' ? 'No upcoming deadlines' : 'Chưa có hạn xử lý sắp tới.'}</p>}
              </section>
              <section className="ttcm-rail-section">
                <header><h3><Icon name="people" size={19}/>{language === 'en' ? 'Department staff' : 'Nhân sự tổ chuyên môn'}</h3><button type="button" onClick={() => setWorkspaceView('personnel')}>{language === 'en' ? 'Open' : 'Mở'} →</button></header>
                {manager ? <div className="ttcm-rail-stat"><b>{departmentTeachers.length}</b><span>{language === 'en' ? 'Department members' : 'Tổ viên'}</span></div> : null}
                <button className="ttcm-rail-link" type="button" onClick={() => setWorkspaceView('personnel')}><Icon name="people" size={17}/>{language === 'en' ? 'Staff directory' : 'Danh sách giáo viên'} <span>→</span></button>
              </section>
              {manager ? <section className="ttcm-rail-section">
                <header><h3><Icon name="folder" size={19}/>{language === 'en' ? 'Recent teacher files' : 'Tệp GV gần đây'}</h3><button type="button" onClick={() => {setWorkspaceView('history');loadPeople();loadResponses();}}>{language === 'en' ? 'View all' : 'Xem tất cả'} →</button></header>
                {recentTeacherFiles.length ? recentTeacherFiles.map(({file,item,entry,key}) => <div className="ttcm-rail-entry ttcm-rail-file" key={key}><span className="ttcm-rail-date"><Icon name="folder" size={18}/></span><span><strong title={file.name}>{file.name || (language === 'en' ? 'Attachment' : 'Tệp đính kèm')}</strong><small>{responseAuthor(entry.author_id)} · {formatReaderTimestamp(entry.created_at)}</small></span><button type="button" onClick={() => downloadAttachment(item,file)} title={language === 'en' ? 'Download' : 'Tải về'} aria-label={language === 'en' ? 'Download' : 'Tải về'}><Icon name="download" size={18}/></button></div>) : <p className="ttcm-rail-empty">{language === 'en' ? 'No submitted files in loaded responses' : 'Chưa có tệp trong phản hồi đã tải.'}</p>}
              </section> : null}
            </aside>
          </div>
        ) : workspaceView === 'schedule' ? <main className="ttcm-m3-schedule-view"><div className="ttcm-m3-schedule-host v1093-work-hub" data-ttcm-schedule-host="true" /><GlobalWorkScheduleCompatibleCenter currentUser={currentUser} language={language} route="ttcm" embedded mountSelector='[data-ttcm-schedule-host="true"]' /></main>
          : workspaceView === 'history' && manager ? (
            <main className="ttcm-history-view" aria-label="Lịch sử và file giáo viên">
              <section className="ttcm-history-toolbar">
                <div className="ttcm-history-toolbar-copy"><strong>Hồ sơ hoạt động giáo viên</strong><span>Theo dõi toàn bộ phản hồi, xác nhận và tệp giáo viên đã gửi cho TTCM.</span></div>
                <div className="ttcm-history-controls">
                  <label className="ttcm-history-field"><span>Giáo viên</span><select value={historyTeacherId} onChange={(event) => { setHistoryTeacherId(event.target.value); setHistoryQuery(''); setHistorySchoolYear(''); setHistoryFileFilter('all'); setExpandedHistoryIds(new Set()); }}><option value="">Chọn giáo viên</option>{departmentTeachers.map((person) => <option key={person.id} value={person.id}>{person.name}</option>)}</select></label>
                  <label className="ttcm-history-field is-year"><span>Năm học</span><select value={historySchoolYear} onChange={(event) => setHistorySchoolYear(event.target.value)} disabled={!historyAcademicYears.length}><option value="all">Tất cả năm học</option>{historyAcademicYears.map((year) => <option key={year} value={year}>{historySchoolYearLabel(year)}</option>)}</select></label>
                  {historyTeacher ? <div className="ttcm-history-teacher"><span className="ttcm-history-avatar">{String(historyTeacher.name || 'GV').trim().split(/\s+/).slice(-2).map((part) => part[0] || '').join('').toUpperCase()}</span><div><b>{historyTeacher.name}</b><small>{historyTeacher.email || 'Giáo viên tổ chuyên môn'}</small></div></div> : null}
                </div>
              </section>

              <section className="ttcm-history-stats" aria-label="Tổng quan hoạt động">
                <article className="ttcm-history-stat is-activity"><div className="ttcm-history-stat-head"><span className="ttcm-history-stat-icon"><Icon name="history" size={16} /></span><span>Lượt hoạt động</span></div><strong>{historySummary.activityCount}</strong><small>Phản hồi / xác nhận đã ghi nhận</small></article>
                <article className="ttcm-history-stat is-content"><div className="ttcm-history-stat-head"><span className="ttcm-history-stat-icon"><Icon name="task" size={16} /></span><span>Nội dung đã tham gia</span></div><strong>{historySummary.itemCount}</strong><small>Yêu cầu TTCM có tương tác</small></article>
                <article className="ttcm-history-stat is-files"><div className="ttcm-history-stat-head"><span className="ttcm-history-stat-icon"><Icon name="folder" size={16} /></span><span>Tệp đã nộp</span></div><strong>{historySummary.fileCount}</strong><small>Giữ đủ các lần nộp, không ghi đè lịch sử</small></article>
                <article className="ttcm-history-stat is-latest"><div className="ttcm-history-stat-head"><span className="ttcm-history-stat-icon"><Icon name="calendar" size={16} /></span><span>Hoạt động gần nhất</span></div><strong>{historySummary.latestAt ? formatHistoryDate(historySummary.latestAt) : '—'}</strong><small>{historySummary.latestAt ? [formatHistoryTime(historySummary.latestAt), historyRelativeLabel(historySummary.latestAt)].filter(Boolean).join(' · ') : 'Chưa có dữ liệu'}</small></article>
              </section>

              <section className="ttcm-history-grid">
                <article className="ttcm-history-panel">
                  <header><div><strong>Lịch sử hoạt động</strong><small>{visibleHistoryTimeline.length} sự kiện{historySchoolYear && historySchoolYear !== 'all' ? ` · ${historySchoolYearLabel(historySchoolYear)}` : ''}</small></div></header>
                  {historyTeacherId && visibleHistoryTimeline.length ? <div className="ttcm-history-timeline ttcm-history-scroll-region">{visibleHistoryTimeline.map((entry) => { const expanded = expandedHistoryIds.has(entry.id); const expandable = historyBodyNeedsExpansion(entry.body); return <div className={`ttcm-history-event is-${entry.statusId || 'responded'}`} key={entry.id}><span className="ttcm-history-event-dot" /><div className="ttcm-history-event-card"><header><b>{entry.label}</b><time>{formatDate(entry.createdAt)}</time></header><h4><button type="button" className="ttcm-history-item-link" onClick={() => openHistoryItem(entry.itemId)}>{entry.itemTitle}</button></h4>{entry.body ? <><p className={!expanded && expandable ? 'is-clamped' : undefined}>{entry.body}</p>{expandable ? <button type="button" className="ttcm-history-expand" onClick={() => toggleHistoryExpanded(entry.id)}>{expanded ? 'Thu gọn' : 'Xem đầy đủ'}</button> : null}</> : null}<div className="ttcm-history-event-primary"><span className={`ttcm-history-chip is-${historyItemTypeClass(entry.itemType)}`}>{entry.itemType}</span><span className={`ttcm-history-status is-${entry.statusId || 'responded'}`}>{entry.statusLabel || 'Đã phản hồi'}</span></div><div className="ttcm-history-meta-line"><span>Phản hồi #{entry.responseIndex}</span>{entry.attachmentCount ? <><span>· Lần nộp #{entry.fileSubmissionIndex}</span><span>· {entry.attachmentCount} tệp</span></> : null}</div></div></div>; })}</div> : <div className="ttcm-history-empty"><Icon name="history" size={30} /><strong>{historyTeacherId ? 'Chưa có hoạt động phù hợp' : 'Chọn giáo viên để xem lịch sử'}</strong><span>{historyTeacherId ? 'Các phản hồi, xác nhận và lần nộp tệp mới sẽ tự động xuất hiện tại đây.' : 'TTCM có thể chọn từng giáo viên trong tổ để xem hồ sơ hoạt động.'}</span></div>}
                </article>

                <article className="ttcm-history-panel">
                  <header><div><strong>Danh sách tệp đã nộp</strong><small>{visibleHistoryFiles.length}/{historySummary.fileCount} tệp{historySchoolYear && historySchoolYear !== 'all' ? ` · ${historySchoolYearLabel(historySchoolYear)}` : ''}</small></div><div className="ttcm-history-search-wrap"><input className="ttcm-history-search" type="search" value={historyQuery} onChange={(event) => setHistoryQuery(event.target.value)} placeholder="Tìm tên tệp hoặc nội dung TTCM…" aria-label="Tìm tệp giáo viên đã nộp" /></div></header>
                  <div className="ttcm-history-filter-chips" aria-label="Bộ lọc file nhanh">{HISTORY_FILE_FILTERS.map((filterOption) => <button type="button" key={filterOption.id} className={`ttcm-history-filter-chip is-${filterOption.id} ${historyFileFilter === filterOption.id ? 'is-selected' : ''}`} aria-pressed={historyFileFilter === filterOption.id} onClick={() => setHistoryFileFilter(filterOption.id)}>{filterOption.label} {historyFileFilterCounts[filterOption.id] ?? 0}</button>)}</div>
                  {historyTeacherId && visibleHistoryFiles.length ? <div className="ttcm-history-files ttcm-history-scroll-region"><table className="ttcm-history-table"><thead><tr><th>Tệp</th><th>Nội dung TTCM</th><th>Ngày nộp</th><th>Lần nộp</th><th>Trạng thái</th><th>Thao tác</th></tr></thead><tbody>{visibleHistoryFiles.map((file) => { const ext = getWorkHubAttachmentExtension(file); const relatedItem = items.find((item) => String(item.id) === String(file.itemId)) || { id: file.itemId, title: file.itemTitle }; return <tr key={file.id}><td><div className="ttcm-history-file-name"><span className={`ttcm-history-file-badge is-${historyFileClass(ext)}`}>{ext ? ext.slice(0, 4).toUpperCase() : 'FILE'}</span><div><b title={file.name}>{file.name || 'Tệp đính kèm'}</b><small>{[ext ? ext.toUpperCase() : '', formatFileSize(file.size)].filter(Boolean).join(' · ') || 'Tệp TTCM'}</small></div></div></td><td><button type="button" className="ttcm-history-item-link" onClick={() => openHistoryItem(file.itemId)}>{file.itemTitle}</button><br /><small>{file.itemType}</small></td><td>{formatFullDate(file.submittedAt) || '—'}</td><td><span className={`ttcm-history-round ${file.submissionIndex > 1 ? 'is-later' : ''}`}>Lần {file.submissionIndex}</span></td><td><span className={`ttcm-history-status is-${file.statusId || 'submitted'}`}>{file.statusLabel || 'Đã nộp'}</span></td><td><div className="ttcm-history-actions"><button type="button" onClick={() => previewAttachment(relatedItem, file)} title="Xem trước" aria-label={`Xem ${file.name || 'tệp'}`}><Icon name="eye" size={17} /></button><button type="button" onClick={() => downloadAttachment(relatedItem, file)} title="Tải về" aria-label={`Tải ${file.name || 'tệp'}`}><Icon name="download" size={17} /></button></div></td></tr>; })}</tbody></table></div> : <div className="ttcm-history-empty"><Icon name="folder" size={30} /><strong>{historyTeacherId ? ((historyQuery || historyFileFilter !== 'all') ? 'Không tìm thấy tệp phù hợp' : 'Giáo viên chưa nộp tệp') : 'Chưa chọn giáo viên'}</strong><span>Toàn bộ tệp đính kèm trong các lần phản hồi TTCM sẽ được tập hợp ở đây và vẫn giữ riêng từng lần nộp.</span></div>}
                </article>
              </section>
            </main>
          )
          : <main className="ttcm-m3-personnel-view" aria-label="Nhân sự tổ chuyên môn"><PersonnelLookup currentUser={currentUser} language={language} /></main>}

        {fileViewer ? createPortal(
          <div className="ttcm-m3-compose-layer ttcm-m3-file-viewer-layer" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) closeFileViewer(); }}>
            <section className="ttcm-m3-file-viewer" role="dialog" aria-modal="true" aria-label={`Xem trước ${fileViewer.name || 'tài liệu'}`}>
              <header><div className="ttcm-m3-file-viewer-title"><span><Icon name="folder" size={21} /></span><div><strong>{fileViewer.name || 'Tài liệu'}</strong><small>{[fileViewer.ext ? fileViewer.ext.toUpperCase() : '', formatFileSize(fileViewer.attachment?.size)].filter(Boolean).join(' · ') || 'Tệp đính kèm TTCM'}</small></div></div><button type="button" className="ttcm-m3-icon-button" onClick={closeFileViewer} aria-label="Đóng"><Icon name="close" /></button></header>
              <div className={`ttcm-m3-file-viewer-body is-${fileViewer.kind || 'loading'}`}>
                {fileViewer.loading ? <div className="ttcm-m3-file-viewer-state"><span className="ttcm-m3-file-spinner" /><strong>Đang chuẩn bị bản xem trước…</strong></div> : null}
                {!fileViewer.loading && fileViewer.kind === 'error' ? <div className="ttcm-m3-file-viewer-state is-error"><Icon name="folder" size={30} /><strong>Chưa thể xem trước tệp này</strong><small>{fileViewer.error}</small></div> : null}
                {fileViewer.kind==='sandbox-edit'?<div style={{padding:20,display:'grid',gap:12}}>
                  <strong>Chỉnh sửa bản tệp mô phỏng</strong><small>Chỉ thay đổi bản sao trong bộ nhớ, không gửi lên Google Drive.</small>
                  {fileViewer.text!==null?<><textarea aria-label="Nội dung tệp mô phỏng" rows={12} value={fileViewer.text} onChange={e=>setFileViewer(v=>({...v,text:e.target.value}))}/><button className="ttcm-m3-filled-button" onClick={()=>saveSandboxAttachment(new File([fileViewer.text],fileViewer.name,{type:'text/plain'}))}>Lưu bản mô phỏng</button></>:null}
                  <label>Thay thế bằng bản đã chỉnh sửa <input type="file" accept={'.'+fileViewer.ext} onChange={e=>{if(e.target.files?.[0])saveSandboxAttachment(e.target.files[0])}}/></label>
                  {fileViewer.error?<p role="alert">{fileViewer.error}</p>:null}
                </div>:null}
                {fileViewer.kind==='sandbox-saved'?<div className="ttcm-m3-file-viewer-state"><strong>Đã lưu bản tệp mô phỏng</strong><small>Không thay đổi tệp gốc.</small></div>:null}
                {!fileViewer.loading && fileViewer.kind === 'text' ? <pre className="ttcm-m3-text-preview">{fileViewer.text || ''}</pre> : null}
                {!fileViewer.loading && fileViewer.kind === 'image' ? <img className="ttcm-m3-image-preview" src={fileViewer.url} alt={fileViewer.name || 'Tài liệu'} /> : null}
                {!fileViewer.loading && fileViewer.kind === 'audio' ? <audio className="ttcm-m3-media-preview" controls src={fileViewer.url} /> : null}
                {!fileViewer.loading && fileViewer.kind === 'video' ? <video className="ttcm-m3-media-preview" controls src={fileViewer.url} /> : null}
                {!fileViewer.loading && fileViewer.kind === 'iframe' ? <iframe className="ttcm-m3-iframe-preview" title={fileViewer.name || 'Xem trước tài liệu'} src={fileViewer.url} allow="fullscreen" /> : null}
              </div>
              <footer><div><span>Bản xem trước</span><small>{fileViewer.externalOffice ? 'Hiển thị bằng Microsoft Office Viewer' : 'Hiển thị trực tiếp trong Brian'}</small></div><div>{manager && (fileViewer.item?.created_by === currentUser?.id || fileViewer.item?.owner_id === currentUser?.id) ? <button type="button" className="ttcm-m3-tonal-button" onClick={() => editAttachment(fileViewer.item, fileViewer.attachment)}><Icon name="edit" size={17} />Sửa trực tiếp</button> : null}<button type="button" className="ttcm-m3-filled-button" onClick={() => downloadAttachment(fileViewer.item, fileViewer.attachment)}><Icon name="download" size={17} />Tải về</button></div></footer>
            </section>
          </div>
        , document.body) : null}

        {responseViewerItem && manager ? createPortal(
          <div className="ttcm-m3-compose-layer" role="presentation"><section className="ttcm-m3-response-dialog ttcm-m3-response-viewer" aria-label="Phản hồi của tổ viên"><header><div><strong>Phản hồi của tổ viên</strong><small>{responseViewerItem.title}</small></div><button type="button" className="ttcm-m3-icon-button" onClick={() => setResponseViewerItem(null)} aria-label="Đóng"><Icon name="close" /></button></header><div className="ttcm-m3-response-list">{responsesForItem(responseViewerItem.id).map((entry) => <article key={entry.id}><header><span className="ttcm-m3-avatar">{String(responseAuthor(entry.author_id)).trim().split(/\s+/).slice(-2).map((part) => part[0] || '').join('').toUpperCase()}</span><div><b>{responseAuthor(entry.author_id)}</b><small>{formatDate(entry.created_at)}</small></div></header><p>{entry.body || 'Đã xác nhận.'}</p>{Array.isArray(entry.attachments) && entry.attachments.length ? <div className="ttcm-m3-attachments">{entry.attachments.map((attachment, index) => <button key={`${entry.id}-${index}`} type="button" onClick={() => previewAttachment(responseViewerItem, attachment)}><Icon name="download" size={17} /><span>{attachment.name || `Tệp ${index + 1}`}</span></button>)}</div> : null}</article>)}{!responsesForItem(responseViewerItem.id).length ? <div className="ttcm-m3-response-empty"><Icon name="people" size={28} /><strong>Chưa có phản hồi</strong><span>Phản hồi, xác nhận và tệp của tổ viên sẽ xuất hiện tại đây.</span></div> : null}</div><footer><button type="button" className="ttcm-m3-filled-button" onClick={() => setResponseViewerItem(null)}>Đóng</button></footer></section></div>
        , document.body) : null}

        {responseItem && userIsAssignee(responseItem, currentUser?.id) ? createPortal(
          <div className="ttcm-m3-compose-layer" role="presentation"><form className="ttcm-m3-response-dialog" onSubmit={submitResponse}><header><div><strong>{typeForItem(responseItem).id === 'feedback' ? 'Gửi góp ý' : 'Phản hồi yêu cầu'}</strong><small>{responseItem.title}</small></div><button type="button" className="ttcm-m3-icon-button" onClick={() => { setResponseItem(null); setResponseFiles([]); }} aria-label="Đóng"><Icon name="close" /></button></header><label className="ttcm-m3-field"><span>Nội dung phản hồi</span><textarea value={responseText} onChange={(event) => setResponseText(event.target.value)} rows={5} placeholder="Nhập góp ý, kết quả thực hiện hoặc nội dung cần phản hồi…" /></label><div className="ttcm-m3-field ttcm-m3-multi-upload"><span>Tệp đính kèm <small>({responseFiles.length}/{WORK_HUB_MAX_ATTACHMENTS} tệp · tối đa 50 MB/tệp · hỗ trợ tệp nén)</small></span><input type="file" multiple accept={WORK_HUB_ATTACHMENT_ACCEPT} aria-label="Chọn tối đa 10 tệp phản hồi" onChange={selectResponseFiles} /><div className="ttcm-m3-upload-copy"><span>PDF, Word, Excel/CSV, PowerPoint, ảnh, văn bản, ZIP/RAR/7Z/TAR/GZ, âm thanh và video.</span>{responseFiles.length ? <button type="button" className="ttcm-m3-text-button" onClick={() => { setResponseFiles([]); setError(''); }}>Xóa tất cả</button> : null}</div>{responseFiles.length ? <div className="ttcm-m3-selected-files">{responseFiles.map((selectedFile, index) => <div className="ttcm-m3-selected-file" key={selectedFileKey(selectedFile)}><div className="ttcm-m3-selected-file-main"><span className="ttcm-m3-selected-file-icon"><Icon name="folder" size={18} /></span><span><b>{selectedFile.name}</b><small>{String(selectedFile.name || '').split('.').pop()?.toUpperCase() || 'FILE'} · {formatFileSize(selectedFile.size)}</small></span></div><button type="button" className="ttcm-m3-selected-file-remove" onClick={() => removeResponseFile(index)}>Xóa</button></div>)}</div> : null}</div>{error ? <div className="ttcm-m3-banner is-error">{error}</div> : null}<footer><button type="button" className="ttcm-m3-text-button" onClick={() => { setResponseItem(null); setResponseFiles([]); }}>Hủy</button><button type="submit" className="ttcm-m3-filled-button" disabled={busy}>{busy ? `Đang gửi${responseFiles.length ? ` ${responseFiles.length} tệp` : ''}…` : 'Gửi phản hồi'}</button></footer></form></div>
        , document.body) : null}

        {composeOpen && manager ? createPortal(
          <div className="ttcm-m3-compose-layer" role="presentation"><form ref={composerRef} className="ttcm-m3-compose" role="dialog" aria-modal="true" aria-labelledby={composerTitleId} tabIndex={-1} onSubmit={editingId ? saveEditedCommunication : saveCommunication}>
            <header><div><h2 id={composerTitleId} className="hue-surface-title">{editingId ? 'Chỉnh sửa nội dung TTCM' : 'Tạo nội dung TTCM'}</h2><small>{editingId ? 'Thay đổi sẽ cập nhật cùng một nội dung đã gửi.' : 'Chọn đúng loại nội dung và người nhận.'}</small></div><button type="button" className="ttcm-m3-icon-button" onClick={() => { setComposeOpen(false); setEditingId(''); setFiles([]); }} aria-label="Đóng"><Icon name="close" /></button></header>
            <div className="ttcm-m3-type-grid" role="group" aria-label={language === 'en' ? 'Content type' : 'Loại nội dung'}>{CONTENT_TYPES.map((entry) => <button key={entry.id} type="button" className={kind === entry.id ? 'is-selected' : ''} aria-pressed={kind === entry.id} onClick={() => setKind(entry.id)}><span><Icon name={entry.glyph} size={20} /></span><b>{entry.label}</b><small>{entry.helper}</small></button>)}</div>
            <label className="ttcm-m3-field"><span>Tiêu đề</span><input value={title} onChange={(event) => setTitle(event.target.value)} maxLength={180} placeholder="Nhập tiêu đề ngắn gọn" /></label>
            <label className="ttcm-m3-field"><span>Nội dung</span><textarea value={description} onChange={(event) => setDescription(event.target.value)} rows={5} placeholder="Mô tả nội dung, yêu cầu hoặc hướng dẫn cần thiết" /></label>
            <div className="ttcm-m3-field-row"><label className="ttcm-m3-field"><span>Hạn xử lý <small>(nếu có)</small></span><input type="datetime-local" value={dueAt} onChange={(event) => setDueAt(event.target.value)} /></label><div className="ttcm-m3-field ttcm-m3-multi-upload"><span>Tệp đính kèm <small>({files.length}/{WORK_HUB_MAX_ATTACHMENTS} tệp · tối đa 50 MB/tệp)</small></span><input type="file" multiple accept={WORK_HUB_ATTACHMENT_ACCEPT} aria-label="Chọn tối đa 10 tệp đính kèm" onChange={selectComposerFiles} /><div className="ttcm-m3-upload-copy"><span>PDF, Word, Excel/CSV, PowerPoint, ảnh, văn bản, file nén, âm thanh và video.</span>{files.length ? <button type="button" className="ttcm-m3-text-button" onClick={() => { setFiles([]); setError(''); }}>Xóa tất cả</button> : null}</div>{editingId && !files.length && editingAttachments.length ? <div className="ttcm-m3-upload-existing">Đang giữ {editingAttachments.length} tệp hiện tại. Chọn tệp mới nếu muốn thay toàn bộ.</div> : null}{files.length ? <div className="ttcm-m3-selected-files">{files.map((selectedFile, index) => <div className="ttcm-m3-selected-file" key={selectedFileKey(selectedFile)}><div className="ttcm-m3-selected-file-main"><span className="ttcm-m3-selected-file-icon"><Icon name="folder" size={18} /></span><span><b>{selectedFile.name}</b><small>{String(selectedFile.name || '').split('.').pop()?.toUpperCase() || 'FILE'} · {formatFileSize(selectedFile.size)}</small></span></div><button type="button" className="ttcm-m3-selected-file-remove" onClick={() => removeComposerFile(index)}>Xóa</button></div>)}</div> : null}</div></div>
            <section className="ttcm-m3-recipients"><header><div><strong>Người nhận</strong><small>{selectedRecipients.length}/{departmentRecipients.length} người được chọn · TTCM luôn được nhận</small></div><div><button type="button" className="ttcm-m3-text-button" onClick={() => setSelectedRecipients(departmentRecipients.map((person) => person.id))}>Toàn bộ tổ</button><button type="button" className="ttcm-m3-text-button" onClick={() => setSelectedRecipients(uniqueIds([currentUser?.id]))}>Bỏ chọn tổ viên</button></div></header><input className="ttcm-m3-search" value={recipientQuery} onChange={(event) => setRecipientQuery(event.target.value)} placeholder="Tìm giáo viên…" /><div className="ttcm-m3-recipient-list">{visibleRecipients.map((person) => { const isSelf = String(person.id) === String(currentUser?.id); return <label key={person.id}><input type="checkbox" checked={isSelf || selectedRecipients.includes(person.id)} disabled={isSelf} onChange={() => toggleRecipient(person.id)} /><span className="ttcm-m3-avatar">{String(person.name || 'GV').trim().split(/\s+/).slice(-2).map((part) => part[0] || '').join('').toUpperCase()}</span><span><b>{person.name}{isSelf ? ' · TTCM' : ''}</b><small>{person.email || 'Giáo viên'}{isSelf ? ' · luôn nhận nội dung' : ''}</small></span></label>; })}{!visibleRecipients.length ? <div className="ttcm-m3-recipient-empty">Chưa tìm thấy giáo viên phù hợp.</div> : null}</div></section>
            {error ? <div className="ttcm-m3-banner is-error">{error}</div> : null}<footer><button type="button" className="ttcm-m3-text-button" onClick={() => { setComposeOpen(false); setEditingId(''); setFiles([]); }}>Hủy</button><button type="submit" className="ttcm-m3-filled-button" disabled={busy}>{busy ? (editingId ? 'Đang lưu…' : `Đang gửi ${files.length ? `${files.length} tệp…` : '…'}`) : (editingId ? 'Lưu thay đổi' : 'Gửi đến người nhận')}</button></footer>
          </form></div>
        , document.body) : null}
      </section>
    </div>, pageHost,
  ) : null;

  return <>{tab}{panel}</>;
}
