import { verifyAssignedRosterRows } from './verifiedAssignedRoster.js';
import { masterStudentActive,masterStudentId } from './schoolMasterRoster.js';

const clean = value => String(value??'').trim();
const comparable = value => clean(value).normalize('NFC').toLocaleLowerCase('vi-VN').replace(/\s+/g,' ');
export const SCHOOL_ROSTER_CLASS = /^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$/;
export function schoolYearInVietnam(date=new Date()) {
  const parts = new Intl.DateTimeFormat('en-US',{timeZone:'Asia/Ho_Chi_Minh',year:'numeric',month:'numeric'}).formatToParts(date);
  const year=Number(parts.find(p=>p.type==='year')?.value);
  const month=Number(parts.find(p=>p.type==='month')?.value);
  return month>=7?`${year}-${year+1}`:`${year-1}-${year}`;
}

// Main-school client ONLY. The extra-class Supabase belongs to a separate
// project and must not be trusted as an enrollment / authorization source.
export async function loadVerifiedAssignedSchoolDirectory(client,{year=schoolYearInVietnam()}={}) {
  if(!client) throw Error('Supabase chưa được cấu hình.');
  const {data,error}=await client.rpc('get_my_assigned_school_classes');
  if(error) throw error;
  const rows=await verifyAssignedRosterRows(client,(Array.isArray(data)?data:[]).filter(row=>row?.class_payload?.schoolYear===year && SCHOOL_ROSTER_CLASS.test(clean(row.class_name))));
  const counts=new Map();
  rows.forEach(row=>counts.set(row.class_name,(counts.get(row.class_name)||0)+1));
  const verified=rows.filter(row=>row.class_payload.masterRosterVerified===true&&counts.get(row.class_name)===1);
  return {
    year,
    verifiedClasses:verified.map(row=>row.class_name),
    unavailableClasses:[...new Set(rows.filter(row=>!verified.includes(row)).map(row=>row.class_name))],
    assignments:verified.map(row=>({className:row.class_name,type:row.assignment_type})),
    students:verified.flatMap(row=>row.class_payload.students.filter(masterStudentActive).map(student=>({
      className:row.class_name,schoolYear:year,identity:masterStudentId(student),
      fullName:clean(student.fullName),code:clean(student.code),birthDate:clean(student.birthDate),
    })).filter(student=>student.identity&&student.fullName))
  };
}

// Retain the workspace-local reference for historical attendance, scores and
// observations; match durable identity first or an unambiguous code+name pair.
// Never link by name alone, across years or across classes.
export function matchDirectoryStudent(directory,row) {
  const className=clean(row?.className||row?.class_name||row?.school_class_name);
  const year=clean(row?.schoolYear||row?.school_year||directory?.year);
  const durableId=clean(row?.identity||row?.master_student_id||row?.rosterStudentId);
  const id=durableId||clean(row?.student_ref||row?.studentRef);
  const code=clean(row?.code||row?.student_code);
  const name=clean(row?.fullName||row?.full_name||row?.student_full_name);
  const candidates=(directory?.students||[]).filter(s=>s.className===className&&s.schoolYear===year);
  const exact=id?candidates.filter(s=>s.identity===id):[];
  if(exact.length===1)return exact[0];
  if(durableId||exact.length>1||!code||!name)return null;
  const legacy=candidates.filter(s=>s.code&&comparable(s.code)===comparable(code)&&comparable(s.fullName)===comparable(name));
  return legacy.length===1?legacy[0]:null;
}

export function normalizeVerifiedSupportSearch(directory,rows) {
  const seen=new Set();
  return (Array.isArray(rows)?rows:[]).flatMap(row=>{
    const student=matchDirectoryStudent(directory,row);
    if(!student)return [];
    const key=student.schoolYear+'|'+student.className+'|'+student.identity;
    if(seen.has(key))return [];
    seen.add(key);
    return [{...row,code:student.code,full_name:student.fullName,master_student_id:student.identity}];
  });
}
