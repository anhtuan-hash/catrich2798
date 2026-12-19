import { BookLoader, ShimmerRows } from '../components/ui/AugustverseUI.jsx';
import { Skeleton } from '../components/ui/Feedback.jsx';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import GradebookWorkspace from '../components/gradebook/GradebookWorkspace.jsx';
import { normalizeGradebook } from '../components/gradebook/GradebookMacEngine.jsx';
import GradebookOverview from '../features/gradebook/components/GradebookOverview.jsx';
import { buildAssignedOverview } from '../utils/gradebookOverview.js';
import { isGrade12Class } from '../utils/gradebookMockExams.js';
import { gradeRoundScore,gradeScoreNumber,gradeSemesterAverage } from '../utils/homeroomGradebookExport.js';
import { semesterProgressSections } from '../utils/gradebookSemesterMission.js';
import { UsersRound, Plus, BookOpenCheck, Pencil, LayoutDashboard, BookOpen, BarChart3 } from 'lucide-react';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import { readGradebookHero, readCachedGradebookHero, normalizeGradebookHero, DEFAULT_GRADEBOOK_HERO, GRADEBOOK_HERO_CHANGED_EVENT } from '../utils/gradebookHeroCms.js';
const GradebookHeroEditor = React.lazy(() => import('../components/GradebookHeroEditor.jsx'));
import GradebookRosterHistoryPanel from '../components/gradebook/GradebookRosterHistoryPanel.jsx';
import SubjectStudentsTab from '../components/homeroom/SubjectStudentsTab.jsx';
import {
  createGradebookClass,
  listGradebookClasses,
  listLocalGradebookClasses,
  loadGradebookClass,
  readGradebookOverviewWorkspaces,
  loadLocalGradebookClass,
  saveGradebookClass,
  saveLocalGradebookClass,
} from '../utils/gradebookWorkspaceStore.js';
import {
  hydrateGradebookWithSharedRoster,
  mergeSharedRosterIntoWorkspace,
  projectSharedRosterStudents,
} from '../utils/gradebookRosterStore.js';
import {
  saveSharedGradebookRosterSafely,
  subscribeSharedGradebookRoster,
} from '../utils/gradebookRosterSync.js';
import {
  listMyGradebookTeachingAssignments,
  matchGradebookClassToAssignment,
} from '../utils/gradebookTeachingAssignments.js';
import { attachVerifiedGradebookAssignment, evaluateGradebookAssignmentLifecycle, isAssignedGradebookWorkspace, currentSchoolYear, normalizeSchoolYear } from '../utils/gradebookAssignmentLifecycle.js';
import { makeWorkspaceId } from '../utils/homeroomPhase3.js';
import { getClassTypeLabel } from '../utils/homeroomClassTypes.js';
import '../styles/homeroom-complete.css';
import '../styles/GradebookMacShell.css';
import '../styles/GradebookMacRoster.css';
import '../styles/GradebookHeroCanvas.css';
import '../styles/GradebookHeroRefined.css';
import '../styles/GradebookHeroCommand.css';
import '../styles/GradebookHueEditorial.css';
import '../features/gradebook/design-system/workspace.css';
import { Drawer } from '../features/gradebook/components/Primitives.jsx';
import ClassDirectory from '../features/gradebook/components/ClassDirectory.jsx';
import '../features/gradebook/design-system/classes.css';
import { GradebookShell, GradebookHero, ScrollArea, SCREENS } from '../features/gradebook/shell/GradebookShell.jsx';
import '../features/gradebook/design-system/tokens.css';
import '../features/gradebook/design-system/shell.css';

const EMPTY_CLASS = {
  className: '',
  schoolYear: '2026-2027',
  semester: 'Học kỳ I',
  grade: '',
  room: '',
  teachingSubject: 'Tiếng Anh',
};

function userIdentity(user) {
  return String(user?.id || user?.authId || user?.email || 'guest').trim().toLowerCase();
}

function selectionKey(user) {
  return `bes-gradebook-active-class-v1:${userIdentity(user)}`;
}

function readSelectedClassId(user, items = []) {
  let stored = '';
  try { stored = localStorage.getItem(selectionKey(user)) || ''; } catch { /* optional */ }
  const active = items.filter((item) => item.status !== 'archived');
  return active.some((item) => item.id === stored) ? stored : active[0]?.id || '';
}

function persistSelectedClassId(user, id) {
  try { localStorage.setItem(selectionKey(user), id || ''); } catch { /* optional */ }
}

function classLabel(item) {
  const type = item?.classType ? getClassTypeLabel(item.classType) : 'Lớp';
  return `${item?.className || 'Chưa đặt tên'} · ${type}`;
}

function findAssignmentClass(classes, assignment) {
  return classes.find((item) => matchGradebookClassToAssignment(item, assignment)) || null;
}

function rosterFingerprint(students = []) {
  return JSON.stringify(projectSharedRosterStudents(students));
}

