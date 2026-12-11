import fs from 'node:fs';
import assert from 'node:assert/strict';

const read = (path) => fs.readFileSync(new URL(`../${path}`, import.meta.url), 'utf8');

const apps = read('src/data/apps.js');
const toolPage = read('src/pages/ToolPage.jsx');
const studio = read('src/pages/LessonCheckStudio.jsx');
const styles = read('src/pages/LessonCheckStudio.css');
const service = read('src/utils/lessonCheckActivities.js');
const catalog = read('src/data/globalSuccessCatalog.js');
const migration = read('supabase/migrations/20261010081500_lesson_check_activity_access.sql');
const focusMigration = read('supabase/migrations/20261010093500_lesson_check_focus_tags.sql');
const assessmentMigration = read('supabase/migrations/20261010103000_fun_for_assessment_sessions.sql');
const assignedRosterMigration = read('supabase/migrations/20261010104500_fun_for_assessment_assigned_rosters.sql');
const assessmentDeleteMigration = read('supabase/migrations/20261010111500_fun_for_assessment_delete_sessions.sql');
const assessmentService = read('src/utils/lessonCheckAssessment.js');
const assessmentWorkspace = read('src/components/lessonCheck/AssessmentWorkspace.jsx');
const canonicalSchoolRosterMigration = read('supabase/migrations/20261022194500_canonical_assigned_school_rosters.sql');
const assessmentStyles = read('src/components/lessonCheck/AssessmentWorkspace.css');
const directory = read('src/pages/appsDirectoryData.js');
const design = read('src/data/designProfiles.js');
const vercel = read('vercel.json');
const permissions = read('src/utils/permissions.js');

assert.match(apps, /slug: 'lesson-check-studio'/);
assert.match(apps, /titleVi: 'Kiểm tra bài'/);
assert.match(directory, /'lesson-check-studio'/);
assert.match(design, /'lesson-check-studio': \{[\s\S]*?styleVi: 'Kho hoạt động nhúng dùng trên lớp'/);
assert.match(toolPage, /const LessonCheckStudio = lazy\(\(\) => import\('\.\/LessonCheckStudio\.jsx'\)\)/);
assert.match(toolPage, /tool\?\.slug === 'lesson-check-studio'/);

// Embed support stays sandboxed. Raw srcDoc never receives same-origin.
assert.match(studio, /function parseEmbed\(raw\)/);
assert.match(studio, /doc\.querySelector\('iframe\[src\]'\)/);
assert.match(studio, /srcDoc: embed\?\.source/);
assert.match(studio, /src: embed\.source/);
assert.match(studio, /allow-scripts allow-same-origin allow-forms/);
const srcDocSandbox = studio.match(/srcDoc: embed\?\.source \|\| '',[\s\S]*?sandbox: '([^']+)'/)?.[1] || '';
assert.ok(srcDocSandbox, 'Raw HTML srcDoc sandbox must be declared.');
assert.doesNotMatch(srcDocSandbox, /allow-same-origin/, 'Raw HTML srcDoc must not receive allow-same-origin.');

// Global Success quick selectors: 10/11/12 + 10 units + lesson dropdown.
for (const grade of ['10', '11', '12']) {
  assert.match(catalog, new RegExp(`\\b${grade}: \\[`), `Global Success grade ${grade} must exist.`);
}
assert.match(catalog, /'Global warming'/);
assert.match(catalog, /'Life stories we admire'/);
assert.match(catalog, /'Lifelong learning'/);
assert.match(catalog, /Communication and Culture \/ CLIL/);
assert.match(studio, /Chọn nhanh theo SGK Global Success/);
assert.match(studio, /unitOptionsForGrade\(draft\.grade\)/);
assert.match(studio, /GLOBAL_SUCCESS_LESSONS\.map/);

