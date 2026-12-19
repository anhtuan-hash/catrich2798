import React,{useEffect,useRef,useState} from 'react';
import {supabase,isSupabaseConfigured} from '../../utils/supabase.js';
import {SCHOOL_ROSTER_CLASS,schoolYearInVietnam} from '../../utils/verifiedSchoolDirectory.js';
import {loadHomeroomReconciliation,reviewRiskFlags} from '../../utils/homeroomReconciliation.js';
import './HomeroomReconciliationPanel.css';

const en={
 title:'Reconcile duplicate homeroom records',sub:'Compare current-year cloud records without changing either source.',
 read:'Read-only comparison',refresh:'Refresh comparison',loading:'Comparing…',detail:'Show individual attendance conflicts',hide:'Hide individual details',
 unavailable:'The comparison is unavailable. Reload later; no changes were made.',NOT_DEPLOYED:'The read-only reconciliation service is not enabled on this database.',UNAUTHORIZED:'Only the approved current homeroom teacher may view this comparison.',INVALID_SCOPE:'Select an institutional class in the current school year.',INVALID_REPORT:'The server report failed validation. No changes were made.',
 notPair:'Two distinct active homeroom records could not be verified. Do not merge or archive from this screen.',review:'Review required — both records remain unchanged.',
 summary:'Identity and attendance',students:'Verified students',sessions:'Distinct attendance sessions',matches:'Matching attendance statuses',conflicts:'Conflicting statuses',locked:'Conflicts in locked sessions',credentials:'Different portal credentials',metadata:'Same status, different record details',
 history:'Preserve source records',workspace:'Workspace',rowStudents:'Student rows',rowSessions:'Attendance sessions',marks:'Mapped attendance marks',lockSessions:'Locked sessions',portals:'Portal links',conduct:'Conduct records',records:'Detailed student records',audits:'Audit entries',backups:'Backups',gradebook:'Internal gradebook fields',tombstones:'Deletion tombstones',customRules:'Custom conduct rules',weekSummaries:'Weekly conduct summaries',deletionAudit:'Deletion audit records',
 conflictDays:'Attendance disagreements by date',date:'Date',count:'Disagreements',lockedCount:'Locked',detailTitle:'Individual attendance disagreements',student:'Student',session:'Session',lock:'Locked',yes:'Yes',no:'No',
 rules:'Required review',last:'Snapshot time',truncated:'Showing up to 200 disagreements. The report is not an authorization to merge.',
 flags:{
  PRESERVE_BOTH_ORIGINALS:'Keep both original records and their revision history.',
  HISTORY_REVIEW:'Verify all learning, conduct, detailed student, backup and historical records before consolidation.',
  IDENTITY_CONFLICT:'Resolve unmatched or ambiguous learner identities before any change.',
  ATTENDANCE_REVIEW:'Reconcile attendance discrepancies and incomplete marks; never assume the newest record is correct.',
  LOCKED_RECORDS:'Use the approved locked-session correction workflow. Do not overwrite locked marks.',
  PORTAL_REVIEW:'Verify issued portal credentials; never copy or rotate credentials silently.',
  METADATA_REVIEW:'Matching attendance statuses do not imply matching notes, timestamps or audit fields.',
  PROTECT_EXISTING_PORTAL:'One record has an existing portal link. Protect its identifier and access; this is not an automatic target selection.',
  MULTIPLE_PORTALS:'Multiple portal links require explicit review.'
 },
 status:{present:'Present',late:'Late',absent:'Absent',excused:'Excused',unexcused:'Unexcused',absent_one_period:'Absent one period',absent_two_periods:'Absent two periods'}
};
const vi={
 title:'Đối chiếu hai hồ sơ chủ nhiệm',sub:'Đọc hồ sơ cloud cùng năm học để đối chiếu, không thay đổi bất kỳ hồ sơ nào.',
 read:'Đối chiếu chỉ đọc',refresh:'Đối chiếu lại',loading:'Đang đối chiếu…',detail:'Xem từng lượt điểm danh chênh lệch',hide:'Ẩn chi tiết học sinh',
 unavailable:'Chưa đọc được báo cáo. Hãy thử lại sau; không có dữ liệu nào bị thay đổi.',NOT_DEPLOYED:'Dịch vụ đối chiếu chỉ đọc chưa được kích hoạt trên cơ sở dữ liệu này.',UNAUTHORIZED:'Chỉ GVCN hiện hành đã được xác minh mới được xem đối chiếu này.',INVALID_SCOPE:'Chọn lớp thuộc danh sách chuẩn của năm học hiện hành.',INVALID_REPORT:'Báo cáo máy chủ không vượt qua bước xác minh. Không có dữ liệu nào bị thay đổi.',
 notPair:'Chưa xác minh được đúng hai hồ sơ chủ nhiệm đang hoạt động. Không hợp nhất hoặc lưu trữ từ màn hình này.',review:'Cần đối chiếu — cả hai hồ sơ vẫn được giữ nguyên.',
 summary:'Định danh và điểm danh',students:'Học sinh đã khớp',sessions:'Phiên điểm danh không trùng',matches:'Lượt trùng trạng thái',conflicts:'Lượt khác trạng thái',locked:'Chênh lệch tại phiên đã khóa',credentials:'Thông tin xác thực cổng khác nhau',metadata:'Cùng trạng thái, khác chi tiết',
 history:'Dữ liệu cần bảo toàn',workspace:'Hồ sơ',rowStudents:'Hồ sơ học sinh',rowSessions:'Phiên điểm danh',marks:'Lượt điểm danh đã khớp định danh',lockSessions:'Phiên đã khóa',portals:'Liên kết cổng thông tin',conduct:'Ghi nhận rèn luyện',records:'Hồ sơ học sinh chi tiết',audits:'Nhật ký',backups:'Bản sao lưu',gradebook:'Trường dữ liệu sổ điểm nội bộ',tombstones:'Dấu vết xóa học sinh',customRules:'Quy tắc rèn luyện riêng',weekSummaries:'Tổng hợp rèn luyện theo tuần',deletionAudit:'Nhật ký xóa học sinh',
 conflictDays:'Chênh lệch điểm danh theo ngày',date:'Ngày',count:'Số lượt',lockedCount:'Đã khóa',detailTitle:'Chi tiết lượt điểm danh chênh lệch',student:'Học sinh',session:'Phiên',lock:'Đã khóa',yes:'Có',no:'Không',
 rules:'Điều kiện cần đối chiếu',last:'Thời điểm đọc',truncated:'Chỉ hiển thị tối đa 200 lượt chênh lệch. Báo cáo không cấp quyền hợp nhất.',
 flags:{
  PRESERVE_BOTH_ORIGINALS:'Giữ nguyên cả hai hồ sơ nguồn và lịch sử phiên bản.',
  HISTORY_REVIEW:'Đối chiếu toàn bộ dữ liệu học tập, rèn luyện, hồ sơ chi tiết, bản sao lưu và lịch sử trước khi hợp nhất.',
  IDENTITY_CONFLICT:'Xử lý định danh học sinh chưa khớp hoặc không rõ ràng trước khi thay đổi.',
  ATTENDANCE_REVIEW:'Đối chiếu lượt điểm danh chênh lệch và chưa đủ dữ liệu; không mặc định bản mới hơn là đúng.',
  LOCKED_RECORDS:'Thực hiện quy trình đính chính phiên đã khóa. Không ghi đè lượt điểm danh đã khóa.',
  PORTAL_REVIEW:'Xác minh thông tin cổng đã cấp phát; không tự động sao chép hoặc đổi thông tin xác thực.',
  METADATA_REVIEW:'Cùng trạng thái điểm danh không có nghĩa là ghi chú, thời điểm hoặc nhật ký giống nhau.',
  PROTECT_EXISTING_PORTAL:'Một hồ sơ có liên kết cổng thông tin. Cần bảo toàn định danh và quyền truy cập, không tự động chọn hồ sơ đích.',
  MULTIPLE_PORTALS:'Có nhiều liên kết cổng thông tin; phải đối chiếu riêng.'
 },
 status:{present:'Có mặt',late:'Đi muộn',absent:'Vắng',excused:'Vắng có phép',unexcused:'Vắng không phép',absent_one_period:'Vắng một tiết',absent_two_periods:'Vắng hai tiết'}
};