function rosterStatusLabel(source, vi = true) {
  if (source === 'roster-cloud') return vi ? '✓ Danh sách dùng chung' : '✓ Shared roster';
  if (source === 'roster-cloud-promoted') return vi ? '✓ Danh sách toàn trường · đã hợp nhất' : '✓ School roster · promoted';
  if (source === 'roster-realtime') return vi ? '● Danh sách dùng chung · realtime' : '● Shared roster · realtime';
  if (source === 'roster-conflict-resolved') return vi ? '✓ Danh sách dùng chung · đã hòa giải' : '✓ Shared roster · conflict resolved';
  if (source === 'roster-concurrent-retry') return vi ? 'Danh sách dùng chung · cần kiểm tra lại' : 'Shared roster · review needed';
  if (source === 'roster-master-missing') return vi ? 'Chưa có danh sách chuẩn' : 'Master roster unavailable';
  if (source === 'roster-cloud-empty') return vi ? 'Danh sách dùng chung sẵn sàng' : 'Shared roster ready';
  if (source === 'assignment-unverified') return vi ? 'Chưa xác minh phân công' : 'Assignment unverified';
  if (source === 'assignment-ended') return vi ? 'Roster chỉ đọc · hết phân công' : 'Read-only roster · assignment ended';
  if (source === 'historical-roster') return vi ? 'Roster lịch sử · chỉ đọc' : 'Historical roster · read only';
  if (source === 'roster-table-pending') return vi ? 'Danh sách cục bộ · chờ kích hoạt cloud' : 'Local roster · cloud pending';
  if (source === 'roster-cloud-error') return vi ? 'Danh sách cục bộ · lỗi đồng bộ' : 'Local roster · sync issue';
  if (source === 'roster-local' || source === 'no-cloud') return vi ? 'Danh sách cục bộ' : 'Local roster';
  return vi ? 'Đang kiểm tra danh sách…' : 'Checking roster…';
}

function lifecycleExplanation(lifecycle) {
  if (lifecycle.status === 'ended') {
    return 'TTCM không còn phân công bạn dạy lớp này. Sổ điểm cá nhân vẫn được giữ để xem, hoàn thiện hồ sơ và xuất báo cáo; roster dùng chung chuyển sang chỉ đọc.';
  }
  if (lifecycle.status === 'historical') {
    return 'Đây là sổ điểm của năm học cũ. Brian giữ dữ liệu lịch sử nhưng không tiếp tục đồng bộ/chỉnh roster dùng chung của năm hiện hành.';
  }
  if (lifecycle.status === 'active') return 'Danh sách chuẩn chỉ chỉnh sửa tại Brian Team.';
  if (lifecycle.status === 'unverified') {
    return 'Brian chưa xác minh được phân công từ Brian Team.';
  }
  return '';
}