// Supabase is authoritative; localStorage persistence is retired.
assert.match(service, /supabase\.rpc\('lesson_check_list_activities'/);
assert.match(service, /supabase\.rpc\('lesson_check_get_activity_content'/);
assert.match(service, /supabase\.rpc\('lesson_check_save_activity'/);
assert.match(service, /supabase\.rpc\('lesson_check_request_access'/);
assert.match(service, /supabase\.rpc\('lesson_check_list_teacher_access'/);
assert.match(service, /supabase\.rpc\('lesson_check_set_teacher_access'/);
assert.match(permissions, /slug === 'lesson-check-studio'\) return user\.approved !== false/, 'Lesson Check app shell must stay visible to approved teachers; activities carry the actual lock.');
assert.doesNotMatch(studio, /localStorage\./);
assert.doesNotMatch(service, /localStorage\./);

// Teachers can discover metadata but content is a separate protected table.
assert.match(migration, /create table if not exists public\.lesson_check_activities/);
assert.match(migration, /create table if not exists public\.lesson_check_activity_content/);
assert.match(migration, /create table if not exists public\.lesson_check_activity_grants/);
assert.match(migration, /create table if not exists public\.lesson_check_activity_requests/);
assert.match(migration, /create policy "Approved users can read lesson check activity metadata"/);
assert.match(migration, /create policy "Granted users can read lesson check content"/);
assert.match(migration, /public\.lesson_check_has_activity_access\(activity_id\)/);
assert.match(migration, /create unique index if not exists lesson_check_pending_request_unique/);
assert.match(migration, /lesson_check_review_access_request/);
assert.match(migration, /lesson_check_list_teacher_access/);
assert.match(migration, /lesson_check_set_teacher_access/);
assert.match(migration, /security definer/g);

// UX: locked cards remain visible, request access, TTCM grants per activity.
assert.match(studio, /activity\.requestStatus === 'pending'/);
assert.match(studio, /Xin quyền/);
assert.match(studio, /Đang chờ duyệt/);
assert.match(studio, /TTCM · PHÂN QUYỀN TỪNG HOẠT ĐỘNG/);
assert.match(studio, /reviewLessonCheckAccessRequest/);
assert.match(studio, /setLessonCheckTeacherAccess/);
assert.match(studio, /canPublishDepartment\(currentUser\)/);
assert.match(studio, /requestFullscreen/);

// Gallery cards use lazy-loaded static thumbnails; protected activity content is
// requested only after a permitted user opens the teaching viewer.
// This replaces the removed IntersectionObserver/embedded-iframe previews.
assert.match(studio, /const ActivityCardPreview = React\.memo/);
assert.match(studio, /const thumbnailUrl = String\(activity\?\.thumbnailUrl \|\| ''\)\.trim\(\)/);
assert.match(studio, /<img className="lcs-card-thumbnail-image" src=\{thumbnailUrl\} alt="" loading="lazy" decoding="async"/);
assert.match(studio, /onClick=\{activate\}/);
assert.match(studio, /if \(canLoad\) onOpen\?\.\(\)/);
assert.match(studio, /else if \(activity\.requestStatus !== 'pending'\) onRequest\?\.\(\)/);
assert.match(studio, /if \(!item\.hasAccess && !isLeader\) \{\s*setRequestTarget\(item\);/);
assert.match(studio, /async function openTeachingMode\(item\)/);
assert.match(studio, /getLessonCheckActivityContent\(item\.id\)/);
assert.doesNotMatch(studio, /getLessonCheckActivityContent\(activity\.id\)/, 'Gallery previews must not fetch protected content.');
assert.doesNotMatch(studio, /new IntersectionObserver/, 'Gallery previews should remain thumbnail-only.');
assert.match(studio, /<ActivityCardPreview[\s\S]*?canLoad=\{!locked\}/);
assert.match(studio, /role="button"/);
assert.match(studio, /Hoạt động chưa có thumbnail/);
assert.match(studio, /Đang chờ duyệt/);

// Padlet Arcade-inspired gallery: 12/page, focus tabs, compact filters and visual category indicators.
assert.match(studio, /const \[unitFilter, setUnitFilter\] = useState\('all'\)/);
assert.match(studio, /const \[gradeFilter, setGradeFilter\] = useState\('all'\)/);
assert.match(studio, /const \[focusFilter, setFocusFilter\] = useState\('all'\)/);
assert.match(studio, /const \[statusFilter, setStatusFilter\] = useState\('all'\)/);
assert.match(studio, /const \[sortMode, setSortMode\] = useState\('newest'\)/);
assert.match(studio, /const pageSize = 12/);
assert.match(studio, /const paginationPages = useMemo/);
assert.match(studio, /pagedActivities\.map\(\(item\) =>/);
assert.match(studio, /FOCUS_OPTIONS/);
assert.match(studio, /Vocabulary/);
assert.match(studio, /Grammar/);
assert.match(studio, /Chuyên đề \/ kỹ năng/);
assert.match(studio, /Hãy chọn chuyên đề/);
assert.match(studio, /lcs-arcade-head/);
// Approved compact Vietnamese Assessment hero.
assert.match(studio, /<span className="is-fun">\{isVi \? 'Hệ thống' : 'Assessment'\}<\/span>/);
assert.match(studio, /<span className="is-assessment">\{isVi \? 'Kiểm tra, đánh giá' : 'System'\}<\/span>/);
assert.doesNotMatch(studio, /Thiết kế · Tổ chức · Theo dõi kết quả/);
assert.match(studio, /lcs-hero-statline/);
assert.match(studio, /lcs-assessment-launchers/, 'Current Assessment hero must expose teacher-led actions.');
assert.match(studio, /lch-hero--compact/, 'Current editable hero must remain compact.');
assert.match(studio, /lcs-arcade-tabs/);
assert.match(studio, /Xin quyền truy cập/);
assert.match(studio, /const \[showAccessQueue, setShowAccessQueue\] = useState\(false\)/);
assert.match(studio, /requests\.filter\(\(item\) => item\.status === 'pending'\)\.map/);
assert.match(studio, /reviewRequest\(request, 'approved'\)/);
assert.match(studio, /reviewRequest\(request, 'rejected'\)/);
assert.match(studio, /lcs-access-queue/);
assert.match(studio, /className="lcs-filter-quick-search lcs-search-always-visible"\s+role="search"/);
assert.match(studio, /matchesActivityTitle\(item\.title, q\)/);
assert.match(studio, /lcs-arcade-filterbar/);
assert.match(studio, /lcs-arcade-grid/);
assert.match(studio, /lcs-focus-indicator/);
assert.match(studio, /lcs-focus-chip/);
assert.match(studio, /TẠO/);
assert.match(studio, /setShowBuilder\(true\)/);
assert.doesNotMatch(studio, /<aside className="lcs-library-sidebar">/, 'Padlet-style gallery should not squeeze cards beside a permanent sidebar.');

assert.match(service, /focusArea: String\(row\.focus_area \|\| 'unclassified'\)/);
assert.match(service, /\.update\(\{ focus_area: focusArea \}\)/);
assert.match(focusMigration, /add column if not exists focus_area text not null default 'unclassified'/);
assert.match(focusMigration, /vocabulary','grammar','reading','listening','speaking','mixed','unclassified/);
assert.match(focusMigration, /a\.activity_type, a\.focus_area, a\.notes/);

assert.match(styles, /V8 · Padlet Arcade-inspired gallery \+ learning-focus indicators/);
assert.match(styles, /V9 · Premium Activity Arcade hero/);
assert.match(styles, /V10 · Fun for Assessment \+ access-request review/);
assert.match(styles, /\.lcs-access-queue\{/);
assert.match(styles, /\.lcs-arcade-tabs button\.is-access-request/);
assert.match(styles, /\.lcs-arcade-head\{[\s\S]*?min-height:150px/);
assert.match(styles, /\.lcs-arcade-title-row h1\{[\s\S]*?font-size:43px/);
assert.match(styles, /\.lcs-hero-statline\{/);
assert.match(styles, /\.lcs-assessment-launchers\{/, 'Current assessment action layout must remain styled.');
assert.match(styles, /\.lcs-arcade-create\{[\s\S]*?background:#171714/);
assert.match(styles, /\.lcs-arcade-library\{/);
assert.match(styles, /\.lcs-arcade-tabs\{/);
assert.match(styles, /\.lcs-arcade-grid\{[\s\S]*?repeat\(4,minmax\(0,1fr\)\)/);
assert.match(styles, /\.lcs-arcade-card \.lcs-card-media\{[\s\S]*?aspect-ratio:1\.48\/1/);
assert.match(styles, /\.lcs-focus-indicator\.is-vocabulary/);
assert.match(styles, /\.lcs-focus-indicator\.is-grammar/);
assert.match(styles, /\.lcs-focus-chip\.is-vocabulary/);
assert.match(styles, /\.lcs-focus-chip\.is-grammar/);
assert.match(styles, /@media\(max-width:1280px\)/);
assert.match(styles, /@media\(max-width:900px\)/);
assert.match(styles, /@media\(max-width:620px\)/);
assert.match(styles, /\.lcs-access-dialog/);
assert.match(styles, /\.lcs-teach-overlay\{[\s\S]*?position:fixed/);

// Fun for Assessment end-to-end workflow.
assert.match(studio, /import AssessmentWorkspace from '\.\.\/components\/lessonCheck\/AssessmentWorkspace\.jsx'/);
assert.match(studio, /Bắt đầu đánh giá/);
assert.match(studio, /setAssessmentWorkspaceView\('reports'\)/);
assert.match(studio, /<AssessmentWorkspace[\s\S]*?onLaunchActivity=\{launchAssessmentActivity\}/);
assert.match(studio, /visible=\{assessmentWorkspaceVisible\}/);
assert.match(studio, /resumeToScoreToken=\{assessmentResumeToScoreToken\}/);
assert.match(studio, /setAssessmentWorkspaceVisible\(false\)/);
assert.match(studio, /resumeAssessmentForScoring/);
assert.match(studio, /Tiếp tục phiên đánh giá/);
assert.match(studio, /Kết thúc & ghi điểm/);

assert.match(assessmentService, /lesson_check_list_assigned_class_rosters/);
assert.match(assessmentService, /lesson_check_save_assessment_session/);
assert.match(assessmentService, /lesson_check_list_assessment_sessions/);
assert.match(assessmentService, /lesson_check_list_assessment_results/);
assert.doesNotMatch(assessmentService, /localStorage\./);

assert.match(assessmentWorkspace, /Gọi tên ngẫu nhiên/);
assert.match(assessmentWorkspace, /Chia nhóm ngẫu nhiên/);
assert.match(assessmentWorkspace, /const randomPick = \(\) =>/);
assert.match(assessmentWorkspace, /const randomGroups = \(\) =>/);
assert.match(assessmentWorkspace, /Lớp được phân công/);
assert.match(assessmentWorkspace, /Mục đích đánh giá/);
assert.match(assessmentWorkspace, /Kết quả gốc/);
assert.match(assessmentWorkspace, /Điểm \/10/);
assert.match(assessmentWorkspace, /Điều chỉnh sau đánh giá/);
assert.match(assessmentWorkspace, /Báo cáo kiểm tra đánh giá/);
assert.match(assessmentWorkspace, /Excel\/CSV/);
assert.match(assessmentWorkspace, /In \/ PDF/);
assert.match(assessmentWorkspace, /độ phủ học sinh/);
assert.match(assessmentWorkspace, /Hồ sơ đánh giá học sinh/);
assert.match(assessmentWorkspace, /saveAssessmentSession\(sessionPayload\(\{ status: 'completed' \}\)\)/);
assert.match(assessmentWorkspace, /function normalizedGrade10FromRaw\(rawValue\)/);
assert.match(assessmentWorkspace, /const match = raw\.match/);
assert.match(assessmentWorkspace, /grade10: String\(converted\)/);
assert.match(assessmentWorkspace, /placeholder="vd\. 70\/80"/);
assert.match(assessmentWorkspace, /step="0\.01"/);
assert.match(assessmentWorkspace, /visible = true/);
assert.match(assessmentWorkspace, /resumeToScoreToken = 0/);
assert.match(assessmentWorkspace, /if \(!visible\) return null/);
assert.match(assessmentWorkspace, /setStep\(4\)/);
assert.match(assessmentWorkspace, /deleteAssessmentSession\(item\.id\)/);
assert.match(assessmentWorkspace, /Xóa phiên đánh giá/);

assert.match(assessmentMigration, /create table if not exists public\.lesson_check_assessment_sessions/);
assert.match(assessmentMigration, /create table if not exists public\.lesson_check_assessment_results/);
assert.match(assessmentMigration, /teaching_adjustment text not null default ''/);
assert.match(assessmentMigration, /participation_mode in \('individual','group'\)/);
assert.match(assessmentMigration, /scoring_mode in \('manual','points','correct_answers','rubric','completion','ranking','other'\)/);
assert.match(assessmentMigration, /lesson_check_save_assessment_session/);
assert.match(assessmentMigration, /lesson_check_list_assessment_sessions/);
assert.match(assessmentMigration, /lesson_check_list_assessment_results/);
assert.match(assignedRosterMigration, /lesson_check_list_assigned_class_rosters/);
assert.match(assignedRosterMigration, /get_my_assigned_school_classes\(\)/);
assert.match(assignedRosterMigration, /bes_class_rosters/);
assert.match(assignedRosterMigration, /jsonb_set\([\s\S]*?'\{students\}'/);
assert.match(assessmentDeleteMigration, /lesson_check_delete_assessment_session/);
assert.match(assessmentDeleteMigration, /delete from public\.lesson_check_assessment_sessions/);
assert.match(assessmentDeleteMigration, /teacher_id = auth\.uid\(\) or public\.lesson_check_is_leader\(\)/);
assert.match(assessmentMigration, /teacher_id = auth\.uid\(\) or public\.lesson_check_is_leader\(\)/);

assert.match(assessmentStyles, /\.f4a-overlay\{/);
assert.match(assessmentStyles, /\.f4a-student-grid\{/);
assert.match(assessmentStyles, /\.f4a-activity-grid\{/);
assert.match(assessmentStyles, /\.f4a-score-table\{/);
assert.match(assessmentStyles, /\.f4a-report-stats\{/);

// Centered modal shell: portal to document.body, compact viewport sizing, and internal scrolling.
assert.match(assessmentWorkspace, /import \{ createPortal \} from 'react-dom'/);
assert.match(assessmentWorkspace, /const workspace = <div className="f4a-overlay">/);
assert.match(assessmentWorkspace, /<div className="f4a-scroll-region">/);
assert.match(assessmentWorkspace, /createPortal\(workspace, document\.body\)/);
assert.match(assessmentStyles, /V12 · Compact centered viewport modal with reliable internal scrolling/);
assert.match(assessmentStyles, /\.f4a-workspace\{[\s\S]*?width:min\(1160px,calc\(100vw - 48px\)\)[\s\S]*?height:min\(78dvh,760px\)/);
assert.match(assessmentStyles, /\.f4a-scroll-region\{[\s\S]*?overflow-y:auto/);
assert.match(assessmentStyles, /\.f4a-score-actions\{[\s\S]*?position:sticky[\s\S]*?bottom:0/);

// Performance guards for opening the assessment workspace over live iframe previews.
assert.match(studio, /const ActivityCardPreview = React\.memo/);
assert.match(studio, /is-assessment-open/);
assert.match(assessmentWorkspace, /body\.style\.overflow = 'hidden'/);
assert.match(assessmentWorkspace, /window\.requestAnimationFrame\(\(\) =>/, 'Keep loading shared school rosters deferred until modal paint.');
assert.match(assessmentStyles, /Performance pass · Safari\/modal opening/);
assert.match(assessmentStyles, /backdrop-filter:none!important/);
assert.match(assessmentStyles, /contain:layout paint style/);
assert.match(styles, /Performance guard while Fun for Assessment workspace is open/);
assert.match(styles, /\.lcs-page--library\.is-assessment-open \.lcs-card-live-preview\{[\s\S]*?display:none!important/);
assert.match(styles, /\.lcs-assessment-resume\{/);
assert.match(styles, /\.lcs-teach-overlay header button\.lcs-score-return/);
assert.match(assessmentStyles, /\.f4a-raw-score\{/);
assert.match(assessmentStyles, /\.f4a-delete-session\{/);

assert.match(vercel, /frame-src 'self' https:/, 'CSP must permit HTTPS iframe sources.');

console.log('Lesson Check Studio Global Success + Supabase access contract PASS');

// One canonical roster per assigned school class (production repair regression).

assert.match(canonicalSchoolRosterMigration, /ON CONFLICT \(roster_key\) DO NOTHING/i, 'Never replace private or existing canonical rosters during the initial migration.');
assert.match(canonicalSchoolRosterMigration, /get_my_assigned_school_classes\(\)/, 'Roster sharing must require server-verified teacher assignments.');
assert.match(canonicalSchoolRosterMigration, /school_class_registries/, 'School assignments must remain the roster authorization authority.');
assert.match(canonicalSchoolRosterMigration, /bes_homeroom_workspaces/, 'Existing class workspaces supply the non-destructive initial school roster.');
assert.match(assessmentWorkspace, /window\.addEventListener\('focus', reload\)/, 'Lesson Check must refresh shared rosters on focus.');
assert.match(assessmentWorkspace, /visible, view, step, refreshAssignedClasses/, 'Roster revalidation must not interrupt active assessments.');
assert.match(assessmentWorkspace, /Cập nhật danh sách học sinh/, 'Teacher must be able to manually refresh the roster.');
