// Read-only, scoped server report. There is deliberately no write/merge API.
// Do not place this report in local/session storage or an analytics payload.
import { SCHOOL_ROSTER_CLASS, schoolYearInVietnam } from './verifiedSchoolDirectory.js';

export const RECONCILIATION_RPC = 'bes_plan_homeroom_reconciliation_v2';
const fields = [
 'master_students','missing_master_ids','duplicate_master_ids','matched_students',
 'credential_conflicts','unmapped_marks','invalid_sessions','invalid_workspace_shapes',
 'unresolved_local_students','common_sessions','union_sessions','first_only_sessions',
 'second_only_sessions','same_status','same_status_different_metadata','one_sided_shared_marks',
 'conflicting_statuses','locked_conflicting_statuses','orphaned_locks'
];
const workspaceFields=['students','linked_students','attendance_sessions','locked_sessions','raw_marks','mapped_marks','portal_links'];
export const HISTORY_COLLECTIONS=[
 'conductRecords','studentRecords','attendanceLocks','attendanceSessions','correctionRequests','learningGradebook',
 'learningRecords','auditLogs','backups','conductCustomRules','conductWeekSummaries','studentPermanentDeletionAudit',
 'studentPermanentDeletionTombstones','parentContacts','records','incidents','documents','attachments','announcements',
 'reminders','supportPlans','subjectFeedback','schedule','meetings','messageTemplates','scheduledMessages',
 'competitionEvents','teams','alerts','academicTerms','settings','portalConfig','gradeSettings','conductSettings'
];
const integer=n=>Number.isSafeInteger(n)&&n>=0;
const plain=v=>v&&typeof v==='object'&&!Array.isArray(v);
const text=v=>typeof v==='string'&&v.length>0&&v.length<=512&&!/[\u0000-\u001f\u007f]/.test(v);
const date=v=>text(v)&&Number.isFinite(Date.parse(v));
const countFields=(v,keys)=>{
 if(!plain(v)||keys.some(k=>!integer(v[k])))throw new Error('INVALID_REPORT');
 return Object.fromEntries(keys.map(k=>[k,v[k]]));
};
const requireReport=condition=>{if(!condition)throw new Error('INVALID_REPORT');};

export function normalizeHomeroomReviewReport(report,{className,schoolYear,includeDetails=false}={}){
 requireReport(plain(report)&&report.version===1&&report.read_only===true&&report.merge_permitted===false&&report.retains_both_sources===true);
 requireReport(report.class_name===className&&report.school_year===schoolYear&&date(report.master_revision)&&date(report.captured_at));
 requireReport(['review_required','pair_unverified'].includes(report.status)&&integer(report.active_workspace_count));
 requireReport(report.detail_requested===Boolean(includeDetails)&&typeof report.detail_truncated==='boolean');
 const summary=countFields(report.summary,fields);
 requireReport(typeof report.summary.portal_config_differs==='boolean');
 summary.portal_config_differs=report.summary.portal_config_differs;
 requireReport(summary.common_sessions+summary.first_only_sessions+summary.second_only_sessions===summary.union_sessions&&
   summary.matched_students<=summary.master_students&&summary.locked_conflicting_statuses<=summary.conflicting_statuses&&
   summary.credential_conflicts<=summary.matched_students&&summary.same_status_different_metadata<=summary.same_status);
 requireReport(Array.isArray(report.workspaces)&&Array.isArray(report.conflict_days)&&Array.isArray(report.conflict_details));
 const workspaces=report.workspaces.map(w=>{
   requireReport(plain(w)&&[1,2].includes(w.side)&&text(w.workspace_id)&&date(w.updated_at));
   const counts=countFields(w,workspaceFields);
   requireReport(counts.linked_students<=counts.students&&counts.mapped_marks<=counts.raw_marks);
   return {side:w.side,workspace_id:w.workspace_id,updated_at:w.updated_at,...counts,collections:countFields(w.collections,HISTORY_COLLECTIONS)};
 });
 if(report.status==='review_required'){
   requireReport(report.active_workspace_count===2&&workspaces.length===2&&workspaces[0].side===1&&workspaces[1].side===2&&workspaces[0].workspace_id!==workspaces[1].workspace_id);
   requireReport(workspaces.reduce((n,w)=>n+w.students-w.linked_students,0)===summary.unresolved_local_students&&
      workspaces.reduce((n,w)=>n+w.raw_marks-w.mapped_marks,0)===summary.unmapped_marks&&
      workspaces[0].attendance_sessions===summary.common_sessions+summary.first_only_sessions&&
      workspaces[1].attendance_sessions===summary.common_sessions+summary.second_only_sessions);
 }else{
   requireReport(workspaces.length===0);
 }
 const conflictDays=report.conflict_days.map(d=>{
   requireReport(plain(d)&&typeof d.conflict_date==='string'&&(/^(20\d\d-\d\d-\d\d)$/.test(d.conflict_date)||d.conflict_date==='unknown')&&
     integer(d.mark_count)&&integer(d.locked_count)&&d.locked_count<=d.mark_count);
   return {conflict_date:d.conflict_date,mark_count:d.mark_count,locked_count:d.locked_count};
 });
 requireReport(conflictDays.reduce((n,d)=>n+d.mark_count,0)===summary.conflicting_statuses&&conflictDays.reduce((n,d)=>n+d.locked_count,0)===summary.locked_conflicting_statuses);
 requireReport(report.detail_truncated===Boolean(includeDetails&&summary.conflicting_statuses>200));
 requireReport(report.conflict_details.length===(includeDetails?Math.min(200,summary.conflicting_statuses):0));
 const conflictDetails=report.conflict_details.map(d=>{
   requireReport(plain(d)&&text(d.session_key)&&text(d.student_name)&&text(d.first_status)&&text(d.second_status)&&d.first_status!==d.second_status&&typeof d.is_locked==='boolean');
   return {session_key:d.session_key,student_name:d.student_name,first_status:d.first_status,second_status:d.second_status,is_locked:d.is_locked};
 });
 return {version:1,className,schoolYear,status:report.status,masterRevision:report.master_revision,capturedAt:report.captured_at,
   activeWorkspaceCount:report.active_workspace_count,workspaces,summary,conflictDays,conflictDetails,
   detailRequested:Boolean(includeDetails),detailTruncated:report.detail_truncated,readOnly:true,mergePermitted:false};
}

