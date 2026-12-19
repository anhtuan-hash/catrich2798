import { SCHOOL_ROSTER_CLASS, schoolYearInVietnam, matchDirectoryStudent } from './verifiedSchoolDirectory.js';

const text=value=>String(value??'').trim();
const array=value=>Array.isArray(value)?value:[];
const ABSENT=new Set(['absent','vắng','unexcused','excused','absent_one_period','absent_two_periods']);

export function isOfficialDashboardClass(workspace){
 return SCHOOL_ROSTER_CLASS.test(text(workspace?.classProfile?.className));
}

// Dashboard is a current-day summary, not the historical Homeroom archive.
// Never use the cached official roster as an enrollment authority.
export function summarizeDashboardMasterHomeroom(workspace,directory,isoDate,now=new Date()){
 const className=text(workspace?.classProfile?.className);
 const year=text(workspace?.classProfile?.schoolYear);
 if(!isOfficialDashboardClass(workspace)||year!==schoolYearInVietnam(now)||directory?.year!==year)return null;
 if(!directory.verifiedClasses?.includes(className)||!directory.assignments?.some(a=>a.className===className&&a.type==='homeroom'))return null;
 const active=directory.students.filter(s=>s.className===className&&s.schoolYear===year);
 const masterIds=new Set(active.map(s=>s.identity));
 if(masterIds.size!==active.length)return null;
 const references=new Map();
 for(const local of array(workspace.students)){
  const ref=text(local.id||local.studentId||local.rosterStudentId);
  if(!ref)continue;
  const match=matchDirectoryStudent(directory,{...local,className,schoolYear:year,studentRef:ref});
  // Duplicated local reference is not reliable identity evidence.
  if(references.has(ref))references.set(ref,null);
  else references.set(ref,match?.identity||null);
 }
 const absences=new Set();let hasVerifiedMark=false;
 const apply=rows=>{
  if(!rows||typeof rows!=='object')return;
  for(const [key,row] of Object.entries(rows)){
   const ref=text(row?.studentId||row?.student_id||row?.studentRef||(Array.isArray(rows)?'':key));
   const identity=references.has(ref)?references.get(ref):masterIds.has(ref)?ref:null;
   if(!identity||!masterIds.has(identity)||!text(row?.status||row?.attendance))continue;
   hasVerifiedMark=true;
   if(ABSENT.has(text(row.status||row.attendance).toLowerCase()))absences.add(identity);
  }
 };
 const attendance=Object.entries(workspace.attendance||{}).filter(([key])=>key.startsWith(isoDate));
 attendance.forEach(([,rows])=>apply(rows));
 if(!attendance.length)Object.entries(workspace.attendanceSessions||{}).filter(([key])=>key.startsWith(isoDate)).forEach(([,session])=>apply(session?.rows||session));
 const relevant=item=>{
  const ref=text(item?.studentId||item?.student_id||item?.studentRef);
  return !ref||(references.has(ref)?Boolean(references.get(ref)):masterIds.has(ref));
 };
 return {
  studentCount:masterIds.size,
  absentToday:hasVerifiedMark?absences.size:null,
  // Only current-student or class-level items are shown; history is untouched.
  reminders:array(workspace.reminders).filter(item=>relevant(item)&&!item?.done&&item?.status!=='done').length,
  alerts:array(workspace.alerts).filter(item=>relevant(item)&&!item?.resolved&&item?.status!=='resolved').length,
 };
}