export default function HomeroomReconciliationPanel({workspace,currentUser,language='vi'}){
 const t=language==='en'?en:vi;
 const className=workspace?.classProfile?.className;
 const schoolYear=workspace?.classProfile?.schoolYear;
 const canRead=Boolean(currentUser?.id&&currentUser.approved!==false&&SCHOOL_ROSTER_CLASS.test(className||'')&&schoolYear===schoolYearInVietnam());
 const [report,setReport]=useState(null);
 const [error,setError]=useState('');
 const [busy,setBusy]=useState(false);
 const request=useRef(0);
 // The detail view is in memory only. Clear it when account/class/year changes.
 useEffect(()=>{
   request.current++;
   setReport(null);setError('');setBusy(false);
   return ()=>{request.current++;};
 },[currentUser?.id,className,schoolYear]);
 const run=async(includeDetails=false)=>{
   if(!canRead||busy)return;
   const seq=++request.current;
   setBusy(true);setError('');setReport(null);
   try{
     if(!isSupabaseConfigured)throw new Error('UNAVAILABLE');
     const next=await loadHomeroomReconciliation(supabase,{className,schoolYear,user:currentUser,includeDetails});
     if(seq===request.current)setReport(next);
   }catch(e){if(seq===request.current)setError(e.message);}
   finally{if(seq===request.current)setBusy(false);}
 };
 if(!canRead)return null;
 const s=report?.summary;
 const fmt=n=>new Intl.NumberFormat(language==='en'?'en':'vi-VN').format(n);
 const statusLabel=v=>Object.prototype.hasOwnProperty.call(t.status,v)?t.status[v]:v;
 const historyRows=report?.workspaces?.length===2?[
   [t.rowStudents,w=>w.students],[t.rowSessions,w=>w.attendance_sessions],[t.marks,w=>w.mapped_marks],
   [t.lockSessions,w=>w.locked_sessions],[t.portals,w=>w.portal_links],[t.conduct,w=>w.collections.conductRecords],
   [t.records,w=>w.collections.studentRecords],[t.gradebook,w=>w.collections.learningGradebook],
   [t.audits,w=>w.collections.auditLogs],[t.backups,w=>w.collections.backups],
   [t.customRules,w=>w.collections.conductCustomRules],[t.weekSummaries,w=>w.collections.conductWeekSummaries],
   [t.deletionAudit,w=>w.collections.studentPermanentDeletionAudit],[t.tombstones,w=>w.collections.studentPermanentDeletionTombstones]
 ]:[];
 return <section className="hr-reconcile-panel" aria-label={t.title}>
   <header className="hr-reconcile-header">
     <div><h3>{t.title} · {className}</h3><p>{t.sub}</p></div>
     <button type="button" onClick={()=>run(false)} disabled={busy} className="hr-reconcile-button">{busy?t.loading:report?t.refresh:t.read}</button>
   </header>
   {error?<p role="alert" className="hr-reconcile-alert">{Object.prototype.hasOwnProperty.call(t,error)?t[error]:t.unavailable}</p>:null}
   {report?.status==='pair_unverified'?<p className="hr-reconcile-alert" role="status">{t.notPair}</p>:null}
   {report?.status==='review_required'?<>
     <p role="status" className="hr-reconcile-alert">{t.review}</p>
     <div className="hr-reconcile-time">{t.last}: {new Intl.DateTimeFormat(language==='en'?'en-GB':'vi-VN',{dateStyle:'short',timeStyle:'short',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(report.capturedAt))}</div>
     <h4>{t.summary}</h4>
     <div className="hr-reconcile-stats">
       {[[t.students,fmt(s.matched_students)+' / '+fmt(s.master_students),false],[t.sessions,fmt(s.union_sessions),false],
          [t.matches,fmt(s.same_status),false],[t.conflicts,fmt(s.conflicting_statuses),s.conflicting_statuses>0],
          [t.locked,fmt(s.locked_conflicting_statuses),s.locked_conflicting_statuses>0],
          [t.credentials,fmt(s.credential_conflicts),s.credential_conflicts>0],
          [t.metadata,fmt(s.same_status_different_metadata),s.same_status_different_metadata>0]].map(([label,value,warn])=>
          <div key={label} className={'hr-reconcile-stat'+(warn?' is-warning':'')}><strong>{value}</strong><span>{label}</span></div>)}
     </div>
     <h4>{t.history}</h4>
     <div className="hr-reconcile-table-wrap"><table><thead><tr><th scope="col">{t.workspace}</th>{report.workspaces.map(w=><th key={w.side} scope="col">{w.workspace_id}</th>)}</tr></thead>
       <tbody>{historyRows.map(([label,get])=><tr key={label}><th scope="row">{label}</th>{report.workspaces.map(w=><td key={w.side}>{fmt(get(w))}</td>)}</tr>)}</tbody>
     </table></div>
     {report.conflictDays.length?<><h4>{t.conflictDays}</h4><div className="hr-reconcile-table-wrap"><table>
       <thead><tr><th scope="col">{t.date}</th><th scope="col">{t.count}</th><th scope="col">{t.lockedCount}</th></tr></thead>
       <tbody>{report.conflictDays.map(d=><tr key={d.conflict_date}><td>{d.conflict_date}</td><td>{fmt(d.mark_count)}</td><td>{fmt(d.locked_count)}</td></tr>)}</tbody>
     </table></div>
     <button type="button" className="hr-reconcile-button" disabled={busy} onClick={()=>run(!report.detailRequested)}>{report.detailRequested?t.hide:t.detail}</button>
     {report.detailRequested?<><h4>{t.detailTitle}</h4>
       <div className="hr-reconcile-table-wrap"><table><thead><tr><th>{t.student}</th><th>{t.session}</th><th>{report.workspaces[0].workspace_id}</th><th>{report.workspaces[1].workspace_id}</th><th>{t.lock}</th></tr></thead>
       <tbody>{report.conflictDetails.map((d,i)=><tr key={i}><td>{d.student_name}</td><td>{d.session_key}</td><td>{statusLabel(d.first_status)}</td><td>{statusLabel(d.second_status)}</td><td>{d.is_locked?t.yes:t.no}</td></tr>)}</tbody></table></div>
       {report.detailTruncated?<p>{t.truncated}</p>:null}</>:null}
     </>:null}
     <h4>{t.rules}</h4><ul>{reviewRiskFlags(report).map(flag=><li key={flag}>{t.flags[flag]}</li>)}</ul>
   </>:null}
 </section>;
}
