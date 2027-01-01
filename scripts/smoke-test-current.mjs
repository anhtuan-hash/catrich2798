// Current smoke fixtures: retain historical behavioral cases while delegating UI contracts to maintained tests.
// The historical suite remains intact at scripts/smoke-test.mjs (run with npm run test:legacy-smoke).
import { ACTIVITY_TEMPLATES, SAMPLE_CONTENT, buildTeacherText, parseActivity } from '../src/utils/activityEngine.js';
import { parseMcqFromText, bankToText } from '../src/utils/library.js';
import { APPS } from '../src/data/apps.js';
import { OFFICIAL_CONDUCT_RULES, CONDUCT_DOCUMENT } from '../src/data/homeroomConduct.js';
import { PETRUS_KY_ACADEMIC_PLAN_DOCUMENT, PETRUS_KY_ACADEMIC_PLAN_2026_2027, PETRUS_KY_CONDUCT_WEEKS, PETRUS_KY_AVERAGE_WEEKS, findPetrusKyConductWeek } from '../src/data/homeroomAcademicPlan.js';
import { makeDefaultHomeroomWorkspace } from '../src/utils/homeroomStore.js';
import { addConductRecord, addConductReward, addCustomConductRule, applyAutomaticConductWeekClosures, buildConductAuditTrail, calculateWeeklyConduct, calculateConductPeriod, buildPeriodRangesFromAcademicCalendar, cancelConductRecord, conductRecordsForWeek, conductWeeksForWorkspace, createAcademicCalendarDefaults, finalizeConductWeek, getConductWeekSummary, inferConductPeriodRanges, reopenConductWeek, resolveConductWeekStart, startOfConductWeek, endOfConductWeek, updateConductRecord, validateAcademicCalendar, DEFAULT_CONDUCT_LOCK_PASSWORD, verifyConductLockPassword, changeConductLockPassword, resetConductLockPassword, resetConductWeekData, isConductWeekLocked } from '../src/utils/homeroomConduct.js';
import fs from 'node:fs';
import assert from 'node:assert/strict';
import '../src/utils/week0ConductPolicy.js';
import { createDefaultLauncherConfig, normalizeLauncherConfig } from '../src/utils/launcherPreferences.js';

const checks = [];
const add = (name, ok, detail = '') => checks.push({ name, ok, detail });

for (const tpl of ACTIVITY_TEMPLATES) {
  const parsed = parseActivity(tpl.id, SAMPLE_CONTENT[tpl.id] || '');
  const text = parsed.ok ? buildTeacherText(`Sample ${tpl.title}`, tpl.id, parsed.data) : '';
  add(`parse ${tpl.id}`, parsed.ok && text.length > 20, `${text.length} chars`);
}

const sample = `1. While I _____ dinner, the phone rang.\nA. was cooking\nB. cooked\nC. cook\nD. have cooked\nAnswer: A\n\n2. They _____ TV when the lights went out. A. watched B. were watching C. watch D. have watched Answer: B`;
const mcq = parseMcqFromText(sample, { level: 'B2-C1', source: 'smoke' });
add('parse MCQ text', mcq.length === 2 && mcq[0].answer === 'A' && mcq[1].answer === 'B', `${mcq.length} questions`);
const bankText = bankToText(mcq, true);
add('bank export text', bankText.includes('Answer: A') && bankText.includes('Answer: B'), `${bankText.length} chars`);

const thptSample = `Câu 1.(VD) Trong cuộc khai thác thuộc địa lần thứ hai ở Đông Dương 1919-1929, thực dân Pháp tập trung đầu tư vào
A. Ngành chế tạo máy.      B. Công nghiệp luyện kim.
C. Đồn điền cao su.        D. Công nghiệp hóa chất.

Lời giải
Chọn C

Câu 2.(NB) Nội dung nào sau đây phản ánh đúng tình hình Việt Nam sau Hiệp định Giơnevơ năm 1954 về Đông Dương?
A. Đất nước tạm thời bị chia cắt làm hai miền Nam, Bắc.
B. Miền Bắc chưa được giải phóng.
C. Miền Nam đã được giải phóng.
D. Cả nước được giải phóng và thống nhất.
Đáp án: A`;
const thptMcq = parseMcqFromText(thptSample, { level: 'THPT', source: 'smoke-thpt' });
add('parse THPT Google Form style', thptMcq.length === 2 && thptMcq[0].answer === 'C' && thptMcq[1].answer === 'A', `${thptMcq.length} questions`);

