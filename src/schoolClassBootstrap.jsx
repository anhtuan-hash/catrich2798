import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { readSheet } from 'read-excel-file/browser';
import {
  CheckCircle2,
  FileSpreadsheet,
  Lock,
  RefreshCw,
  Search,
  ShieldCheck,
  Unlock,
  Upload,
  UsersRound,
} from 'lucide-react';
import { getCurrentUser } from './utils/auth.js';
import { isDepartmentLeaderRole } from './utils/roles.js';
import { listTeamTeacherAccounts } from './utils/personnelHub.js';
import { isSupabaseConfigured, supabase } from './utils/supabase.js';
import { currentSchoolYear } from './utils/gradebookAssignmentLifecycle.js';
import { loadMasterRosters, masterActiveCount, planMasterImport, commitMasterImport } from './utils/schoolMasterRoster.js';
import {
  SCHOOL_CLASS_BLUEPRINTS,
  SCHOOL_CLASS_REGISTRY_TABLE,
  assignHomeroomTeacher,
  createDefaultSchoolClassRegistry,
  normalizeSchoolClassRegistry,
  parseSchoolRosterRows,
  schoolClassRegistryStorageKey,
  toggleSubjectTeacher,
} from './utils/schoolClassRegistry.js';
import {
  applyAssignmentLocks,
  getClassAssignmentLock,
  isClassAssignmentLocked,
  lockAllAssignedClasses,
  lockClassAssignment,
  lockedHomeroomConflict,
  preserveAssignmentLocks,
  unlockClassAssignment,
} from './utils/schoolClassAssignmentLock.js';
import './styles/SchoolClassRegistry.css';

const HOST_ID = 'bes-school-class-registry-host';

function safeJson(value, fallback = null) {
  try { return JSON.parse(value); } catch { return fallback; }
}

function normalizeRegistryPayload(raw) {
  const normalized = normalizeSchoolClassRegistry(raw);
  return applyAssignmentLocks(normalized, raw?.assignmentLocks);
}

function loadLocalRegistry(user) {
  try {
    return normalizeRegistryPayload(safeJson(localStorage.getItem(schoolClassRegistryStorageKey(user)), null));
  } catch {
    return normalizeRegistryPayload(createDefaultSchoolClassRegistry());
  }
}

function saveLocalRegistry(user, registry) {
  const normalized = applyAssignmentLocks(
    normalizeSchoolClassRegistry(registry),
    registry?.assignmentLocks,
  );
  try { localStorage.setItem(schoolClassRegistryStorageKey(user), JSON.stringify(normalized)); } catch { /* optional cache */ }
  return normalized;
}

async function loadCloudRegistry(user) {
  if (!isSupabaseConfigured || !user?.id) return { registry: null, cloudReady: false };
  const { data, error } = await supabase
    .from(SCHOOL_CLASS_REGISTRY_TABLE)
    .select('payload,updated_at')
    .eq('owner_id', user.id)
    .maybeSingle();
  if (error) return { registry: null, cloudReady: false, warning: error.message };
  return {
    registry: data?.payload ? normalizeRegistryPayload(data.payload) : null,
    cloudReady: true,
  };
}

async function saveCloudRegistry(user, registry) {
  if (!isSupabaseConfigured || !user?.id) return { ok: true, source: 'local' };
  const payload = applyAssignmentLocks(
    normalizeSchoolClassRegistry(registry),
    registry?.assignmentLocks,
  );
  const { error } = await supabase.from(SCHOOL_CLASS_REGISTRY_TABLE).upsert({
    owner_id: user.id,
    owner_email: user.email || '',
    payload,
    updated_at: new Date().toISOString(),
  }, { onConflict: 'owner_id' });
  if (error) return { ok: false, source: 'local', warning: error.message };
  return { ok: true, source: 'cloud' };
}

function teacherLabel(account) {
  return account?.name || account?.email || 'Giáo viên';
}