export async function loadHomeroomReconciliation(client,{className,schoolYear,user,includeDetails=false,now=new Date()}={}){
 if(!client?.rpc||!user?.id||user.approved===false)throw new Error('UNAUTHORIZED');
 if(!SCHOOL_ROSTER_CLASS.test(className||'')||schoolYear!==schoolYearInVietnam(now))throw new Error('INVALID_SCOPE');
 const {data,error}=await client.rpc(RECONCILIATION_RPC,{p_year:schoolYear,p_class:className,p_include_details:Boolean(includeDetails)});
 if(error){
   if(error.code==='PGRST202'||error.code==='42883')throw new Error('NOT_DEPLOYED');
   if(error.code==='42501')throw new Error('UNAUTHORIZED');
   throw new Error('UNAVAILABLE');
 }
 return normalizeHomeroomReviewReport(data,{className,schoolYear,includeDetails});
}

// This is a recommendation only, not a selection or executable merge plan.
// Portal-linked target identity is valuable; never infer individual secrets.
export function reviewRiskFlags(report){
 const s=report?.summary;
 if(report?.status!=='review_required'||!s)return ['PAIR_UNVERIFIED'];
 const flags=['PRESERVE_BOTH_ORIGINALS','HISTORY_REVIEW'];
 if(s.missing_master_ids||s.duplicate_master_ids||s.unresolved_local_students||s.matched_students!==s.master_students)flags.push('IDENTITY_CONFLICT');
 if(s.conflicting_statuses||s.one_sided_shared_marks||s.unmapped_marks||s.invalid_sessions||s.invalid_workspace_shapes)flags.push('ATTENDANCE_REVIEW');
 if(s.locked_conflicting_statuses||s.orphaned_locks)flags.push('LOCKED_RECORDS');
 if(s.credential_conflicts||s.portal_config_differs)flags.push('PORTAL_REVIEW');
 if(s.same_status_different_metadata)flags.push('METADATA_REVIEW');
 const linked=report.workspaces.filter(w=>w.portal_links>0);
 if(linked.length===1)flags.push('PROTECT_EXISTING_PORTAL');
 else if(linked.length>1)flags.push('MULTIPLE_PORTALS');
 return flags;
}