export default function GradebookStudio({ currentUser, language = 'vi' }) {
  const initialCatalog = useMemo(
    () => listLocalGradebookClasses(currentUser),
    [currentUser?.id, currentUser?.authId, currentUser?.email],
  );
  const initialId = useMemo(
    () => readSelectedClassId(currentUser, initialCatalog),
    [currentUser?.id, currentUser?.authId, currentUser?.email],
  );

  const [catalog, setCatalog] = useState(initialCatalog);
  const [workspaceId, setWorkspaceId] = useState(initialId);
  const [workspace, setWorkspace] = useState(() => initialId ? loadLocalGradebookClass(currentUser, initialId) : null);
  const workspaceRef = useRef(workspace);
  workspaceRef.current = workspace;
  const [view, setView] = useState('gradebook');
  const [studioScreen, setStudioScreen] = useState('overview');
  const [rosterOpen, setRosterOpen] = useState(false);
  const [selectedSemester, setSelectedSemester] = useState('semester1');
  const [gradebookAction, setGradebookAction] = useState(null);
  const [loading, setLoading] = useState(false);
  const [saving, setSaving] = useState(false);
  const [gradebookDirty, setGradebookDirty] = useState(false);
  const [message, setMessage] = useState('');
  const [createOpen, setCreateOpen] = useState(() => !initialId);
  const [classDraft, setClassDraft] = useState(EMPTY_CLASS);
  const [teachingAssignments, setTeachingAssignments] = useState([]);
  const [assignmentSource, setAssignmentSource] = useState('loading');
  const [portfolioSnapshot,setPortfolioSnapshot]=useState({workspaces:[],loading:true,offline:false,key:''});
  const [rosterSource, setRosterSource] = useState('loading');
  const canEditGradebookHero = isDepartmentLeaderRole(currentUser?.role);
  const [gradebookHeroPublished, setGradebookHeroPublished] = useState(readCachedGradebookHero);
  const [gradebookHeroLoadState, setGradebookHeroLoadState] = useState('loading');
  const [gradebookHeroDraft, setGradebookHeroDraft] = useState(null);
  const [gradebookHeroPreview, setGradebookHeroPreview] = useState(null);
  const [gradebookHeroEditorOpen, setGradebookHeroEditorOpen] = useState(false);
  useEffect(()=>{
    let alive=true;
    let updatedDuringRead=false;
    let publishedResolved=false;
    readGradebookHero({includeDraft:canEditGradebookHero,onPublished:(published)=>{
      if(!alive || updatedDuringRead)return;
      publishedResolved=true;
      setGradebookHeroPublished(published);
      setGradebookHeroLoadState('ready');
    }})
      .then((result)=>{
        if(!alive || updatedDuringRead)return;
        if(result.draft)setGradebookHeroDraft(result.draft);
      })
      .catch((error)=>{
        if(alive && !publishedResolved && !updatedDuringRead)setGradebookHeroLoadState('error');
        console.warn('Gradebook Hero unavailable:',error?.message||error);
      });
    const onUpdate=(event)=>{
      if(!alive || !event?.detail?.published)return;
      updatedDuringRead=true;
      setGradebookHeroPublished(normalizeGradebookHero(event.detail.published));
      setGradebookHeroLoadState('ready');
    };
    window.addEventListener(GRADEBOOK_HERO_CHANGED_EVENT,onUpdate);
    return ()=>{alive=false;window.removeEventListener(GRADEBOOK_HERO_CHANGED_EVENT,onUpdate);};
  },[canEditGradebookHero]);

  // Student management is a dedicated modal. It must not displace the score
  // editor or push the whole class roster into the document flow.
  useEffect(() => {
    if (!rosterOpen) return undefined;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    const onKeyDown = (event) => {
      if (event.key === 'Escape') {
        event.preventDefault();
        setRosterOpen(false);
      }
    };
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [rosterOpen]);

  const activeClasses = useMemo(() => catalog.filter((item) => item.status !== 'archived'), [catalog]);
  const portfolioYear=currentSchoolYear();
  const assignedCandidates=useMemo(()=>activeClasses.filter(item=>normalizeSchoolYear(item.schoolYear)===portfolioYear&&teachingAssignments.some(a=>matchGradebookClassToAssignment(item,a))),[activeClasses,teachingAssignments,portfolioYear]);
  const portfolioKey=JSON.stringify([userIdentity(currentUser),assignmentSource,assignedCandidates.map(c=>[c.id,c.updatedAt]),teachingAssignments.map(a=>a.id)]);
  useEffect(()=>{
    if(studioScreen!=='overview'||assignmentSource!=='brian-team-sync')return;
    let alive=true;
    setPortfolioSnapshot(previous=>({...previous,loading:true,key:portfolioKey,workspaces:[]}));
    readGradebookOverviewWorkspaces(currentUser,assignedCandidates.map(c=>c.id)).then(result=>{
      if(alive)setPortfolioSnapshot({...result,loading:false,key:portfolioKey});
    }).catch(()=>{if(alive)setPortfolioSnapshot({workspaces:[],loading:false,offline:true,key:portfolioKey});});
    return ()=>{alive=false;};
  },[studioScreen,portfolioKey]);
  const portfolioItems=useMemo(()=>{
    if(assignmentSource!=='brian-team-sync'||portfolioSnapshot.key!==portfolioKey)return [];
    const snapshots=portfolioSnapshot.workspaces;
    const norm=v=>String(v||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').toLowerCase().trim().replace(/[^a-z0-9]+/g,'-');
    return teachingAssignments.map(a=>{
      const w=snapshots.find(w=>w.status!=='archived'&&normalizeSchoolYear(w.classProfile?.schoolYear)===portfolioYear&&matchGradebookClassToAssignment(w.classProfile,a));
      const base={key:a.id,className:a.className,subject:a.subject,workspaceId:w?.id||null,students:w?.students||[]};
      if(!w)return base;
      const book=normalizeGradebook(w.learningGradebook,w.learningRecords);
      const subject=Object.entries(book.subjects).find(([key,v])=>norm(key)===norm(a.subject)||norm(v.name)===norm(a.subject))?.[1];
      return {...base,semester:subject?.semesters?.[selectedSemester]||{regular:[],midterm:{},final:{}},mockEligible:isGrade12Class(w.classProfile),mockExams:isGrade12Class(w.classProfile)?subject?.mockExams||[]:[],audit:book.auditHistory||[]};
    });
  },[assignmentSource,portfolioSnapshot,portfolioKey,teachingAssignments,portfolioYear,selectedSemester]);
  const portfolio=useMemo(()=>buildAssignedOverview(portfolioItems,gradeRoundScore,gradeScoreNumber,gradeSemesterAverage,semesterProgressSections),[portfolioItems]);
  const assignedReadyCount = useMemo(() => teachingAssignments.filter(
    (assignment) => Boolean(findAssignmentClass(activeClasses, assignment)),
  ).length, [teachingAssignments, activeClasses]);
  const lifecycle = useMemo(
    () => evaluateGradebookAssignmentLifecycle(workspace, teachingAssignments, assignmentSource),
    [workspace, teachingAssignments, assignmentSource],
  );

  const refreshCatalog = async () => {
    const local = listLocalGradebookClasses(currentUser);
    if (local.length) setCatalog(local);
    const result = await listGradebookClasses(currentUser);
    const items = result.items || local;
    setCatalog(items);
    return items;
  };

  const assignmentFetchRevision=useRef(0);
  const refreshAssignments = async () => {
    const request=++assignmentFetchRevision.current;
    const result = await listMyGradebookTeachingAssignments(currentUser);
    if(request!==assignmentFetchRevision.current)return result;
    setTeachingAssignments(result.assignments || []);
    setAssignmentSource(result.source || (result.ok ? 'brian-team-sync' : 'assignment-sync-error'));
    return result;
  };

  useEffect(() => {
    let alive = true;
    (async () => {
      const [items] = await Promise.all([refreshCatalog(), refreshAssignments()]);
      if (!alive) return;
      const selected = readSelectedClassId(currentUser, items);
      setWorkspaceId((current) => (
        current && items.some((item) => item.id === current && item.status !== 'archived') ? current : selected
      ));
      if (!selected) setCreateOpen(true);
    })();
    return () => { alive = false; };
  }, [currentUser?.id, currentUser?.authId, currentUser?.email]);

  useEffect(() => {
    if (!workspaceId) {
      setWorkspace(null);
      setRosterSource('loading');
      return undefined;
    }

    let alive = true;
    persistSelectedClassId(currentUser, workspaceId);
    const local = loadLocalGradebookClass(currentUser, workspaceId);
    if (local) setWorkspace(local);
    setLoading(!local);
    setRosterSource('loading');

    (async () => {
      try {
        const result = await loadGradebookClass(currentUser, workspaceId);
        if (!result.workspace) return;
        const verifiedWorkspace = attachVerifiedGradebookAssignment(
          result.workspace, teachingAssignments, assignmentSource,
        );
        const access = evaluateGradebookAssignmentLifecycle(
          verifiedWorkspace,
          teachingAssignments,
          assignmentSource,
        );
        const rosterResult = access.sharingAllowed
          ? await hydrateGradebookWithSharedRoster(currentUser, verifiedWorkspace)
          : {
            workspace: verifiedWorkspace,
            source: access.status === 'historical' ? 'historical-roster' : access.status==='unverified' ? 'assignment-unverified' : 'assignment-ended',
          };
        if (!alive) return;
        const hydrated = rosterResult.workspace || verifiedWorkspace;
        const saved = saveLocalGradebookClass(hydrated, currentUser);
        workspaceRef.current = saved;
        setWorkspace(saved);
        setRosterSource(rosterResult.source || 'roster-local');
      } finally {
        if (alive) setLoading(false);
      }
    })();

    return () => { alive = false; };
  }, [
    currentUser?.id,
    currentUser?.authId,
    currentUser?.email,
    workspaceId,
    assignmentSource,
    teachingAssignments,
  ]);

  const flash = (text) => {
    setMessage(text);
    window.clearTimeout(window.__besGradebookStudioMessage);
    window.__besGradebookStudioMessage = window.setTimeout(() => setMessage(''), 4200);
  };

  useEffect(() => {
    if (lifecycle.status === 'ended') setRosterSource('assignment-ended');
    if (lifecycle.status === 'historical') setRosterSource('historical-roster');
  }, [lifecycle.status]);

  useEffect(() => {
    const current = workspaceRef.current;
    if (!current || !workspaceId || !lifecycle.sharingAllowed) return undefined;

    return subscribeSharedGradebookRoster(currentUser, current, ({ roster, updatedBy }) => {
      const latest = workspaceRef.current;
      if (!latest || latest.id !== workspaceId || !roster?.students) return;
      const merged = mergeSharedRosterIntoWorkspace(latest, roster.students,{authoritative:isAssignedGradebookWorkspace(latest)});
      const saved = saveLocalGradebookClass(merged, currentUser);
      workspaceRef.current = saved;
      setWorkspace(saved);

      const selfUpdate = String(updatedBy || '') === String(currentUser?.id || '');
      setRosterSource(selfUpdate ? 'roster-cloud' : 'roster-realtime');
      if (!selfUpdate) {
        flash('Danh sách học sinh vừa được cập nhật từ giáo viên khác. Điểm và ghi chú môn học của bạn vẫn được giữ nguyên.');
      }
    });
  }, [
    currentUser?.id,
    currentUser?.authId,
    currentUser?.email,
    workspaceId,
    lifecycle.sharingAllowed,
    workspace?.classProfile?.assignmentDepartmentId,
    workspace?.classProfile?.assignmentSource,
    workspace?.classProfile?.className,
    workspace?.classProfile?.schoolYear,
  ]);

  useEffect(() => {
    if (!currentUser?.id || typeof window === 'undefined') return undefined;
    let lastRefresh=Date.now();
    const refresh=()=>{lastRefresh=Date.now();void refreshAssignments();};
    const onFocus=()=>{if(Date.now()-lastRefresh>60000)refresh();};
    window.addEventListener('bes-school-class-registry-updated',refresh);
    window.addEventListener('bes-class-roster-updated',refresh);
    window.addEventListener('focus',onFocus);
    return ()=>{
      window.removeEventListener('bes-school-class-registry-updated',refresh);
      window.removeEventListener('bes-class-roster-updated',refresh);
      window.removeEventListener('focus',onFocus);
    };
  },[currentUser?.id]);

  const commit = async (next, successMessage = 'Đã lưu dữ liệu sổ điểm.') => {
    const previous = workspaceRef.current;
    const rosterChanged = rosterFingerprint(next?.students) !== rosterFingerprint(previous?.students);
    if (rosterChanged && !lifecycle.rosterEditable) {
      flash(lifecycleExplanation(lifecycle) || 'Danh sách chuẩn chỉ chỉnh sửa tại Brian Team.');
      return { ok: false, blocked: true, workspace: workspaceRef.current };
    }

    const verifiedNext = attachVerifiedGradebookAssignment(
      next, teachingAssignments, assignmentSource,
    );
    if(rosterChanged && isAssignedGradebookWorkspace(verifiedNext)){
      flash('Danh sách chuẩn chỉ chỉnh sửa tại Brian Team.');
      return {ok:false,blocked:true,workspace:workspaceRef.current};
    }
    const local = saveLocalGradebookClass(verifiedNext, currentUser);
    workspaceRef.current = local;
    setWorkspace(local);
    setSaving(true);

    // Persist the teacher's gradebook before publishing roster changes.
    // A failed cloud save must never leave a student visible in other apps
    // while the initiating gradebook has no durable record of that addition.
    const result = await saveGradebookClass(local, currentUser);
    const rosterResult = result.ok && !result.offline && rosterChanged && lifecycle.sharingAllowed
      && !isAssignedGradebookWorkspace(local)
      ? await saveSharedGradebookRosterSafely(currentUser, local)
      : null;

    setSaving(false);
    if (rosterResult) setRosterSource(rosterResult.ok
      ? (rosterResult.source || 'roster-cloud')
      : (rosterResult.source || 'roster-cloud-error'));

    const gradebookWorkspace = result.workspace || local;
    const resolvedWorkspace = rosterResult?.workspace
      ? { ...gradebookWorkspace, students: rosterResult.workspace.students }
      : gradebookWorkspace;
    const savedResolved = saveLocalGradebookClass(resolvedWorkspace, currentUser);
    workspaceRef.current = savedResolved;
    setWorkspace(savedResolved);

    if (result.ok) {
      if (rosterResult?.conflictResolved) {
        flash(`${successMessage} Brian đã tự hòa giải ${rosterResult.conflicts?.length || 1} trường dữ liệu bị sửa đồng thời.`);
      } else if (rosterChanged && rosterResult && !rosterResult.ok && !rosterResult.missingTable) {
        flash(`${successMessage} Sổ điểm đã lưu; ${rosterResult.message || 'danh sách dùng chung chưa đồng bộ.'}`);
      } else {
        flash(successMessage);
      }
    } else {
      flash(`${successMessage} Đã lưu trên thiết bị; cloud chưa đồng bộ: ${result.message || 'lỗi chưa xác định'}`);
    }
    await refreshCatalog();
    return result;
  };

  const handleRosterRestored = async (restoredWorkspace) => {
    if (!restoredWorkspace) return;
    const local = saveLocalGradebookClass(restoredWorkspace, currentUser);
    workspaceRef.current = local;
    setWorkspace(local);
    setRosterSource('roster-cloud');
    const result = await saveGradebookClass(local, currentUser);
    if (result.ok && result.workspace) {
      const saved = saveLocalGradebookClass(result.workspace, currentUser);
      workspaceRef.current = saved;
      setWorkspace(saved);
    }
    flash('Đã khôi phục roster. Điểm và ghi chú môn học không bị thay đổi.');
  };

  const createClassFromData = async (draft, { fromAssignment = null } = {}) => {
    const className = String(draft.className || '').trim();
    if (!className) {
      flash('Vui lòng nhập tên lớp.');
      return null;
    }
    const schoolYear = String(draft.schoolYear || EMPTY_CLASS.schoolYear).trim() || EMPTY_CLASS.schoolYear;
    const id = makeWorkspaceId(className, schoolYear);
    setSaving(true);
    const result = await createGradebookClass(currentUser, {
      id,
      semester: draft.semester || 'Học kỳ I',
      classProfile: {
        className,
        schoolYear,
        grade: draft.grade || '',
        room: draft.room || '',
        teachingSubject: draft.teachingSubject || fromAssignment?.subject || 'Tiếng Anh',
        assignmentSource: fromAssignment?.source || '',
        assignmentDepartmentId: fromAssignment?.departmentId || '',
        assignmentDepartmentName: fromAssignment?.departmentName || '',
        adviserName: currentUser?.name || currentUser?.email || '',
        adviserEmail: currentUser?.email || '',
      },
    });
    setSaving(false);
    if (!result.ok || !result.workspace) {
      flash(result.message || 'Không thể tạo lớp bộ môn.');
      return null;
    }
    await refreshCatalog();
    setWorkspace(result.workspace);
    workspaceRef.current = result.workspace;
    setWorkspaceId(result.workspace.id);
    persistSelectedClassId(currentUser, result.workspace.id);
    setCreateOpen(false);
    setRosterSource('loading');
    return result.workspace;
  };

  const createClass = async () => {
    if (!canLeaveGradebook()) return;
    setGradebookDirty(false);
    const created = await createClassFromData(classDraft);
    if (!created) return;
    const className = created.classProfile?.className || classDraft.className;
    setClassDraft(EMPTY_CLASS);
    setRosterOpen(true);
    flash(`Đã tạo lớp ${className}. Hãy nhập danh sách học sinh để bắt đầu.`);
  };

  const openAssignment = async (assignment) => {
    if (!canLeaveGradebook()) return;
    setGradebookDirty(false);
    const existing = findAssignmentClass(activeClasses, assignment);
    if (existing) {
      setWorkspaceId(existing.id);
      setView('gradebook');
      flash(`Đã mở Sổ điểm lớp ${assignment.className} · ${assignment.subject}.`);
      return;
    }

    const created = await createClassFromData({
      className: assignment.className,
      schoolYear: activeClasses[0]?.schoolYear || EMPTY_CLASS.schoolYear,
      semester: activeClasses[0]?.semester || 'Học kỳ I',
      grade: assignment.grade,
      room: '',
      teachingSubject: assignment.subject,
    }, { fromAssignment: assignment });
    if (!created) return;
    setRosterOpen(true);
    flash(`Đã khởi tạo Sổ điểm ${assignment.className} · ${assignment.subject} từ phân công TTCM.`);
  };

  const activeMeta = activeClasses.find((item) => item.id === workspaceId);
  const studentCount = (workspace?.students || []).filter((item) => item.active !== false).length;
  const savedGradebook = workspace?.learningGradebook;
  const savedSubjects = savedGradebook?.subjects && typeof savedGradebook.subjects === 'object'
    ? savedGradebook.subjects : {};
  const currentSavedSubject = savedSubjects[savedGradebook?.activeSubject] || Object.values(savedSubjects)[0];
  const activeSubject = workspace?.classProfile?.teachingSubject
    || activeMeta?.teachingSubject
    || currentSavedSubject?.name
    || workspace?.classProfile?.subject
    || '';
  const vi = language === 'vi';
  const rosterLabel = rosterStatusLabel(rosterSource, vi);
  const rosterCloudReady = [
    'roster-cloud',
    'roster-cloud-promoted',
    'roster-cloud-empty',
    'roster-realtime',
    'roster-conflict-resolved',
  ].includes(rosterSource);
  const lifecycleText = lifecycleExplanation(lifecycle);
  const canLeaveGradebook = () => !gradebookDirty
    || window.confirm('Sổ điểm đang có thay đổi chưa lưu. Rời bảng nhập sẽ bỏ những thay đổi này. Bạn có chắc muốn tiếp tục?');
  const switchGradebookClass = (nextId) => {
    if (nextId === workspaceId) return;
    if (!canLeaveGradebook()) return;
    setGradebookDirty(false);
    setRosterOpen(false);
    setWorkspaceId(nextId);
  };
  const navigateStudio = (screen) => {
    if (!SCREENS.some(([id]) => id === screen)) return;
    if (screen === 'students' && gradebookDirty) { window.alert('Hãy lưu hoặc hoàn tác điểm trước khi chỉnh danh sách học sinh.'); return; }
    setRosterOpen(false);
    setView('gradebook');
    setStudioScreen(screen);
  };
  const openStudentRoster = () => {
    if (!canLeaveGradebook()) return;
    if (gradebookDirty) { window.alert('Hãy lưu hoặc hoàn tác điểm trước khi chỉnh danh sách học sinh.'); return; }
    navigateStudio('students');
  };
  const requestGradebookAction = (action) => {
    setRosterOpen(false);
    setView('gradebook');
    setStudioScreen('grades');
    setGradebookAction((current) => ({ action, workspaceId, seq: (current?.seq || 0) + 1 }));
  };



  // Move existing live actions into the redesigned workspace rather than duplicating them.
  const teachingOverview = null;
  const openDirectoryClass = (item) => {
    if (!canLeaveGradebook()) return;
    setGradebookDirty(false);
    setRosterOpen(false);
    setWorkspaceId(item.id);
    navigateStudio('grades');
  };
  const openDirectoryAssignment = async (assignment) => {
    if (!canLeaveGradebook()) return;
    setGradebookDirty(false);
    const linked = findAssignmentClass(activeClasses, assignment);
    if (linked) {
      setRosterOpen(false);
      setWorkspaceId(linked.id);
      navigateStudio('grades');
    } else {
      await openAssignment(assignment);
    }
  };
  const classManagement = <ClassDirectory vi={vi} classes={activeClasses} assignments={teachingAssignments}
    activeId={workspaceId} activeSubject={activeSubject} studentCount={studentCount}
    lifecycle={lifecycle} rosterLabel={rosterLabel} saving={saving} assignmentSource={assignmentSource}
    assignedReadyCount={assignedReadyCount} findLinked={findAssignmentClass}
    onOpenClass={openDirectoryClass} onOpenAssignment={openDirectoryAssignment}
    onAdd={()=>setCreateOpen(true)} onRoster={openStudentRoster} hasWorkspace={Boolean(workspace)}/>;

  const portfolioLoading=assignmentSource==='loading'||(assignmentSource==='brian-team-sync'&&(portfolioSnapshot.loading||portfolioSnapshot.key!==portfolioKey));
  const assignedOverview=portfolioLoading?<section className="ags-card" role="status">{vi?'Đang tổng hợp sổ điểm được phân công…':'Loading assigned gradebooks…'}</section>:assignmentSource!=='brian-team-sync'?<section className="ags-card" role="status">{vi?'Chưa xác minh được phân công. Không thể thống kê toàn bộ sổ điểm.':'Assignments could not be verified. The portfolio is unavailable.'}</section>:<div className="ags-overview">
    {(portfolioSnapshot.offline||portfolioItems.some(item=>!item.workspaceId))&&<p className="ags-muted" role="status">{vi?'Một số sổ điểm chưa được mở hoặc chưa đồng bộ. Chỉ thống kê dữ liệu hiện có.':'Some gradebooks are not initialized or synced. Only available records are counted.'}</p>}
    <GradebookOverview portfolio={portfolio} progress={portfolio.progress} sections={portfolio.sections} audit={portfolioItems.flatMap(item=>(item.audit||[]).map(a=>({...a,id:item.key+'::'+(a.id||a.at),className:item.className}))).sort((a,b)=>String(b.at).localeCompare(String(a.at)))} onNavigate={navigateStudio} onSection={()=>{}} onOpenClass={item=>openDirectoryClass({id:item.workspaceId})}/>
  </div>;
  const gradebookHeroResolved=Boolean(gradebookHeroPreview||gradebookHeroPublished);
  const gradebookHero=normalizeGradebookHero(gradebookHeroPreview||gradebookHeroPublished);
  const gradebookHeroHasMedia=gradebookHero.backgroundType!=='none' && Boolean(gradebookHero.backgroundUrl);
  const gradebookHeroStyle={
    '--gbmac-hero-position':gradebookHero.positionX+'% '+gradebookHero.positionY+'%',
    '--gbmac-hero-fit':gradebookHero.backgroundFit,
    '--gbmac-hero-media-opacity':gradebookHero.opacity/100,
    '--gbmac-hero-title':gradebookHero.headingColor,
    '--grade-editorial-title':gradebookHero.headingColor === DEFAULT_GRADEBOOK_HERO.headingColor ? (gradebookHeroHasMedia ? DEFAULT_GRADEBOOK_HERO.headingColor : undefined) : gradebookHero.headingColor,
    '--gbmac-left-protect':Math.min(1,.79+gradebookHero.shade/100*.23),
    '--gbmac-left-protect-soft':Math.min(1,.62+gradebookHero.shade/100*.26),
  };

  return <GradebookShell screen={studioScreen} vi={vi} hasWorkspace={Boolean(workspace)} onNavigate={navigateStudio}
    hero={<GradebookHero screen={studioScreen} vi={vi} studentCount={studioScreen==='overview'?portfolio.rows.length:studentCount} subject={studioScreen==='overview'?(vi?'Toàn bộ phân công':'All assignments'):activeSubject}
      schoolYear={activeMeta?.schoolYear || '2026–2027'} config={gradebookHero} resolved={gradebookHeroResolved}
      loadState={gradebookHeroLoadState} hasMedia={gradebookHeroHasMedia}
      canEdit={canEditGradebookHero} onEdit={()=>setGradebookHeroEditorOpen(true)}>
        <div className="aug-hero-selectors" role="group" aria-label={vi ? 'Chọn lớp và học kỳ' : 'Select class and semester'}>
          {studioScreen==='overview'?<label><span>{vi?'Phạm vi':'Scope'}</span><strong>{vi?'Toàn bộ lớp được phân công':'All assigned classes'} · {teachingAssignments.length}</strong></label>:<label><span>{vi ? 'Lớp học' : 'Class'}</span><select value={workspaceId}
            disabled={saving || !activeClasses.length} onChange={(event)=>switchGradebookClass(event.target.value)}>
            {!activeClasses.length?<option value="">{vi ? 'Chưa có lớp' : 'No classes'}</option>:null}
            {activeClasses.map(item=><option key={item.id} value={item.id}>{item.className || classLabel(item)}</option>)}
          </select></label>}
          <label><span>{vi ? 'Học kỳ' : 'Semester'}</span><select value={selectedSemester} onChange={(event)=>{
            if(gradebookDirty){window.alert('Hãy lưu hoặc hoàn tác thay đổi trước khi chuyển học kỳ.');return;}
            setSelectedSemester(event.target.value);
          }}><option value="semester1">{vi ? 'Học kỳ I' : 'Semester I'}</option><option value="semester2">{vi ? 'Học kỳ II' : 'Semester II'}</option></select></label>
        </div>
    </GradebookHero>}>

    {canEditGradebookHero ? <React.Suspense fallback={null}><GradebookHeroEditor
      open={gradebookHeroEditorOpen} currentUser={currentUser} language={language}
      initialConfig={gradebookHeroDraft||gradebookHeroPublished}
      onClose={()=>{setGradebookHeroEditorOpen(false);setGradebookHeroPreview(null);}}
      onPreview={setGradebookHeroPreview}
      onPublished={(config)=>{
        setGradebookHeroPublished(config);
        setGradebookHeroLoadState('ready');
        setGradebookHeroDraft(config);
        setGradebookHeroPreview(config);
      }}
    /></React.Suspense> : null}

    <ScrollArea screen={studioScreen}>
    {!teachingAssignments.length && assignmentSource === 'assignment-sync-not-installed' ? <section className="gradebook-assignment-note hr-panel">
      <b>Phân công Brian Team chưa được đồng bộ vào tài khoản này.</b>
      <span>Sổ điểm vẫn hoạt động bình thường bằng các lớp bộ môn tự tạo.</span>
    </section> : null}

    {studioScreen!=='overview'&&lifecycleText ? <section className={`gradebook-lifecycle-banner is-${lifecycle.status}`}>
      <div><b>{lifecycle.label}</b><span>{lifecycleText}</span></div>
    </section> : null}

    <Drawer open={createOpen} title={vi?'Tạo lớp bộ môn mới':'Create a subject class'} onClose={()=>setCreateOpen(false)}><section className="gradebook-studio-create hr-panel">
      <div className="hr-panel-head"><button type="button" className="primary" disabled={saving} onClick={createClass}>{saving ? 'Đang tạo…' : 'Tạo lớp'}</button></div>
      <div className="hr-form-grid four">
        <label><span>Tên lớp</span><input value={classDraft.className} onChange={(event) => setClassDraft({ ...classDraft, className: event.target.value })} placeholder="11.3" /></label>
        <label><span>Môn dạy</span><input value={classDraft.teachingSubject} onChange={(event) => setClassDraft({ ...classDraft, teachingSubject: event.target.value })} placeholder="Tiếng Anh" /></label>
        <label><span>Năm học</span><input value={classDraft.schoolYear} onChange={(event) => setClassDraft({ ...classDraft, schoolYear: event.target.value })} /></label>
        <label><span>Khối</span><input value={classDraft.grade} onChange={(event) => setClassDraft({ ...classDraft, grade: event.target.value })} placeholder="11" /></label>
        <label><span>Phòng</span><input value={classDraft.room} onChange={(event) => setClassDraft({ ...classDraft, room: event.target.value })} /></label>
        <label><span>Giai đoạn</span><select value={classDraft.semester} onChange={(event) => setClassDraft({ ...classDraft, semester: event.target.value })}><option>Học kỳ I</option><option>Học kỳ II</option><option>Cả năm</option></select></label>
      </div>
    </section></Drawer>

    {message ? <div className="gradebook-studio-message" role="status">✓ {message}</div> : null}
    {saving ? <div className="hr-saving-strip"><i />Đang đồng bộ dữ liệu sổ điểm…</div> : null}

    {studioScreen!=='overview'&&loading && !workspace ? <section className="hr-panel gradebook-studio-empty" role="status" aria-busy="true"><h2>{vi ? 'Đang mở lớp…' : 'Loading class…'}</h2><p>{vi ? '@augustverse đang tải dữ liệu lớp và sổ điểm.' : '@augustverse is loading class and gradebook data.'}</p><div style={{display:'grid',justifyItems:'start',gap:10,marginTop:28}}><BookLoader label={vi?'Đang tải sổ điểm':'Loading gradebook'}/><ShimmerRows/></div></section> : null}
    {studioScreen!=='overview'&&!loading && !workspace ? <section className="hr-panel gradebook-studio-empty"><h2>{vi ? 'Chưa có lớp để mở sổ điểm' : 'No class yet'}</h2><p>{vi ? 'Chọn một lớp được TTCM phân công ở phía trên hoặc tự tạo lớp bộ môn.' : 'Choose an assigned class above or create a subject class.'}</p><button type="button" className="primary" onClick={() => setCreateOpen(true)}>＋ {vi ? 'Tạo lớp đầu tiên' : 'Create first class'}</button></section> : null}

    {studioScreen==='overview'&&!workspace?assignedOverview:null}
    {studioScreen!=='overview'&&!workspace && !loading ? <div className="gbmac-setup">{teachingOverview}{classManagement}</div> : null}

    {workspace && rosterOpen ? createPortal(
      <div className="gbmac-roster-overlay" role="presentation">
        <button type="button" className="gbmac-roster-scrim"
          aria-label="Đóng cửa sổ danh sách học sinh" onClick={() => setRosterOpen(false)} />
        <section className="gbmac-roster-sheet" role="dialog" aria-modal="true"
          aria-labelledby="gbmac-roster-title">
          <header className="gbmac-roster-heading">
            <div>
              <h2 id="gbmac-roster-title">Danh sách học sinh</h2>
              <p>{workspace?.classProfile?.className || activeMeta?.className || 'Lớp học'} · {studentCount} học sinh</p>
            </div>
            <button type="button" className="gbmac-roster-close"
              onClick={() => setRosterOpen(false)}>Đóng <span aria-hidden="true">×</span></button>
          </header>
          <div className="gbmac-roster-body">
            {(lifecycle.rosterEditable || lifecycle.status==='active')
              ? <SubjectStudentsTab workspace={workspace} onCommit={commit} masterReadOnly={!lifecycle.rosterEditable} />
              : <section className="hr-panel gradebook-roster-readonly">
                  <h3>Danh sách học sinh đang ở chế độ chỉ đọc</h3>
                  <p>{lifecycleExplanation(lifecycle) || 'Bạn không có quyền chỉnh roster dùng chung của lớp này.'}</p>
                </section>}
            <div className="gbmac-roster-history">
              <GradebookRosterHistoryPanel
                currentUser={currentUser} workspace={workspace}
                canRestore={lifecycle.rosterEditable} onRestored={handleRosterRestored}
              />
            </div>
          </div>
        </section>
      </div>, document.getElementById('root') || document.body
    ) : null}

    {workspace && studioScreen === 'students' ? <section className="ags-roster hr-panel">
       
      {(lifecycle.rosterEditable || lifecycle.status==='active') ? <SubjectStudentsTab workspace={workspace} onCommit={commit} gradebookLayout masterReadOnly={!lifecycle.rosterEditable} /> : <section className="hr-panel gradebook-roster-readonly">
        <h3>Danh sách học sinh đang ở chế độ chỉ đọc</h3><p>{lifecycleExplanation(lifecycle) || 'Bạn không có quyền chỉnh roster dùng chung của lớp này.'}</p>
        <div className="ags-table-scroll"><table><thead><tr><th>STT</th><th>Mã học sinh</th><th>Họ và tên</th></tr></thead><tbody>{(workspace.students || []).filter(s=>s.active!==false).map((s,i)=><tr key={s.id}><td>{i+1}</td><td>{s.code}</td><td>{s.fullName}</td></tr>)}</tbody></table></div>
      </section>}
      <GradebookRosterHistoryPanel currentUser={currentUser} workspace={workspace} canRestore={lifecycle.rosterEditable} onRestored={handleRosterRestored}/>
    </section> : null}
    {workspace && view === 'gradebook' ? (
      <GradebookWorkspace
        workspace={workspace}
        onCommit={commit}
        currentUser={currentUser}
        studioScreen={studioScreen}
        assignedOverview={assignedOverview}
        onStudioScreen={navigateStudio}
        onHeroEdit={canEditGradebookHero && gradebookHeroResolved ? ()=>setGradebookHeroEditorOpen(true) : null}
        teachingOverview={teachingOverview}
        classManagement={classManagement}
        gradebookAction={gradebookAction}
        onDirtyChange={setGradebookDirty}
        semesterIdExternal={selectedSemester}
        onSemesterChangeExternal={setSelectedSemester}
      />
    ) : null}
    </ScrollArea>
  </GradebookShell>;
}