function ClassCard({ item, canonical, accounts, lock, onHomeroom, onSubject, onLock, onUnlock }) {
  const actual = canonical ? masterActiveCount(canonical.students) : null;
  const selectedSubjects = new Set(item.assignment.subjectTeacherIds || []);
  const locked = lock?.locked === true;
  const hasAssignment = Boolean(item.assignment.homeroomTeacherId || selectedSubjects.size);
  return (
    <article className={`scr-class-card ${locked ? 'is-assignment-locked' : ''}`}>
      <header>
        <span className={`scr-grade grade-${item.grade}`}>{item.grade}</span>
        <div><h3>Lớp {item.className}</h3><p>{actual === null ? 'Chưa xác minh sĩ số' : actual + ' học sinh'}</p></div>
        <em className={actual !== null && actual === item.expectedCount ? 'is-ready' : ''}>
          {actual === null ? `Dự kiến ${item.expectedCount}` : `${actual}/${item.expectedCount}`}
        </em>
      </header>
      <label className="scr-field">
        <span>Giáo viên chủ nhiệm</span>
        <select
          value={item.assignment.homeroomTeacherId || ''}
          disabled={locked}
          onChange={(event) => onHomeroom(event.target.value)}
        >
          <option value="">Chưa phân công</option>
          {accounts.map((account) => <option key={account.id} value={account.id}>{teacherLabel(account)}</option>)}
        </select>
      </label>
      <details className="scr-subject-picker">
        <summary>Giáo viên bộ môn <b>{selectedSubjects.size || 'Chưa phân công'}</b></summary>
        <div>
          {accounts.map((account) => (
            <label key={account.id}>
              <input
                type="checkbox"
                disabled={locked}
                checked={selectedSubjects.has(account.id)}
                onChange={(event) => onSubject(account.id, event.target.checked)}
              />
              <span><b>{teacherLabel(account)}</b><small>{account.email || ''}</small></span>
            </label>
          ))}
        </div>
      </details>
      <div className="scr-assignment-lock-row">
        {locked ? (
          <>
            <span className="scr-lock-status"><Lock /> Đã khóa phân công</span>
            <button type="button" className="scr-unlock-button" onClick={onUnlock}><Unlock /> Mở khóa</button>
          </>
        ) : (
          <button type="button" className="scr-lock-button" disabled={!hasAssignment} onClick={onLock}>
            <Lock /> {hasAssignment ? 'Khóa phân công' : 'Phân công trước khi khóa'}
          </button>
        )}
      </div>
    </article>
  );
}

