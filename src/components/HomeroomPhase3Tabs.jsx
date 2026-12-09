import React, { useEffect, useMemo, useState } from 'react';
import { UsersRound, UserCheck, Award, ChartNoAxesColumnIncreasing, GraduationCap, CalendarDays, UserRound, Mail, MapPin, FolderOpen, ClipboardList, ArrowUpRight, Pencil, Search, ChevronLeft, ChevronRight, Plus, Copy, Layers3, DatabaseBackup, Archive, ClockAlert, ShieldCheck, KeyRound, Eye, EyeOff } from 'lucide-react';
import './homeroom/HomeroomCommandCenter.css';
import './homeroom/HomeroomSafetyEditorial.css';
import {
  addReminder,
  regenerateStudentPortalPin,
  revokeAllPortalAccess,
  toggleReminder,
} from '../utils/homeroomStore.js';
import {
  addIncident,
  addSupportPlan,
  buildClassSummary,
  createManualBackup,
  removeBackup,
  restoreWorkspaceBackup,
  searchWorkspace,
  updateIncidentStatus,
  updateSupportPlan,
} from '../utils/homeroomPhase3.js';
import {
  HOMEROOM_CLASS_TYPE_OPTIONS,
  SUBJECT_CLASS_TYPE,
  getClassTypeLabel,
} from '../utils/homeroomClassTypes.js';

function today() { return new Date().toISOString().slice(0, 10); }
function safeText(value) { return String(value ?? '').trim(); }
function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleString('vi-VN');
}