const removedSlugs = [
  'smart-teaching-workflow-v94',
  'advanced-teacher-suite',
  'teacher-operating-system',
  'exam-builder-pro',
  'worksheet-studio',
  'cloze-test-generator',
  'word-formation-lab',
  'interactive-game-factory',
  'presentation-builder',
  'lesson-to-activity-converter',
  'teacher-workload-planner',
  'class-performance-analyzer',
  'student-support-tracker',
  'department-document-hub',
  'student-practice-portal',
  'vocabulary-mastery-app',
  'speaking-practice-room',
  'meeting-minutes-assistant',
];
const appSlugs = new Set(APPS.map((item) => item.slug));
const retiredV1167Slugs = [
  'worksheet-factory', 'smart-id', 'speaking-studio', 'english-lesson-integration',
  'grammar-builder', 'writing-studio', 'pronunciation-coach', 'ai-workspace',
  'classroom-delivery', 'learning-intelligence',
];
add('V11.6.7 retired app cards are absent', retiredV1167Slugs.every((slug) => !appSlugs.has(slug)), `${APPS.length} active app cards remain`);
add('V9.4.4 removed requested app cards', removedSlugs.every((slug) => !appSlugs.has(slug)), `${APPS.length} active app cards`);
const homeroomConductDataSource = fs.readFileSync(new URL('../src/data/homeroomConduct.js', import.meta.url), 'utf8');
const conductPdfPath = new URL('../public/documents/Quyet-dinh-95-QD-PEK-Noi-quy-va-cham-diem-thi-dua-2025.pdf', import.meta.url);
add('V10.70 Decision 95/QĐ-PEK catalog and attached PDF', OFFICIAL_CONDUCT_RULES.length >= 30 && CONDUCT_DOCUMENT.path.includes('Quyet-dinh-95-QD-PEK') && homeroomConductDataSource.includes('Bảng lượng hóa điểm') && fs.existsSync(conductPdfPath), `${OFFICIAL_CONDUCT_RULES.length} official rules and PDF included`);
const conductWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' });
conductWorkspace.classProfile.schoolYear = '2025-2026';
conductWorkspace.students = [{ id: 's1', fullName: 'Student One', active: true }];
let conductNext = addConductRecord(conductWorkspace, { studentId: 's1', date: '2026-07-06', title: 'Đi học trễ', deduction: 5, status: 'confirmed' });
conductNext = addCustomConductRule(conductNext, { title: 'Nội quy mới', personalDeduction: 10 });
const weeklyConduct = calculateWeeklyConduct(conductNext, '2026-07-06');
const periodConduct = calculateConductPeriod(conductNext, '2026-07-01', '2026-07-31');
add('V10.70 conduct calculations for week and periods', weeklyConduct[0]?.score === 95 && weeklyConduct[0]?.classification?.label === 'Tốt' && periodConduct[0]?.weekCount >= 4 && conductNext.conductCustomRules[0]?.personalDeduction === 10, `week ${weeklyConduct[0]?.score}, period ${periodConduct[0]?.average}`);

const academicCalendar = createAcademicCalendarDefaults('2025-2026');
const academicRanges = buildPeriodRangesFromAcademicCalendar(academicCalendar);
add('V10.71 academic calendar drives conduct periods', validateAcademicCalendar(academicCalendar).length === 0 && academicRanges.year.start === '2025-08-01' && academicRanges.semester1.end === '2025-12-31' && academicRanges.semester2.end === '2026-05-31', `${academicRanges.year.start} to ${academicRanges.year.end}`);
add('V10.71 academic calendar validation blocks overlaps', validateAcademicCalendar({ ...academicCalendar, semester2Start: '2025-12-01' }).length > 0, 'invalid or overlapping semesters are rejected');

const editableWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' });
editableWorkspace.classProfile.schoolYear = '2025-2026';
editableWorkspace.students = [{ id: 's1', fullName: 'Student One', active: true }];
let editableNext = addConductRecord(editableWorkspace, { id: 'record-1', studentId: 's1', date: '2026-07-06', title: 'Đi học trễ', deduction: 5, status: 'confirmed', note: 'Ban đầu' });
editableNext = updateConductRecord(editableNext, 'record-1', { date: '2026-07-13', deduction: 10, status: 'pending', note: 'Đã điều chỉnh', editReason: 'Sửa theo biên bản' }, 'GVCN');
const editedRecord = editableNext.conductRecords.find((item) => item.id === 'record-1');
add('V10.73 record adjustments recalculate week and preserve history', editedRecord?.deduction === 10 && editedRecord?.status === 'pending' && editedRecord?.weekStart === '2026-07-13' && editedRecord?.history?.length === 1 && conductRecordsForWeek(editableNext, '2026-07-13').length === 1 && conductRecordsForWeek(editableNext, '2026-07-06').length === 0, `deduction ${editedRecord?.deduction}, history ${editedRecord?.history?.length}`);

let ledgerWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' });
ledgerWorkspace.classProfile.schoolYear = '2025-2026';
ledgerWorkspace.students = [{ id: 's1', fullName: 'Student One', active: true }];
ledgerWorkspace = addConductRecord(ledgerWorkspace, { studentId: 's1', date: '2026-03-02', title: 'Đi học trễ', deduction: 10, status: 'confirmed', createdBy: 'GVCN' });
ledgerWorkspace = addConductReward(ledgerWorkspace, { studentId: 's1', date: '2026-03-03', title: 'Khắc phục tốt', bonus: 5, createdBy: 'GVCN' });
const liveLedgerRow = calculateWeeklyConduct(ledgerWorkspace, '2026-03-02')[0];
ledgerWorkspace = finalizeConductWeek(ledgerWorkspace, '2026-03-02', 'GVCN', 'Chốt tuần thử nghiệm');
const lockedSummary = getConductWeekSummary(ledgerWorkspace, '2026-03-02');
let lockedEditBlocked = false;
try { updateConductRecord(ledgerWorkspace, ledgerWorkspace.conductRecords[0].id, { deduction: 15, editReason: 'Thử sửa' }, 'GVCN'); } catch { lockedEditBlocked = true; }
ledgerWorkspace = reopenConductWeek(ledgerWorkspace, '2026-03-02', 'GVCN', 'Cần bổ sung minh chứng');
const reopenedSummary = getConductWeekSummary(ledgerWorkspace, '2026-03-02');
add('V10.73 weekly ledger rewards and score cap', liveLedgerRow?.score === 95 && liveLedgerRow?.totalDeduction === 10 && liveLedgerRow?.totalBonus === 5, `score ${liveLedgerRow?.score}`);
add('V10.73 week finalize, lock and reopen workflow', lockedSummary?.status === 'locked' && lockedEditBlocked && reopenedSummary?.status === 'open' && reopenedSummary?.history?.length === 2, `history ${reopenedSummary?.history?.length}`);
add('V10.73 audit trail', buildConductAuditTrail(ledgerWorkspace, '2026-03-02').length >= 4, 'record, reward and locking audit trail');
const autoWorkspace = { ...makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' }), classProfile: { ...makeDefaultHomeroomWorkspace().classProfile, schoolYear: '2025-2026' }, students: [{ id: 's1', fullName: 'Student One', active: true }] };
const autoResult = applyAutomaticConductWeekClosures(autoWorkspace, 'Hệ thống', new Date('2027-08-18T00:00:00'));
add('V10.73 automatic week closure setting', autoResult.lockedWeeks.length >= 1, 'automatic closure');


const academicPlanPdfPath = new URL('../public/documents/Khung-ke-hoach-thoi-gian-nam-hoc-2026-2027-Petrus-Ky.pdf', import.meta.url);
const exactPlanWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' });
exactPlanWorkspace.classProfile.schoolYear = '2026-2027';
exactPlanWorkspace.students = [{ id: 's1', fullName: 'Student One', active: true }];
const exactPlanWeeks = conductWeeksForWorkspace(exactPlanWorkspace, '', '', { includeOrientation: true, includeInAverageOnly: false });
const exactPlanRanges = inferConductPeriodRanges(exactPlanWorkspace);
const exactPlanYearRows = conductWeeksForWorkspace(exactPlanWorkspace, exactPlanRanges.year.start, exactPlanRanges.year.end, { includeOrientation: false, includeInAverageOnly: true });
add('V10.75 exact Pétrus Ký catalog plus four Grade 12 summer weeks', PETRUS_KY_ACADEMIC_PLAN_2026_2027.sourceRows.length === 53 && PETRUS_KY_ACADEMIC_PLAN_2026_2027.supplementalRows.length === 4 && PETRUS_KY_ACADEMIC_PLAN_2026_2027.rows.length === 57 && PETRUS_KY_CONDUCT_WEEKS.length === 47 && PETRUS_KY_AVERAGE_WEEKS.length === 43 && PETRUS_KY_AVERAGE_WEEKS[0]?.id === 'orientation-0', `${PETRUS_KY_ACADEMIC_PLAN_2026_2027.sourceRows.length} source rows + ${PETRUS_KY_ACADEMIC_PLAN_2026_2027.supplementalRows.length} summer weeks`);
add('V10.75 summer weeks run exactly from 15 June to 11 July 2026', exactPlanWeeks.length === 47 && exactPlanWeeks.slice(0, 4).join(',') === '2026-06-15,2026-06-22,2026-06-29,2026-07-06' && PETRUS_KY_ACADEMIC_PLAN_2026_2027.supplementalRows.at(-1)?.endDate === '2026-07-11' && exactPlanWeeks[4] === '2026-07-13' && exactPlanWeeks[5] === '2026-07-20' && exactPlanWeeks.at(-1) === '2027-05-17', `${exactPlanWeeks[0]} to ${PETRUS_KY_ACADEMIC_PLAN_2026_2027.supplementalRows.at(-1)?.endDate}`);
add('V10.75 official plan accepts normalized school-year labels', (() => { const w = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' }); w.classProfile.schoolYear = '2026 – 2027'; return conductWeeksForWorkspace(w, '', '', { includeOrientation: true, includeInAverageOnly: false })[0] === '2026-06-15'; })(), 'spaces and en dash no longer disable the school plan');
add('V10.75 local date arithmetic has no UTC one-day shift', startOfConductWeek('2026-07-11') === '2026-07-06' && endOfConductWeek('2026-07-11') === '2026-07-12' && resolveConductWeekStart(exactPlanWorkspace, '2026-07-11') === '2026-07-06', `${startOfConductWeek('2026-07-11')} to ${endOfConductWeek('2026-07-11')}`);
add('V10.75 Tet excluded while summer-prep follows class grade', !findPetrusKyConductWeek('2027-02-01') && !findPetrusKyConductWeek('2027-02-08') && exactPlanYearRows.length === 47 && exactPlanYearRows.includes('2026-07-13') && exactPlanRanges.year.start === '2026-06-15' && exactPlanRanges.year.end === '2027-05-26', `${exactPlanYearRows.length} Grade 12 averaged weeks`);
add('V10.75 school plan document archived for in-app lookup', PETRUS_KY_ACADEMIC_PLAN_DOCUMENT.path.includes('Khung-ke-hoach-thoi-gian') && fs.existsSync(academicPlanPdfPath), 'school calendar reference PDF included');


const grade11PlanWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher11@example.com' });
grade11PlanWorkspace.classProfile.schoolYear = '2026-2027';
grade11PlanWorkspace.classProfile.grade = '11';
grade11PlanWorkspace.classProfile.className = '11.1';
const grade11AverageWeeks = conductWeeksForWorkspace(grade11PlanWorkspace, '2026-06-15', '2027-05-22', { includeOrientation: false, includeInAverageOnly: true });
const grade12AverageWeeks = conductWeeksForWorkspace(exactPlanWorkspace, '2026-06-15', '2027-05-22', { includeOrientation: false, includeInAverageOnly: true });
add('V10.76 Grade 12 summer weeks included in semester and annual averages', grade12AverageWeeks.length === 47 && grade12AverageWeeks[4] === '2026-07-13' && grade12AverageWeeks.slice(0, 4).join(',') === '2026-06-15,2026-06-22,2026-06-29,2026-07-06' && inferConductPeriodRanges(exactPlanWorkspace).semester1.start === '2026-06-15', `${grade12AverageWeeks.length} weeks`);
add('V10.76 non-Grade-12 averages include assessed Week 0 (43 weeks)', grade11AverageWeeks.length === 43 && grade11AverageWeeks[0] === '2026-07-13' && inferConductPeriodRanges(grade11PlanWorkspace).semester1.start === '2026-07-13', `${grade11AverageWeeks.length} weeks`);
const passwordWorkspace = makeDefaultHomeroomWorkspace({ email: 'teacher@example.com' });
const defaultPasswordOk = await verifyConductLockPassword(passwordWorkspace, DEFAULT_CONDUCT_LOCK_PASSWORD);
const changedPasswordWorkspace = await changeConductLockPassword(passwordWorkspace, 'SecurePass123', 'GVCN');
const changedPasswordOk = await verifyConductLockPassword(changedPasswordWorkspace, 'SecurePass123');
const oldPasswordRejected = !(await verifyConductLockPassword(changedPasswordWorkspace, DEFAULT_CONDUCT_LOCK_PASSWORD));
const resetPasswordWorkspace = resetConductLockPassword(changedPasswordWorkspace, 'Admin');
const resetPasswordOk = await verifyConductLockPassword(resetPasswordWorkspace, DEFAULT_CONDUCT_LOCK_PASSWORD);
add('V10.76 default, change and admin reset password workflow', defaultPasswordOk && changedPasswordOk && oldPasswordRejected && resetPasswordOk, 'password rotation and reset');

const v77Locked = finalizeConductWeek(exactPlanWorkspace, '2026-07-20', 'GVCN');
assert.throws(() => reopenConductWeek(v77Locked, '2026-07-20', 'GVCN'), /lý do/);
const v77Reopened = reopenConductWeek(v77Locked, '2026-07-20', 'GVCN', 'QA correction');
const v77AfterAutoLock = applyAutomaticConductWeekClosures(v77Reopened, 'Hệ thống', new Date('2026-08-01T00:00:00')).workspace;
add('V10.77 manually reopened week remains editable', !isConductWeekLocked(v77Reopened, '2026-07-20') && !isConductWeekLocked(v77AfterAutoLock, '2026-07-20'), 'manual reopen bypasses immediate auto-relock');
const v77ResetBase = addConductRecord(v77Reopened, { studentId: v77Reopened.students[0]?.id, date: '2026-07-20', ruleId: OFFICIAL_CONDUCT_RULES[0].id, title: OFFICIAL_CONDUCT_RULES[0].title, deduction: OFFICIAL_CONDUCT_RULES[0].personalDeduction || 5, status: 'confirmed', createdBy: 'GVCN', allowLocked: true });
assert.throws(() => resetConductWeekData(v77ResetBase, '2026-07-20', 'GVCN'), /lý do/);
const v77Reset = resetConductWeekData(v77ResetBase, '2026-07-20', 'GVCN', 'QA reset');
add('V10.77 emergency weekly reset clears selected week', conductRecordsForWeek(v77Reset, '2026-07-20', { includeCancelled: true }).length === 0 && getConductWeekSummary(v77Reset, '2026-07-20')?.status === 'open' && getConductWeekSummary(v77Reset, '2026-07-20')?.history?.at(-1)?.action === 'reset', 'records cleared, week reopened and reset audited');



const v78CancelBase = addConductRecord(exactPlanWorkspace, {
  studentId: exactPlanWorkspace.students[0]?.id,
  date: '2026-07-20',
  title: 'Vi phạm thử nghiệm để hủy',
  deduction: 10,
  status: 'confirmed',
  createdBy: 'GVCN',
});
const v78RecordId = v78CancelBase.conductRecords[0]?.id;
const v78BeforeCancel = calculateWeeklyConduct(v78CancelBase, '2026-07-20')[0];
const v78Cancelled = cancelConductRecord(v78CancelBase, v78RecordId, '', 'GVCN');
const v78AfterCancel = calculateWeeklyConduct(v78Cancelled, '2026-07-20')[0];
const v78CancelledRecord = v78Cancelled.conductRecords.find((item) => item.id === v78RecordId);
add('V10.78 cancel record recalculates weekly score and preserves history', v78BeforeCancel?.score === 90 && v78AfterCancel?.score === 100 && v78CancelledRecord?.status === 'cancelled' && v78CancelledRecord?.history?.length === 1, `before ${v78BeforeCancel?.score}, after ${v78AfterCancel?.score}`);



const v79ResetLocked = finalizeConductWeek(v78CancelBase, '2026-07-20', 'GVCN');
const v79Reset = resetConductWeekData(v79ResetLocked, '2026-07-20', 'GVCN', 'QA reset');
const v79AfterAutomaticClosure = applyAutomaticConductWeekClosures(v79Reset, 'Hệ thống', new Date('2026-08-01T00:00:00')).workspace;
add('V10.79 emergency reset stays open after automatic closure pass', conductRecordsForWeek(v79Reset, '2026-07-20', { includeCancelled: true }).length === 0 && !isConductWeekLocked(v79Reset, '2026-07-20') && !isConductWeekLocked(v79AfterAutomaticClosure, '2026-07-20') && Boolean(getConductWeekSummary(v79Reset, '2026-07-20')?.resetAt), 'reset marker prevents immediate re-lock');
const launcherIds = APPS.map((item) => item.slug || item.route).filter(Boolean);
const launcherDefaults = createDefaultLauncherConfig(launcherIds);
const launcherNormalized = normalizeLauncherConfig({
  ...launcherDefaults,
  order: [...launcherIds].reverse(),
  hidden: launcherIds.slice(0, 1),
  pinned: launcherIds.slice(1, 3),
  nav: ['route:home', 'tool:textlab-activities'],
  groups: [...launcherDefaults.groups, { id: 'custom', label: 'Custom', labelVi: 'Nhóm riêng', accent: '#167D78' }],
  assignments: { [launcherIds[1]]: 'custom' },
}, launcherIds);
add('V10.83.1 admin-customizable launcher engine', launcherNormalized.order[0] === launcherIds.at(-1) && launcherNormalized.hidden.length === 1 && launcherNormalized.pinned.length === 2 && launcherNormalized.assignments[launcherIds[1]] === 'custom', 'order, hide, pin, groups and assignments normalize safely');
const failed = checks.filter((item) => !item.ok);
for (const item of checks) {
  console.log(`${item.ok ? '✓' : '×'} ${item.name} ${item.detail ? '- ' + item.detail : ''}`);
}
if (failed.length) {
  console.error(`\n${failed.length} smoke check(s) failed.`);
  process.exit(1);
}
console.log(`\nAll ${checks.length} smoke checks passed.`);