function SchoolClassRegistryPanel() {
  const [user, setUser] = useState(null);
  const [registry, setRegistryState] = useState(() => normalizeRegistryPayload(createDefaultSchoolClassRegistry()));
  const [accounts, setAccounts] = useState([]);
  const [canonical, setCanonical] = useState(new Map());
  const [canonicalError, setCanonicalError] = useState('');
  const [importing, setImporting] = useState(false);
  const [grade, setGrade] = useState('all');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [warning, setWarning] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const registryRef = useRef(registry);
  const saveQueueRef = useRef(Promise.resolve());
  const pendingSaveCountRef = useRef(0);
  const mountedRef = useRef(true);

  useEffect(() => {
    let alive = true;
    mountedRef.current = true;
    (async () => {
      const currentUser = await getCurrentUser();
      if (!alive || !currentUser || !isDepartmentLeaderRole(currentUser.role)) return;
      setUser(currentUser);
      const local = loadLocalRegistry(currentUser);
      registryRef.current = local;
      setRegistryState(local);
      const [cloud, directory] = await Promise.all([
        loadCloudRegistry(currentUser),
        listTeamTeacherAccounts(currentUser).catch(() => []),
      ]);
      if (!alive) return;
      setAccounts(directory);
      if (cloud.registry) {
        const localTime = Date.parse(local.updatedAt || 0) || 0;
        const cloudTime = Date.parse(cloud.registry.updatedAt || 0) || 0;
        const selected = cloudTime >= localTime ? cloud.registry : local;
        const cached = saveLocalRegistry(currentUser, selected);
        registryRef.current = cached;
        setRegistryState(cached);
      }
      if (cloud.warning) setWarning('Chưa bật bảng đồng bộ danh mục lớp trên Supabase; dữ liệu vẫn được lưu an toàn trên thiết bị.');
    })();
    return () => {
      alive = false;
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;
    let alive = true, version = 0;
    const reload = async () => {
      const ticket = ++version;
      try {
        const rows = await loadMasterRosters(isSupabaseConfigured ? supabase : null, currentSchoolYear());
        if (alive && ticket === version) { setCanonical(rows); setCanonicalError(rows.size === 27 ? '' : 'Chưa đọc đủ 27 danh sách chuẩn.'); }
      } catch(error) {
        if (alive && ticket === version) { setCanonical(new Map()); setCanonicalError(error.message); }
      }
    };
    reload();
    window.addEventListener('bes-class-roster-updated',reload);
    window.addEventListener('bes-school-class-registry-updated',reload);
    return () => {alive = false;window.removeEventListener('bes-class-roster-updated',reload);window.removeEventListener('bes-school-class-registry-updated',reload);};
  }, [user?.id]);

  const queueCloudSave = (snapshot) => {
    if (!user) return;
    pendingSaveCountRef.current += 1;
    if (mountedRef.current) setSaving(true);
    saveQueueRef.current = saveQueueRef.current
      .catch(() => null)
      .then(() => saveCloudRegistry(user, snapshot))
      .then((result) => {
        if (result?.warning && mountedRef.current) {
          setWarning('Chưa đồng bộ được danh mục lớp lên Supabase; bản trên thiết bị vẫn còn nguyên.');
        }
        return result;
      })
      .finally(() => {
        pendingSaveCountRef.current = Math.max(0, pendingSaveCountRef.current - 1);
        if (mountedRef.current && pendingSaveCountRef.current === 0) setSaving(false);
      });
  };

  const replaceRegistry = (next, { persist = true, successMessage = '' } = {}) => {
    if (!user) return registryRef.current;
    const saved = saveLocalRegistry(user, next);
    registryRef.current = saved;
    setRegistryState(saved);
    if (persist) queueCloudSave(saved);
    if (successMessage) setMessage(successMessage);
    return saved;
  };

  const commitRegistry = (producer, successMessage = '') => {
    const current = registryRef.current;
    const next = typeof producer === 'function' ? producer(current) : producer;
    return replaceRegistry(next, { persist: true, successMessage });
  };

  const visible = useMemo(() => registry.classes.filter((item) => {
    if (grade !== 'all' && item.grade !== grade) return false;
    return !query.trim() || item.className.includes(query.trim());
  }), [registry.classes, grade, query]);
  const totalStudents = canonical.size === 27 ? [...canonical.values()].reduce((sum,row)=>sum+masterActiveCount(row.students),0) : '—';
  const assignedHomerooms = registry.classes.filter((item) => item.assignment.homeroomTeacherId).length;
  const lockedAssignments = registry.classes.filter((item) => isClassAssignmentLocked(registry, item.className)).length;

  const changeHomeroomTeacher = (className, teacherId) => {
    if (isClassAssignmentLocked(registryRef.current, className)) {
      setMessage(`Lớp ${className} đang khóa phân công. Hãy mở khóa trước khi thay đổi.`);
      return;
    }
    const conflict = lockedHomeroomConflict(registryRef.current, teacherId, className);
    if (conflict) {
      setMessage(`Giáo viên này đang là GVCN lớp ${conflict.className} và phân công đó đã khóa.`);
      return;
    }
    commitRegistry((current) => preserveAssignmentLocks(
      assignHomeroomTeacher(current, className, teacherId),
      current,
    ));
  };

  const changeSubjectTeacher = (className, teacherId, enabled) => {
    if (isClassAssignmentLocked(registryRef.current, className)) {
      setMessage(`Lớp ${className} đang khóa phân công. Hãy mở khóa trước khi thay đổi.`);
      return;
    }
    commitRegistry((current) => preserveAssignmentLocks(
      toggleSubjectTeacher(current, className, teacherId, enabled),
      current,
    ));
  };

  const lockOneClass = (className) => {
    commitRegistry(
      (current) => lockClassAssignment(current, className, user),
      `Đã khóa phân công lớp ${className}. Import danh sách học sinh sẽ không thay đổi GVCN/GVBM của lớp này.`,
    );
  };

  const unlockOneClass = (className) => {
    const confirmed = window.confirm(`Mở khóa phân công lớp ${className}? Sau khi mở khóa, Admin/TTCM có thể thay đổi GVCN và giáo viên bộ môn.`);
    if (!confirmed) return;
    commitRegistry(
      (current) => unlockClassAssignment(current, className, user),
      `Đã mở khóa phân công lớp ${className}.`,
    );
  };

  const lockAllCurrentAssignments = () => {
    const before = registryRef.current;
    const beforeCount = before.classes.filter((item) => isClassAssignmentLocked(before, item.className)).length;
    const next = lockAllAssignedClasses(before, user);
    const afterCount = next.classes.filter((item) => isClassAssignmentLocked(next, item.className)).length;
    if (afterCount === beforeCount) {
      setMessage('Không có phân công mới cần khóa.');
      return;
    }
    replaceRegistry(next, {
      persist: true,
      successMessage: `Đã khóa ${afterCount - beforeCount} lớp vừa phân công. Tổng cộng ${afterCount}/27 lớp đang được bảo vệ.`,
    });
  };

  const importWorkbook = async (file) => {
    if (!file || !user || importing) return;
    setImporting(true); setWarning(''); setMessage('Đang kiểm tra danh sách học sinh…');
    try {
      const year = currentSchoolYear();
      const snapshot = await loadMasterRosters(isSupabaseConfigured ? supabase : null, year);
      const parsed = parseSchoolRosterRows(await readSheet(file));
      if (!parsed.totalStudents) throw new Error('Không đọc được học sinh nào từ tệp Excel.');
      if (parsed.warnings.some(message => message.includes('không thuộc danh mục'))) throw new Error('Tệp có lớp không hợp lệ. Kiểm tra trước khi nhập.');
      const plan = planMasterImport(snapshot,parsed);
      if (!plan.plans.length) { setMessage('Không có thay đổi cần lưu. Hồ sơ ngừng học không được tự kích hoạt.'); return; }
      const confirmed = window.confirm(`Nhập danh sách chuẩn: thêm ${plan.added}, sửa ${plan.updated}, bỏ qua ${plan.skippedInactive} hồ sơ ngừng học; ${plan.plans.length} lớp có thay đổi. Không xóa học sinh vắng trong Excel, không sửa phân công hoặc điểm. Tiếp tục?`);
      if (!confirmed) {setMessage('Đã hủy, chưa ghi dữ liệu.');return;}
      const result = await commitMasterImport(supabase,user,year,snapshot,plan);
      setCanonical(result.snapshot);
      for (const className of result.completed) window.dispatchEvent(new CustomEvent('bes-class-roster-updated',{detail:{className,schoolYear:year}}));
      setMessage(`Đã lưu danh sách chuẩn của ${result.completed.length}/${plan.plans.length} lớp.`);
      setWarning([...parsed.warnings,...(result.failed?[`Dừng tại lớp ${result.failed}: ${result.message}. Các lớp chưa xử lý không bị thay đổi. Tải lại và nhập lại nếu cần.`]:[])].join(' '));
    } catch(error) {
      setWarning(error?.message || 'Không thể nhập tệp Excel.');setMessage('');
    } finally {
      setImporting(false);
      if (fileRef.current) fileRef.current.value = '';
    }
  };

  if (!user || !isDepartmentLeaderRole(user.role)) return null;

  return (
    <section className="scr-panel" aria-label="Danh mục 27 lớp toàn trường">
      <header className="scr-hero">
        <div>
          <span><ShieldCheck /> QUẢN LÝ LỚP DÀNH CHO TTCM</span>
          <h2>27 lớp · danh sách học sinh chuẩn</h2>
          <p>Phân công GVCN/GVBM rồi khóa lại. Khi đã khóa, import danh sách hoặc đồng bộ thông thường không được phép thay đổi phân công.</p>
        </div>
        <div className="scr-actions">
          <input ref={fileRef} hidden type="file" accept=".xlsx,.xls" onChange={(event) => importWorkbook(event.target.files?.[0])} />
          <button type="button" onClick={lockAllCurrentAssignments}><Lock /> Khóa các phân công đã có</button>
          <button type="button" disabled={importing} onClick={() => fileRef.current?.click()}><Upload /> Nhập danh sách chuẩn</button>
          <span>{saving ? <RefreshCw className="scr-spin" /> : <CheckCircle2 />}{saving ? 'Đang lưu' : 'Đã sẵn sàng'}</span>
        </div>
      </header>

      <div className="scr-stats">
        <article><FileSpreadsheet /><span><small>Số lớp</small><b>{registry.classes.length}</b></span></article>
        <article><UsersRound /><span><small>Học sinh đang học · danh sách chuẩn</small><b>{totalStudents}</b></span></article>
        <article><ShieldCheck /><span><small>Đã có GVCN</small><b>{assignedHomerooms}/27</b></span></article>
        <article><Lock /><span><small>Đã khóa phân công</small><b>{lockedAssignments}/27</b></span></article>
      </div>

      {message ? <div className="scr-message">{message}</div> : null}
      {warning ? <div className="scr-warning">{warning}</div> : null}
      {canonicalError ? <div className="scr-warning" role="alert">{canonicalError}</div> : null}

      <div className="scr-toolbar">
        <div>{['all', '10', '11', '12'].map((value) => <button type="button" key={value} className={grade === value ? 'is-active' : ''} onClick={() => setGrade(value)}>{value === 'all' ? 'Tất cả' : `Khối ${value}`}</button>)}</div>
        <label><Search /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Tìm lớp…" /></label>
      </div>

      <div className="scr-class-grid">
        {visible.map((item) => (
          <ClassCard
            key={item.className}
            item={item}
            canonical={canonical.get(item.className)}
            accounts={accounts}
            lock={getClassAssignmentLock(registry, item.className)}
            onHomeroom={(teacherId) => changeHomeroomTeacher(item.className, teacherId)}
            onSubject={(teacherId, enabled) => changeSubjectTeacher(item.className, teacherId, enabled)}
            onLock={() => lockOneClass(item.className)}
            onUnlock={() => unlockOneClass(item.className)}
          />
        ))}
      </div>
      <footer className="scr-footnote">
        Phân công được lưu ngay trên thiết bị và đồng bộ tuần tự lên cloud. Khi một lớp đã khóa, snapshot GVCN/GVBM của lớp đó được dùng làm nguồn chuẩn cho tới khi Admin/TTCM chủ động mở khóa.
      </footer>
    </section>
  );
}

let host = null;
let root = null;
let scheduled = false;

function isOverviewActive(shell) {
  const active = shell?.querySelector('.bt-tabs button.is-active');
  return !active || /tổng quan/i.test(active.textContent || '');
}

function ensureSchoolClassRegistryHost() {
  scheduled = false;
  const shell = document.querySelector('.bt-shell');
  if (!shell) {
    if (host) host.hidden = true;
    return;
  }
  const content = shell.querySelector('.bt-content');
  if (!content) return;
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    root = createRoot(host);
    root.render(<SchoolClassRegistryPanel />);
  }
  if (host.parentElement !== shell || host.previousElementSibling !== content) {
    content.insertAdjacentElement('afterend', host);
  }
  host.hidden = !isOverviewActive(shell);
}

function scheduleEnsure() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(ensureSchoolClassRegistryHost);
}

export function installSchoolClassRegistry() {
  if (window.__BES_SCHOOL_CLASS_REGISTRY_INSTALLED__) return;
  window.__BES_SCHOOL_CLASS_REGISTRY_INSTALLED__ = true;
  const observer = new MutationObserver(scheduleEnsure);
  observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
  window.addEventListener('hashchange', scheduleEnsure);
  document.addEventListener('click', scheduleEnsure, true);
  window.setInterval(scheduleEnsure, 1200);
  scheduleEnsure();
}

installSchoolClassRegistry();

export { SCHOOL_CLASS_BLUEPRINTS };