export function ClassLifecycleTab({ workspace, catalog, currentId, onSwitch, onCreate, onDuplicate, onStatusChange, currentUser, goTab, profileEditor, observerReadOnly = false }) {
  const [draft, setDraft] = useState({ className: '', schoolYear: workspace.classProfile.schoolYear || '', semester: 'Học kỳ I', grade: workspace.classProfile.grade || '12', room: '', classType: SUBJECT_CLASS_TYPE });
  const [copy, setCopy] = useState({ className: `${workspace.classProfile.className || 'Lớp'} · Năm học mới`, schoolYear: workspace.classProfile.schoolYear || '', semester: 'Học kỳ I', classType: SUBJECT_CLASS_TYPE, keepHistory: false });
  const active = catalog.filter((item) => item.status !== 'archived');
  const archived = catalog.filter((item) => item.status === 'archived');
  const homeroom = active.find((item) => item.classType === 'homeroom');
  const create = async () => {
    if (observerReadOnly || !safeText(draft.className)) return;
    await onCreate(draft);
    setDraft((value) => ({ ...value, className: '', room: '' }));
  };
  const duplicate = async () => {
    if (observerReadOnly || !safeText(copy.className)) return;
    await onDuplicate(copy);
  };
  const profile = workspace.classProfile || {};
  const subjectMode = profile.classType === SUBJECT_CLASS_TYPE;
  const allStudents = (workspace.students || []).filter(Boolean);
  const students = allStudents.filter(s => s.active !== false);
  const genderOf = s => {
    const value = String(s.gender || '').trim().toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
    return ['nam','male','m'].includes(value) ? 'male' : ['nu','female','f'].includes(value) ? 'female' : 'unknown';
  };
  const genders = [{label:'Nam',value:students.filter(s=>genderOf(s)==='male').length,color:'#a51c30'},{label:'Nữ',value:students.filter(s=>genderOf(s)==='female').length,color:'#e6a29c'},{label:'Chưa xác định',value:students.filter(s=>genderOf(s)==='unknown').length,color:'#d9d2c5'}];
  const percent = n => students.length ? n / students.length * 100 : 0;
  const ids = new Set(students.map(s=>String(s.id)));
  const attendance = Object.values(workspace.attendance || {}).flatMap(rows=>Object.entries(rows || {}).filter(([id,row])=>ids.has(String(id)) && ['present','late','early','excused','unexcused','absent_one_period','absent_two_periods'].includes(row?.status)).map(([,row])=>row.status));
  const rate = attendance.length ? (attendance.filter(s=>['present','late','early'].includes(s)).length / attendance.length * 100).toLocaleString('vi-VN',{maximumFractionDigits:1})+'%' : '—';
  const confirmed = (workspace.conductRecords || []).filter(r=>r.status==='confirmed' && ids.has(String(r.studentId))).length;
  const [query,setQuery]=useState('');
  const [typeFilter,setTypeFilter]=useState('all');
  const [page,setPage]=useState(0);
  const [editing,setEditing]=useState(false);
  const filtered=active.filter(item => (typeFilter==='all'||item.classType===typeFilter) && [item.className,item.schoolYear,item.semester,item.grade].join(' ').toLowerCase().includes(query.trim().toLowerCase()));
  const pageSize=6, lastPage=Math.max(0,Math.ceil(filtered.length/pageSize)-1), currentPage=Math.min(page,lastPage);
  const tasks=(workspace.schedule||[]).filter(t=>t?.title && !['Hoàn thành','Đã hủy'].includes(t.status)).sort((a,b)=>String(a.date||'9999').localeCompare(String(b.date||'9999'))).slice(0,3);
  const metrics=[
    [UsersRound,'Sĩ số trong danh sách',allStudents.length,'blue'],
    [UserCheck,'Đang theo học',students.length,'teal'],
    subjectMode ? [Layers3,'Lớp đang hoạt động',active.length,'coral'] : [Award,'Ghi nhận rèn luyện đã xác nhận',confirmed,'coral'],
    subjectMode ? [CalendarDays,'Lớp đã lưu trữ',archived.length,'violet'] : [ChartNoAxesColumnIncreasing,'Tỷ lệ có mặt theo lượt đã ghi',rate,'violet'],
  ];
  const info=[[GraduationCap,'Khối học',profile.grade],[CalendarDays,'Năm học',profile.schoolYear],[UserRound,subjectMode?'Giáo viên bộ môn':'Giáo viên chủ nhiệm',profile.adviserName],[Mail,'Email liên hệ',profile.adviserEmail],[MapPin,'Phòng học',profile.room]];
  const shortcuts=[[UsersRound,'Danh sách học sinh','students'],...(!subjectMode?[[FolderOpen,'Quản lý hồ sơ','studentRecords'],[CalendarDays,'Điểm danh','attendance'],[Award,'Rèn luyện','conduct']]:[])];
  return <div className="hr4-command-center hrs-class-editorial">
    <section className="hr4-metric-grid" aria-label="Thống kê lớp">{metrics.map(([Icon,label,value,tone])=><article className="hr4-metric" data-tone={tone} key={label}><span className="hr4-metric__icon"><Icon size={23} aria-hidden="true"/></span><span className="hr4-metric__copy"><small>{label}</small><strong>{value}</strong></span></article>)}</section>
    <div className="hr4-work-grid">
      <section className="hr4-work-panel"><div className="hr4-panel-header"><h3>Thông tin lớp</h3><button type="button" className="hrs-class-link" disabled={observerReadOnly} onClick={()=>setEditing(v=>!v)} aria-expanded={editing}><Pencil size={15}/>{editing?'Đóng chỉnh sửa':'Chỉnh sửa'}</button></div>
        <dl className="hrs-class-info">{info.map(([Icon,label,value])=><div key={label}><dt><Icon size={17}/>{label}</dt><dd>{value||'—'}</dd></div>)}</dl>
      </section>
      <section className="hr4-work-panel"><div className="hr4-panel-header"><h3>Thống kê học sinh</h3></div><div className="hrs-class-demographics">
        <div className="hrs-class-donut" role="img" aria-label={genders.map(g=>g.label+': '+g.value).join(', ')} style={{background:students.length?'conic-gradient('+genders[0].color+' 0 '+percent(genders[0].value)+'%, '+genders[1].color+' '+percent(genders[0].value)+'% '+percent(genders[0].value+genders[1].value)+'%, '+genders[2].color+' '+percent(genders[0].value+genders[1].value)+'% 100%)':'#e5ded2'}}><div><strong>{students.length}</strong><small>học sinh</small></div></div>
        <div className="hrs-class-legend">{genders.filter(g=>g.value||g.label!=='Chưa xác định').map(g=><div key={g.label}><i style={{background:g.color}}/><span>{g.label}</span><b>{g.value}</b><small>{percent(g.value).toLocaleString('vi-VN',{maximumFractionDigits:1})}%</small></div>)}</div>
      </div></section>
    </div>
    {!observerReadOnly && (editing || !profile.className) ? profileEditor : null}
    <div className="hr4-work-grid">
      <section className="hr4-work-panel"><div className="hr4-panel-header"><h3>{subjectMode?'Thông tin giảng dạy':'Công việc của lớp'}</h3>{!subjectMode&&<button type="button" className="hrs-class-link" onClick={()=>goTab('overview')}>Mở công việc <ArrowUpRight size={15}/></button>}</div>
        {subjectMode?<p className="hr-muted">{getClassTypeLabel(profile.classType)} · {workspace.semester||'—'}</p>:tasks.length?<div className="hrs-class-tasks">{tasks.map((t,i)=><div key={t.id||i}><ClipboardList size={17}/><span>{t.title}</span><time>{t.date||'—'}</time></div>)}</div>:<p className="hr-muted">Chưa có công việc sắp tới.</p>}
      </section>
      <section className="hr4-work-panel"><div className="hr4-panel-header"><h3>Quản lý nhanh</h3></div><div className="hrs-class-shortcuts">{shortcuts.map(([Icon,label,key])=><button type="button" key={key} onClick={()=>goTab(key)}><Icon size={19}/><span>{label}</span><ArrowUpRight size={15}/></button>)}</div></section>
    </div>
    <section className="hr4-work-panel hrs-class-catalog-panel">
      <div className="hr4-panel-header"><h3>Danh sách lớp</h3><span className="hrs-class-count">{active.length} lớp · {homeroom?'GVCN '+homeroom.className:'Chưa chọn GVCN'}</span></div>
      <div className="hrs-class-filters"><label><Search size={17}/><input aria-label="Tìm lớp" placeholder="Tìm lớp, năm học…" value={query} onChange={e=>{setQuery(e.target.value);setPage(0);}}/></label><select aria-label="Lọc loại lớp" value={typeFilter} onChange={e=>{setTypeFilter(e.target.value);setPage(0);}}><option value="all">Tất cả loại lớp</option><option value="homeroom">Lớp chủ nhiệm</option><option value="subject">Lớp bộ môn</option></select></div>
      <div className="hrs-class-table-wrap"><table className="hrs-class-table"><thead><tr><th>Lớp</th><th>Loại lớp</th><th>Năm học / học kỳ</th><th>Học sinh</th><th>Cập nhật</th><th>Thao tác</th></tr></thead><tbody>{filtered.slice(currentPage*pageSize,(currentPage+1)*pageSize).map(item=><tr key={item.id} data-current={item.id===currentId}><td><strong>{item.className}</strong></td><td>{getClassTypeLabel(item.classType)}</td><td>{item.schoolYear||'—'}<small>{item.semester||'—'}</small></td><td>{item.studentCount??'—'}</td><td>{formatDateTime(item.updatedAt)}</td><td><div className="hrs-class-row-actions">{item.id===currentId?<span className="hrs-class-current">Đang mở</span>:<button type="button" onClick={()=>onSwitch(item.id)}>Mở lớp</button>}<button type="button" className="danger" disabled={observerReadOnly || (item.id===currentId && active.length<=1)} onClick={()=>onStatusChange(item.id,'archived')}>Lưu trữ</button></div></td></tr>)}</tbody></table>{!filtered.length&&<p className="hr-muted">Không có lớp phù hợp.</p>}</div>
      <div className="hrs-class-pagination"><span>{filtered.length?currentPage*pageSize+1:0}–{Math.min((currentPage+1)*pageSize,filtered.length)} / {filtered.length} lớp</span><div><button type="button" aria-label="Trang trước" disabled={currentPage===0} onClick={()=>setPage(currentPage-1)}><ChevronLeft size={17}/></button><span>{currentPage+1} / {lastPage+1}</span><button type="button" aria-label="Trang sau" disabled={currentPage>=lastPage} onClick={()=>setPage(currentPage+1)}><ChevronRight size={17}/></button></div></div>
    </section>

    {!observerReadOnly && <details className="hrs-class-disclosure"><summary><Plus size={18}/> Tạo lớp & chuyển năm học</summary><section className="hr-two-column">
      <article className="hr-panel"><div className="hr-panel-head"><div><small>Tạo mới</small><h2>Thêm lớp giảng dạy</h2></div><button type="button" className="primary" onClick={create}>Tạo lớp</button></div><div className="hr-form-grid two"><label><span>Loại lớp</span><select value={draft.classType} onChange={(e) => setDraft({ ...draft, classType: e.target.value })}>{HOMEROOM_CLASS_TYPE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.labelVi}</option>)}</select></label><label><span>Tên lớp</span><input value={draft.className} onChange={(e) => setDraft({ ...draft, className: e.target.value })} placeholder="12.6" /></label><label><span>Năm học</span><input value={draft.schoolYear} onChange={(e) => setDraft({ ...draft, schoolYear: e.target.value })} /></label><label><span>Học kỳ</span><select value={draft.semester} onChange={(e) => setDraft({ ...draft, semester: e.target.value })}><option>Học kỳ I</option><option>Học kỳ II</option><option>Cả năm</option><option>Hè</option></select></label><label><span>Khối</span><input value={draft.grade} onChange={(e) => setDraft({ ...draft, grade: e.target.value })} /></label><label><span>Phòng</span><input value={draft.room} onChange={(e) => setDraft({ ...draft, room: e.target.value })} /></label><label><span>Giáo viên</span><input value={currentUser?.name || currentUser?.email || ''} readOnly /></label></div><p className="hr-security-note">Nếu chọn lớp chủ nhiệm khi đã có một lớp chủ nhiệm khác, hệ thống sẽ hỏi trước khi chuyển lớp cũ thành lớp bộ môn.</p></article>
      <article className="hr-panel"><div className="hr-panel-head"><div><small>Chuyển năm học</small><h2>Sao chép lớp hiện tại</h2></div><button type="button" className="primary" onClick={duplicate}>Tạo bản sao</button></div><div className="hr-form-grid two"><label><span>Loại lớp mới</span><select value={copy.classType} onChange={(e) => setCopy({ ...copy, classType: e.target.value })}>{HOMEROOM_CLASS_TYPE_OPTIONS.map((item) => <option key={item.value} value={item.value}>{item.labelVi}</option>)}</select></label><label><span>Tên lớp mới</span><input value={copy.className} onChange={(e) => setCopy({ ...copy, className: e.target.value })} /></label><label><span>Năm học mới</span><input value={copy.schoolYear} onChange={(e) => setCopy({ ...copy, schoolYear: e.target.value })} /></label><label><span>Học kỳ</span><select value={copy.semester} onChange={(e) => setCopy({ ...copy, semester: e.target.value })}><option>Học kỳ I</option><option>Học kỳ II</option><option>Cả năm</option></select></label><label className="hr-check-label"><input type="checkbox" checked={copy.keepHistory} onChange={(e) => setCopy({ ...copy, keepHistory: e.target.checked })} /><span>Giữ điểm, chuyên cần và lịch sử cũ</span></label></div><p className="hr-security-note">Mặc định hệ thống chỉ sao chép danh sách học sinh và cấu hình lớp; dữ liệu lịch sử không được mang sang năm học mới.</p></article>
    </section></details>}

    {archived.length ? <section className="hr-panel"><div className="hr-panel-head"><div><small>{archived.length} lớp</small><h2>Kho lớp đã lưu trữ</h2></div></div><div className="hr-archive-list">{archived.map((item) => <article key={item.id}><div><span className={`hr-class-type-badge ${item.classType || SUBJECT_CLASS_TYPE}`}>{getClassTypeLabel(item.classType)}</span><b>{item.className}</b><small>{item.schoolYear} · lưu trữ {formatDateTime(item.archivedAt)}</small></div><button type="button" disabled={observerReadOnly} onClick={() => onStatusChange(item.id, 'active')}>Khôi phục</button><button type="button" onClick={() => onSwitch(item.id)}>Xem dữ liệu</button></article>)}</div></section> : null}
  </div>;
}

