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
import { loadMasterAssignments, saveMasterAssignments } from './utils/schoolMasterAssignments.js';
import { loadMasterRosters, masterActiveCount, planMasterImport, commitMasterImport } from './utils/schoolMasterRoster.js';
import {
  SCHOOL_CLASS_BLUEPRINTS,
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

function normalizeRegistryPayload(raw) {
  return applyAssignmentLocks(normalizeSchoolClassRegistry(raw),raw?.assignmentLocks);
}

function saveLocalRegistry(user, registry) {
  const normalized = applyAssignmentLocks(
    normalizeSchoolClassRegistry(registry),
    registry?.assignmentLocks,
  );
  try { localStorage.setItem(schoolClassRegistryStorageKey(user), JSON.stringify(normalized)); } catch { /* optional cache */ }
  return normalized;
}

function teacherLabel(account) {
  return account?.name || account?.email || 'Giáo viên';
}

function ClassCard({ item, canonical, accounts, lock, disabled, onHomeroom, onSubject, onLock, onUnlock }) {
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
          disabled={disabled || locked}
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
                disabled={disabled || locked}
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
            <button type="button" className="scr-unlock-button" disabled={disabled} onClick={onUnlock}><Unlock /> Mở khóa</button>
          </>
        ) : (
          <button type="button" className="scr-lock-button" disabled={disabled || !hasAssignment} onClick={onLock}>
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
  const [canonicalReload, setCanonicalReload] = useState(0);
  const [canonicalError, setCanonicalError] = useState('');
  const [importing, setImporting] = useState(false);
  const [grade, setGrade] = useState('all');
  const [query, setQuery] = useState('');
  const [message, setMessage] = useState('');
  const [warning, setWarning] = useState('');
  const [saving, setSaving] = useState(false);
  const fileRef = useRef(null);
  const registryRef = useRef(registry);
  const snapshotRef = useRef(null);
  const busyRef = useRef(false);
  const [assignmentReady,setAssignmentReady] = useState(false);
  const mountedRef = useRef(true);

  useEffect(() => {
    let alive = true;
    mountedRef.current = true;
    (async () => {
      const currentUser = await getCurrentUser();
      if (!alive || !currentUser || !isDepartmentLeaderRole(currentUser.role)) return;
      setUser(currentUser);
      const [directory,cloud] = await Promise.all([
        listTeamTeacherAccounts(currentUser).catch(() => []),
        loadMasterAssignments(isSupabaseConfigured ? supabase : null,currentUser)
          .catch(error=>({error})),
      ]);
      if (!alive) return;
      setAccounts(directory);
      if(cloud.error) {setWarning(cloud.error.message);return;}
      snapshotRef.current=cloud;
      registryRef.current=saveLocalRegistry(currentUser,cloud.registry);
      setRegistryState(registryRef.current);
      setAssignmentReady(true);
    })();
    return () => {
      alive = false;
      mountedRef.current = false;
    };
  }, []);

  useEffect(() => {
    if (!user?.id) return undefined;
    let alive = true, version = 0, refreshTimer;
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
    const scheduleReload = () => { ++version; clearTimeout(refreshTimer); refreshTimer = setTimeout(reload, 100); };
    window.addEventListener('bes-class-roster-updated',scheduleReload);
    window.addEventListener('bes-school-class-registry-updated',scheduleReload);
    return () => {alive = false;clearTimeout(refreshTimer);window.removeEventListener('bes-class-roster-updated',scheduleReload);window.removeEventListener('bes-school-class-registry-updated',scheduleReload);};
  }, [user?.id,canonicalReload]);

  const reloadAssignments = async () => {
    if(!user || busyRef.current || importing) return;
    setCanonicalReload(v=>v+1);
    busyRef.current=true;setSaving(true);setAssignmentReady(false);
    try {
      const cloud=await loadMasterAssignments(isSupabaseConfigured ? supabase:null,user);
      if (!mountedRef.current) return;
      snapshotRef.current=cloud;
      registryRef.current=saveLocalRegistry(user,cloud.registry);
      setRegistryState(registryRef.current);setAssignmentReady(true);setWarning('');
    } catch(error) {snapshotRef.current=null;if(mountedRef.current)setWarning(error.message);}
    finally {busyRef.current=false;if(mountedRef.current)setSaving(false);}
  };

  const commitRegistry = async (producer,successMessage='') => {
    if (!user || !assignmentReady || !snapshotRef.current || busyRef.current) return;
    busyRef.current=true;setSaving(true);setWarning('');setMessage('');
    try {
      const saved=await saveMasterAssignments(supabase,user,snapshotRef.current,producer);
      snapshotRef.current=saved;
      registryRef.current=saveLocalRegistry(user,saved.registry);
      if(mountedRef.current) {
        setRegistryState(registryRef.current);
        if(successMessage)setMessage(successMessage);
      }
      window.dispatchEvent(new CustomEvent('bes-school-class-registry-updated',{detail:{revision:saved.revision}}));
    } catch(error) {
      snapshotRef.current=null;
      if(mountedRef.current){setAssignmentReady(false);setWarning(error.message);}
    } finally {busyRef.current=false;if(mountedRef.current)setSaving(false);}
  };

  const visible = useMemo(() => registry.classes.filter((item) => {
    if (grade !== 'all' && item.grade !== grade) return false;
    return !query.trim() || item.className.includes(query.trim());
  }), [registry.classes, grade, query]);
  const totalStudents = canonical.size === 27 ? [...canonical.values()].reduce((sum,row)=>sum+masterActiveCount(row.students),0) : '—';
  const assignedHomerooms = registry.classes.filter((item) => item.assignment.homeroomTeacherId).length;
  const lockedAssignments = registry.classes.filter((item) => isClassAssignmentLocked(registry, item.className)).length;

  const changeHomeroomTeacher = (className, teacherId) => {
    if (teacherId && !accounts.some(account=>account.id===teacherId)) return;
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
    if (!accounts.some(account=>account.id===teacherId)) return;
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
    commitRegistry(current=>lockAllAssignedClasses(current,user),
      `Đã khóa ${afterCount - beforeCount} lớp vừa phân công. Tổng cộng ${afterCount}/27 lớp đang được bảo vệ.`);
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
      setCanonical(result.snapshot||new Map());
      setCanonicalError(result.refreshWarning||'');
      for (const className of result.completed) window.dispatchEvent(new CustomEvent('bes-class-roster-updated',{detail:{className,schoolYear:year}}));
      setMessage(`Đã xác nhận nhập toàn bộ ${result.completed.length}/${plan.plans.length} lớp trong một giao dịch.`);
      setWarning([...parsed.warnings,...(result.refreshWarning?[result.refreshWarning]:[])].join(' '));
    } catch(error) {
      setWarning(error?.message || 'Không thể nhập tệp Excel.');setMessage('');
      if(/Chưa xác nhận|Máy chủ chưa xác nhận/.test(error?.message||'')){setCanonical(new Map());setCanonicalError('Tải lại danh sách để xác minh kết quả nhập.');}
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
          <button type="button" disabled={!assignmentReady || saving} onClick={lockAllCurrentAssignments}><Lock /> Khóa các phân công đã có</button>
          <button type="button" disabled={importing} onClick={() => fileRef.current?.click()}><Upload /> Nhập danh sách chuẩn</button>
          <button type="button" disabled={saving || importing} onClick={reloadAssignments}><RefreshCw /> Tải lại</button>
          <span>{saving ? <RefreshCw className="scr-spin" /> : <CheckCircle2 />}{saving ? 'Đang lưu' : assignmentReady ? 'Đã sẵn sàng' : 'Chưa đồng bộ'}</span>
        </div>
      </header>

      <div className="scr-stats">
        <article><FileSpreadsheet /><span><small>Số lớp</small><b>{registry.classes.length}</b></span></article>
        <article><UsersRound /><span><small>Học sinh đang học · danh sách chuẩn</small><b>{totalStudents}</b></span></article>
        <article><ShieldCheck /><span><small>Đã có GVCN</small><b>{assignmentReady ? assignedHomerooms+'/27' : '—'}</b></span></article>
        <article><Lock /><span><small>Đã khóa phân công</small><b>{assignmentReady ? lockedAssignments+'/27' : '—'}</b></span></article>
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
            accounts={assignmentReady ? accounts : []}
            lock={getClassAssignmentLock(registry, item.className)}
            disabled={!assignmentReady || saving}
            onHomeroom={(teacherId) => changeHomeroomTeacher(item.className, teacherId)}
            onSubject={(teacherId, enabled) => changeSubjectTeacher(item.className, teacherId, enabled)}
            onLock={() => lockOneClass(item.className)}
            onUnlock={() => unlockOneClass(item.className)}
          />
        ))}
      </div>
      <footer className="scr-footnote">
        Phân công chỉ được xác nhận sau khi lưu thành công trên cloud. Khi một lớp đã khóa, snapshot GVCN/GVBM của lớp đó được dùng làm nguồn chuẩn cho tới khi Admin/TTCM chủ động mở khóa.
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