export function StudentSupportTab({ workspace, onCommit, currentUser }) {
  const students = workspace.students.filter((student) => student.active !== false);
  const [incident, setIncident] = useState({ studentId: '', date: today(), category: 'Nề nếp', severity: 'low', title: '', description: '', discoveredBy: currentUser?.name || '', peopleInvolved: '', actionTaken: '', followUpDate: '', outcome: '', status: 'open', evidenceName: '' });
  const [plan, setPlan] = useState({ studentId: '', title: '', goal: '', actions: '', collaborators: '', startDate: today(), reviewDate: '', successCriteria: '', progress: '', status: 'active' });
  const saveIncident = async () => {
    try { await onCommit(addIncident(workspace, incident), 'Đã lưu hồ sơ sự việc học sinh.'); setIncident((value) => ({ ...value, title: '', description: '', actionTaken: '', outcome: '', evidenceName: '' })); } catch (error) { window.alert(error.message); }
  };
  const savePlan = async () => {
    try { await onCommit(addSupportPlan(workspace, plan), 'Đã lưu kế hoạch hỗ trợ học sinh.'); setPlan((value) => ({ ...value, title: '', goal: '', actions: '', progress: '' })); } catch (error) { window.alert(error.message); }
  };
  const studentName = (id) => workspace.students.find((item) => item.id === id)?.fullName || '—';
  return <div className="hr-tab-stack">
    <section className="hr-stat-grid">
      <article className="hr-stat tone-red"><span>!</span><div><small>Sự việc đang mở</small><strong>{workspace.incidents.filter((item) => item.status !== 'closed').length}</strong><em>Cần tiếp tục theo dõi</em></div></article>
      <article className="hr-stat tone-green"><span>◎</span><div><small>Kế hoạch hỗ trợ</small><strong>{workspace.supportPlans.filter((item) => item.status === 'active').length}</strong><em>Đang triển khai</em></div></article>
      <article className="hr-stat tone-orange"><span>◷</span><div><small>Đến hạn 7 ngày</small><strong>{workspace.supportPlans.filter((item) => item.reviewDate && item.reviewDate <= new Date(Date.now() + 7 * 86400000).toISOString().slice(0, 10) && item.status === 'active').length}</strong><em>Cần đánh giá tiến độ</em></div></article>
      <article className="hr-stat tone-blue"><span>♙</span><div><small>Học sinh ưu tiên</small><strong>{students.filter((item) => item.supportLevel === 'priority').length}</strong><em>Do GVCN xác nhận</em></div></article>
    </section>

    <section className="hr-two-column">
      <article className="hr-panel"><div className="hr-panel-head"><div><small>Nhật ký sự việc</small><h2>Ghi nhận và xử lý</h2></div><button type="button" className="primary" onClick={saveIncident}>Lưu sự việc</button></div><div className="hr-form-grid two"><label><span>Học sinh</span><select value={incident.studentId} onChange={(e) => setIncident({ ...incident, studentId: e.target.value })}><option value="">Chọn học sinh</option>{students.map((student) => <option key={student.id} value={student.id}>{student.fullName}</option>)}</select></label><label><span>Ngày</span><input type="date" value={incident.date} onChange={(e) => setIncident({ ...incident, date: e.target.value })} /></label><label><span>Nhóm sự việc</span><select value={incident.category} onChange={(e) => setIncident({ ...incident, category: e.target.value })}><option>Nề nếp</option><option>Học tập</option><option>Quan hệ bạn bè</option><option>Sức khỏe</option><option>Tâm lý</option><option>An toàn</option><option>Khác</option></select></label><label><span>Mức độ</span><select value={incident.severity} onChange={(e) => setIncident({ ...incident, severity: e.target.value })}><option value="low">Thông thường</option><option value="medium">Cần phối hợp</option><option value="high">Ưu tiên cao</option></select></label><label><span>Tiêu đề</span><input value={incident.title} onChange={(e) => setIncident({ ...incident, title: e.target.value })} /></label><label><span>Hạn theo dõi</span><input type="date" value={incident.followUpDate} onChange={(e) => setIncident({ ...incident, followUpDate: e.target.value })} /></label></div><label className="hr-wide-field"><span>Mô tả khách quan</span><textarea value={incident.description} onChange={(e) => setIncident({ ...incident, description: e.target.value })} /></label><label className="hr-wide-field"><span>Biện pháp đã thực hiện</span><textarea value={incident.actionTaken} onChange={(e) => setIncident({ ...incident, actionTaken: e.target.value })} /></label><div className="hr-form-grid two"><label><span>Người phối hợp</span><input value={incident.peopleInvolved} onChange={(e) => setIncident({ ...incident, peopleInvolved: e.target.value })} /></label><label><span>Tên file minh chứng</span><input value={incident.evidenceName} onChange={(e) => setIncident({ ...incident, evidenceName: e.target.value })} placeholder="Không tải dữ liệu nhạy cảm nếu không cần" /></label></div></article>

      <article className="hr-panel"><div className="hr-panel-head"><div><small>Kế hoạch can thiệp</small><h2>Hỗ trợ có mục tiêu</h2></div><button type="button" className="primary" onClick={savePlan}>Lưu kế hoạch</button></div><div className="hr-form-grid two"><label><span>Học sinh</span><select value={plan.studentId} onChange={(e) => setPlan({ ...plan, studentId: e.target.value })}><option value="">Chọn học sinh</option>{students.map((student) => <option key={student.id} value={student.id}>{student.fullName}</option>)}</select></label><label><span>Tên kế hoạch</span><input value={plan.title} onChange={(e) => setPlan({ ...plan, title: e.target.value })} /></label><label><span>Bắt đầu</span><input type="date" value={plan.startDate} onChange={(e) => setPlan({ ...plan, startDate: e.target.value })} /></label><label><span>Ngày đánh giá</span><input type="date" value={plan.reviewDate} onChange={(e) => setPlan({ ...plan, reviewDate: e.target.value })} /></label></div><label className="hr-wide-field"><span>Mục tiêu cụ thể</span><textarea value={plan.goal} onChange={(e) => setPlan({ ...plan, goal: e.target.value })} /></label><label className="hr-wide-field"><span>Hoạt động / biện pháp</span><textarea value={plan.actions} onChange={(e) => setPlan({ ...plan, actions: e.target.value })} /></label><div className="hr-form-grid two"><label><span>Người phối hợp</span><input value={plan.collaborators} onChange={(e) => setPlan({ ...plan, collaborators: e.target.value })} /></label><label><span>Tiêu chí hoàn thành</span><input value={plan.successCriteria} onChange={(e) => setPlan({ ...plan, successCriteria: e.target.value })} /></label></div></article>
    </section>

    <section className="hr-panel"><div className="hr-panel-head"><div><small>{workspace.incidents.length} hồ sơ</small><h2>Lịch sử sự việc</h2></div></div>{workspace.incidents.length ? <div className="hr-case-grid">{workspace.incidents.map((item) => <article key={item.id} className={`severity-${item.severity}`}><header><span>{item.category}</span><small>{item.date}</small></header><h3>{item.title}</h3><b>{studentName(item.studentId)}</b><p>{item.description || 'Không có mô tả.'}</p><small>{item.actionTaken ? `Đã xử lý: ${item.actionTaken}` : 'Chưa ghi biện pháp'}</small><footer><select value={item.status} onChange={(e) => onCommit(updateIncidentStatus(workspace, item.id, { status: e.target.value }), 'Đã cập nhật trạng thái sự việc.')}><option value="open">Đang theo dõi</option><option value="monitoring">Đang phối hợp</option><option value="closed">Đã kết thúc</option></select>{item.followUpDate ? <time>Hẹn: {item.followUpDate}</time> : null}</footer></article>)}</div> : <p className="hr-muted">Chưa có sự việc nào được ghi nhận.</p>}</section>

    <section className="hr-panel"><div className="hr-panel-head"><div><small>{workspace.supportPlans.length} kế hoạch</small><h2>Tiến độ hỗ trợ</h2></div></div>{workspace.supportPlans.length ? <div className="hr-support-plan-list">{workspace.supportPlans.map((item) => <article key={item.id}><div><span className={item.status}>{item.status === 'active' ? 'Đang thực hiện' : item.status === 'completed' ? 'Hoàn thành' : 'Tạm dừng'}</span><h3>{item.title}</h3><b>{studentName(item.studentId)}</b><p>{item.goal}</p></div><label><span>Tiến độ / kết quả</span><textarea value={item.progress || ''} onChange={(e) => onCommit(updateSupportPlan(workspace, item.id, { progress: e.target.value }), 'Đã cập nhật tiến độ kế hoạch.')} /></label><select value={item.status} onChange={(e) => onCommit(updateSupportPlan(workspace, item.id, { status: e.target.value }), 'Đã cập nhật kế hoạch hỗ trợ.')}><option value="active">Đang thực hiện</option><option value="paused">Tạm dừng</option><option value="completed">Hoàn thành</option></select></article>)}</div> : <p className="hr-muted">Chưa có kế hoạch hỗ trợ.</p>}</section>
  </div>;
}

export function DataSafetyTab({ workspace, onCommit, currentUser }) {
  const [backupLabel, setBackupLabel] = useState('');
  const [security, setSecurity] = useState({ ...workspace.portalConfig });
  const [section, setSection] = useState('pins');
  const [query, setQuery] = useState('');
  const [revealedId, setRevealedId] = useState(null);
  useEffect(() => { setRevealedId(null); setQuery(''); }, [workspace.id, currentUser?.id]);
  useEffect(() => {
    if (!revealedId) return undefined;
    const timer = window.setTimeout(() => setRevealedId(null), 15000);
    const hide = () => setRevealedId(null);
    window.addEventListener('blur', hide);
    document.addEventListener('visibilitychange', hide);
    return () => { window.clearTimeout(timer); window.removeEventListener('blur', hide); document.removeEventListener('visibilitychange', hide); };
  }, [revealedId]);
  const normalize = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
  const term = normalize(query.trim());
  const students = workspace.students.filter(item => item.active !== false);
  const visibleStudents = students.filter(item => normalize(item.fullName+' '+(item.code||item.id)).includes(term));
  const visibleLogs = workspace.auditLogs.filter(item => normalize([item.action,item.summary,item.actorName,item.source,formatDateTime(item.createdAt)].join(' ')).includes(term));
  const summary = buildClassSummary(workspace);
  const createBackup = () => onCommit(createManualBackup(workspace, currentUser, backupLabel), 'Đã tạo bản sao lưu thủ công.').then(() => setBackupLabel(''));
  const restore = (id) => {
    if (!window.confirm('Khôi phục bản sao lưu này? Dữ liệu lớp sẽ được thay thế; cấu hình bảo mật, quyền truy cập và loại lớp hiện tại vẫn được giữ an toàn.')) return;
    onCommit(restoreWorkspaceBackup(workspace, id, currentUser), 'Đã khôi phục bản sao lưu an toàn; cấu hình truy cập hiện tại được giữ nguyên.');
  };
  const saveSecurity = () => onCommit({ ...workspace, portalConfig: { ...workspace.portalConfig, ...security }, settings: { ...workspace.settings, privacyMode: security.privacyMode || workspace.settings.privacyMode, inactivityLogoutMinutes: Number(security.inactivityLogoutMinutes || workspace.settings.inactivityLogoutMinutes) } }, 'Đã lưu cấu hình an toàn dữ liệu.');
  const resetPin = (studentId) => { setRevealedId(null); return onCommit(regenerateStudentPortalPin(workspace, studentId), 'Đã tạo PIN mới cho học sinh.'); };
  const revoke = () => {
    if (!window.confirm('Thu hồi toàn bộ mã cổng và tạo lại PIN cho tất cả học sinh?')) return;
    setRevealedId(null);
    onCommit(revokeAllPortalAccess(workspace), 'Đã thu hồi toàn bộ quyền truy cập cổng.');
  };
  return <div className="hr-tab-stack hrs-safety-editorial">
    <section className="hr-stat-grid"><article className="hr-stat tone-blue"><span><DatabaseBackup size={20} aria-hidden="true"/></span><div><small>Bản sao lưu</small><strong>{workspace.backups.length}</strong></div></article><article className="hr-stat tone-green"><span><ClipboardList size={20} aria-hidden="true"/></span><div><small>Nhật ký thay đổi</small><strong>{workspace.auditLogs.length}</strong></div></article><article className="hr-stat tone-orange"><span><Archive size={20} aria-hidden="true"/></span><div><small>Hồ sơ lưu trữ</small><strong>{summary.archivedStudents}</strong></div></article><article className="hr-stat tone-red"><span><ClockAlert size={20} aria-hidden="true"/></span><div><small>Việc quá hạn</small><strong>{summary.dueReminders}</strong></div></article></section>

    <section className="hrs-safety-settings">
      <article className="hr-panel"><div className="hr-panel-head"><h2><DatabaseBackup size={18} aria-hidden="true"/> Sao lưu & khôi phục</h2><button type="button" className="primary" onClick={createBackup}>Tạo sao lưu</button></div><label className="hr-wide-field"><span>Tên bản sao lưu</span><input value={backupLabel} onChange={(e) => setBackupLabel(e.target.value)} /></label><div className="hr-backup-list hrs-safety-scroll" tabIndex={0} aria-label="Sao lưu & khôi phục">{workspace.backups.map((item) => <article key={item.id}><div><b>{item.label}</b><small>{formatDateTime(item.createdAt)} · {item.kind === 'automatic' ? 'Tự động' : 'Thủ công'}</small></div><button type="button" onClick={() => restore(item.id)}>Khôi phục</button><button type="button" className="danger" onClick={() => onCommit(removeBackup(workspace, item.id), 'Đã xóa điểm sao lưu.')}>Xóa</button></article>)}</div></article>

      <article className="hr-panel"><div className="hr-panel-head"><h2><ShieldCheck size={18} aria-hidden="true"/> Bảo mật cổng</h2><button type="button" className="primary" onClick={saveSecurity}>Lưu bảo mật</button></div><div className="hr-form-grid two"><label><span>Số lần nhập sai tối đa</span><input type="number" min="3" max="10" value={security.maxFailedAttempts || 5} onChange={(e) => setSecurity({ ...security, maxFailedAttempts: Number(e.target.value) })} /></label><label><span>Khóa tạm thời (phút)</span><input type="number" min="5" max="120" value={security.lockMinutes || 15} onChange={(e) => setSecurity({ ...security, lockMinutes: Number(e.target.value) })} /></label><label><span>Phiên truy cập (phút)</span><input type="number" min="10" max="240" value={security.sessionMinutes || 30} onChange={(e) => setSecurity({ ...security, sessionMinutes: Number(e.target.value) })} /></label><label><span>Tự đăng xuất GVCN (phút)</span><input type="number" min="5" max="240" value={security.inactivityLogoutMinutes || workspace.settings.inactivityLogoutMinutes || 30} onChange={(e) => setSecurity({ ...security, inactivityLogoutMinutes: Number(e.target.value) })} /></label><label><span>Chế độ dữ liệu cục bộ</span><select value={security.privacyMode || workspace.settings.privacyMode || 'balanced'} onChange={(e) => setSecurity({ ...security, privacyMode: e.target.value })}><option value="balanced">Cân bằng: lưu local + cloud</option><option value="cloud-only">Ưu tiên cloud, hạn chế local</option><option value="device-only">Chỉ thiết bị hiện tại</option></select></label><label className="hr-check-label"><input type="checkbox" checked={security.requireStrongPin !== false} onChange={(e) => setSecurity({ ...security, requireStrongPin: e.target.checked })} /><span>Bắt buộc PIN 6 chữ số</span></label></div><button type="button" className="danger wide" onClick={revoke}>Thu hồi toàn bộ quyền truy cập</button></article>
    </section>

    <section className="hr-panel hrs-safety-data">
      <div className="hrs-safety-data-head">
        <div className="hrs-safety-tabs" role="group" aria-label="Data safety">
          <button type="button" aria-pressed={section==='pins'} onClick={()=>{setSection('pins');setQuery('');setRevealedId(null);}}><KeyRound size={17} aria-hidden="true"/> PIN cá nhân <b>{students.length}</b></button>
          <button type="button" aria-pressed={section==='logs'} onClick={()=>{setSection('logs');setQuery('');setRevealedId(null);}}><ClipboardList size={17} aria-hidden="true"/> Nhật ký hoạt động <b>{workspace.auditLogs.length}</b></button>
        </div>
        <label className="hrs-safety-search"><Search size={16} aria-hidden="true"/><input aria-label={section==='pins'?'Tìm học sinh':'Tìm kiếm'} placeholder={section==='pins'?'Tìm học sinh':'Tìm kiếm'} value={query} onChange={e=>{setRevealedId(null);setQuery(e.target.value);}}/></label>
      </div>
      {section==='pins' ? <div className="hrs-safety-table hrs-safety-scroll" tabIndex={0} aria-label="Quản lý quyền truy cập học sinh">
        <table><thead><tr><th>Học sinh</th><th>Mã</th><th>PIN</th><th>Cập nhật</th><th>Thao tác</th></tr></thead><tbody>
          {visibleStudents.map(student=><tr key={student.id}><td>{student.fullName}</td><td>{student.code || student.id}</td><td><button type="button" className="hrs-pin-reveal" aria-pressed={revealedId===student.id} aria-label={revealedId===student.id?'Ẩn':'Hiển thị'} title={revealedId===student.id?'Ẩn':'Hiển thị'} onClick={()=>setRevealedId(prev=>prev===student.id?null:student.id)}><b className="hr-pin">{revealedId===student.id?(student.portalPin||'—'):'••••••'}</b>{revealedId===student.id?<EyeOff size={16} aria-hidden="true"/>:<Eye size={16} aria-hidden="true"/>}</button></td><td>{formatDateTime(student.pinUpdatedAt)}</td><td><button type="button" className="secondary" onClick={()=>resetPin(student.id)}>Tạo PIN mới</button></td></tr>)}
          {!visibleStudents.length?<tr><td colSpan={5} className="hrs-safety-empty">Không có dữ liệu</td></tr>:null}
        </tbody></table>
      </div> : <div className="hrs-safety-table hrs-safety-scroll" tabIndex={0} aria-label="Nhật ký hoạt động">
        <table><thead><tr><th>Người dùng</th><th>Thời gian</th><th>Thao tác</th><th>Nội dung</th><th>Nguồn</th></tr></thead><tbody>
          {visibleLogs.map(item=><tr key={item.id}><td>{item.actorName||'—'}</td><td>{formatDateTime(item.createdAt)}</td><td><b>{item.action}</b></td><td>{item.summary}</td><td>{item.source||'—'}</td></tr>)}
          {!visibleLogs.length?<tr><td colSpan={5} className="hrs-safety-empty">Không có dữ liệu</td></tr>:null}
        </tbody></table>
      </div>}
    </section>
  </div>;
}

export function SearchCommandTab({ workspace, onCommit, goTab }) {
  const [query, setQuery] = useState('');
  const [reminder, setReminder] = useState({ title: '', dueDate: today(), dueTime: '', category: 'Chủ nhiệm', linkedTab: '' });
  const results = useMemo(() => searchWorkspace(workspace, query), [workspace, query]);
  const add = async () => {
    if (!safeText(reminder.title)) return;
    await onCommit(addReminder(workspace, reminder), 'Đã thêm nhắc việc.');
    setReminder({ title: '', dueDate: today(), dueTime: '', category: 'Chủ nhiệm', linkedTab: '' });
  };
  const upcoming = [...workspace.reminders].filter((item) => !item.done).sort((a, b) => `${a.dueDate} ${a.dueTime}`.localeCompare(`${b.dueDate} ${b.dueTime}`));
  return <div className="hr-tab-stack">
    <section className="hr-panel hr-command-search"><div><small>ĐỢT 3 · TÌM KIẾM TOÀN HỆ THỐNG</small><h2>Tìm mọi dữ liệu trong lớp</h2><p>Tìm học sinh, lịch, sự việc, thông báo, nhận xét, liên hệ phụ huynh và hồ sơ trong một nơi.</p></div><input autoFocus placeholder="Nhập tên học sinh, nội dung, ngày, số điện thoại…" value={query} onChange={(e) => setQuery(e.target.value)} /></section>
    {query ? <section className="hr-panel"><div className="hr-panel-head"><div><small>{results.length} kết quả</small><h2>Kết quả tìm kiếm</h2></div></div>{results.length ? <div className="hr-search-results">{results.map((item) => <button key={`${item.type}-${item.id}`} type="button" onClick={() => goTab(item.tab)}><span>{item.type.slice(0, 1)}</span><div><b>{item.title}</b><small>{item.type} · {item.subtitle || '—'}</small><p>{String(item.text || '').slice(0, 180)}</p></div><i>→</i></button>)}</div> : <p className="hr-muted">Không tìm thấy dữ liệu phù hợp.</p>}</section> : null}
    <section className="hr-two-column"><article className="hr-panel"><div className="hr-panel-head"><div><small>Nhắc việc</small><h2>Thêm công việc cần theo dõi</h2></div><button type="button" className="primary" onClick={add}>Thêm nhắc việc</button></div><div className="hr-form-grid two"><label><span>Nội dung</span><input value={reminder.title} onChange={(e) => setReminder({ ...reminder, title: e.target.value })} /></label><label><span>Phân hệ liên quan</span><select value={reminder.linkedTab} onChange={(e) => setReminder({ ...reminder, linkedTab: e.target.value })}><option value="">Không liên kết</option><option value="attendance">Điểm danh</option><option value="support">Hỗ trợ học sinh</option><option value="parents">Phụ huynh</option><option value="records">Hồ sơ</option></select></label><label><span>Ngày</span><input type="date" value={reminder.dueDate} onChange={(e) => setReminder({ ...reminder, dueDate: e.target.value })} /></label><label><span>Giờ</span><input type="time" value={reminder.dueTime} onChange={(e) => setReminder({ ...reminder, dueTime: e.target.value })} /></label></div></article><article className="hr-panel"><div className="hr-panel-head"><div><small>{upcoming.length} việc chưa xong</small><h2>Danh sách nhắc việc</h2></div></div><div className="hr-reminder-list">{upcoming.map((item) => <article key={item.id} className={item.dueDate < today() ? 'overdue' : ''}><button type="button" onClick={() => onCommit(toggleReminder(workspace, item.id), 'Đã hoàn thành nhắc việc.')}>✓</button><div><b>{item.title}</b><small>{item.dueDate} {item.dueTime} · {item.category}</small></div>{item.linkedTab ? <button type="button" onClick={() => goTab(item.linkedTab)}>Mở</button> : null}</article>)}</div></article></section>
  </div>;
}
