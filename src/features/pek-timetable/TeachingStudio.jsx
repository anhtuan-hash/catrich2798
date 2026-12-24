import React,{useEffect,useMemo,useState} from 'react';
import {BookOpen,ClipboardCheck,BarChart3,Users,Network,ScanSearch,FileSpreadsheet,RefreshCw} from 'lucide-react';
import {readTeachingQueue,writeTeachingQueue} from '../../utils/lessonCheckTeaching.js';
import {semesterProgressSections} from '../../utils/gradebookSemesterMission.js';
import {analyzeGradebook} from '../../utils/gradebookProductivity.js';
import {sameClass,sameSubject,norm,localDate,weekDates,shiftDate,schoolYear,attendanceSummary,curriculumProgress,coverageForWeek,auditAssignments,csvText,initialStudioClass} from './studio-model.mjs';
import {studioAssignments,loadStudioContext,saveStudioRecord,sendStudioHandover,acknowledgeStudioHandover,updateStudioRecord} from './studio-data.js';
import './teaching-studio.css';
const EN={
  "Trung tâm điều hành giảng dạy": "Teaching operations center",
  "Làm mới": "Refresh",
  "Lớp": "Class",
  "Bộ môn": "Subject",
  "Học kỳ sổ điểm": "Gradebook term",
  "Học kỳ I": "Term I",
  "Học kỳ II": "Term II",
  "Sáu phân hệ giảng dạy": "Six teaching modules",
  "Đang tải các nguồn Brian theo quyền tài khoản…": "Loading Brian sources within your account permissions…",
  "Tiết dạy của bạn": "Your lessons",
  "Mở Sổ điểm": "Open gradebook",
  "Mở Kiểm tra bài theo lớp": "Open lesson check for this class",
  "Mở Chủ nhiệm": "Open homeroom",
  "Phân tích lớp": "Class intelligence",
  "Kế hoạch chương trình": "Curriculum plan",
  "Hủy ghi nhận": "Cancel confirmation",
  "Khôi phục ghi nhận": "Restore confirmation",
  "Ghi nhận tiết đã dạy": "Confirm taught lesson",
  "Nội dung thực dạy": "Content actually taught",
  "Liên kết kế hoạch": "Link to plan",
  "Không liên kết": "No plan link",
  "Ghi chú chuyên môn (không nhập thông tin cá nhân học sinh)": "Teaching notes (do not enter personal student information)",
  "Xác nhận đã dạy": "Confirm lesson taught",
  "Nhật ký tuần của lớp/môn": "Weekly class/subject evidence",
  "Ghi nhận dựa trên xác nhận của giáo viên, không phải chỉ vì có lịch.": "Records rely on teacher confirmation, not the timetable alone.",
  "Kế hoạch và minh chứng thực dạy": "Curriculum plan and teaching evidence",
  "Quá hạn mục tiêu — cần đối chiếu giáo viên.": "Target overdue — review with the teacher.",
  "Lưu trữ kế hoạch": "Archive plan",
  "Thêm nội dung kế hoạch": "Add curriculum objective",
  "Tên bài/chủ đề": "Lesson/topic title",
  "Số tiết mục tiêu": "Target lessons",
  "Ngày dự kiến hoàn thành": "Target completion date",
  "Lưu kế hoạch": "Save plan",
  "Ghi nhận thực dạy liên kết kế hoạch": "Record lessons linked to plans",
  "Khoảng thời gian minh chứng": "Evidence date range",
  "Từ ngày": "From",
  "Đến ngày": "To",
  "Năm học tới hôm nay": "School year to date",
  "Khoảng thời gian không hợp lệ.": "Invalid date range.",
  "Đang dùng bản lưu trên thiết bị nếu có.": "Using local records when available.",
  "Chọn hồ sơ": "Choose record",
  "Gợi ý xem xét cá nhân (chỉ sổ điểm của bạn)": "Review suggestions (your own gradebook only)",
  "Có điểm dưới 5 hoặc điểm TX gần nhất giảm từ 2 điểm. Đây là gợi ý kiểm tra, không phải xếp loại.": "A score below 5 or a drop of at least 2 in recent regular assessments. Review suggestions, not classifications.",
  "Mở Sổ điểm đầy đủ": "Open full gradebook",
  "Kiểm tra bài và chuyên cần": "Assessment and attendance",
  "Tạo bàn giao lớp": "Create class handover",
  "Bàn giao chuyên môn": "Teaching handover",
  "Người nhận đã xác minh": "Verified recipient",
  "Chọn người nhận": "Select recipient",
  "Chủ đề": "Subject line",
  "Nội dung cấp lớp, không đưa tên/điểm cá nhân học sinh": "Class-level message; do not share individual student names or marks",
  "Gửi bàn giao": "Send handover",
  "Hộp bàn giao đến và đi": "Incoming and outgoing handovers",
  "Xác nhận đã nhận": "Acknowledge receipt",
  "Đối soát phân công Brian Team × TKB trường": "Reconcile Brian Team assignments × school timetable",
  "Giáo viên": "Teacher",
  "Môn": "Subject",
  "Tiết/tuần": "Periods/week",
  "Đối soát": "Reconciliation",
  "Có TKB, thiếu phân công khớp": "Timetable found, matching assignment missing",
  "Xuất đối soát CSV": "Export reconciliation CSV",
  "Xuất CSV báo cáo": "Export report CSV",
  "Đối soát phân công": "Reconcile assignments",
  "Tiết dạy": "Teaching session",
  "Tiến độ chương trình": "Curriculum progress",
  "Phối hợp": "Collaboration",
  "Báo cáo": "Report",
  "Tiết theo TKB tuần": "Scheduled periods/week",
  "Ghi nhận khớp TKB tuần": "Confirmed records matching week",
  "Không phải tự xác nhận": "Not automatically confirmed",
  "Kế hoạch đang theo dõi": "Active plans",
  "Bàn giao cần xác nhận": "Handovers to acknowledge",
  "Học sinh": "Students",
  "Ô điểm đã nhập": "Recorded grade cells",
  "Cần xem xét theo ngưỡng": "Review suggestions",
  "Phiên kiểm tra hoàn thành (theo lớp)": "Completed assessments (class)",
  "Lượt điểm danh ghi nhận": "Attendance entries",
  "Lượt vắng ghi nhận": "Recorded absences",
  "Phân công xác minh": "Verified assignments",
  "Có tiết khớp": "Matching periods",
  "Cần đối soát": "Review required",
  "Tiết ghi nhận trong khoảng": "Confirmed lessons in range",
  "Phiên kiểm tra theo lớp": "Class assessments",
  "Ô điểm đã nhập (học kỳ)": "Recorded grade cells (term)",
  "Lượt vắng (khoảng chọn)": "Absence entries (date range)",
  "Không có tiết của bạn cho lớp/môn này trong ngày theo TKB đã lưu.": "No personal periods for this class and subject on this timetable day.",
  "Chưa khớp duy nhất tài khoản với tên giáo viên trên TKB. Không cho ghi nhận từ tên mơ hồ.": "Account cannot be uniquely matched to a timetable name. Confirmation is disabled.",
  "Chọn tiết đã diễn ra để ghi nhận.": "Choose a past or current lesson to confirm.",
  "Chưa có phân công lớp/môn được xác minh để ghi nhật ký.": "No verified assignment for this class/subject.",
  "Không có tiết theo nguồn TKB này.": "No scheduled periods in this source.",
  "Chưa có kế hoạch chương trình đã lưu cho lớp/môn này. TKB không cho biết tên bài hoặc tiến độ chương trình.": "No saved curriculum plan for this class/subject. The timetable does not identify lesson topics or curriculum progress.",
  "Chỉ giáo viên có phân công lớp/môn được xác minh mới lưu kế hoạch.": "Only verified assigned teachers may save plans.",
  "Chưa có sổ điểm đúng lớp, môn, năm học và học kỳ trong phạm vi tài khoản. Không coi thiếu điểm là 0.": "No matching gradebook in your account for this class, subject, year and term. Missing marks are not zero.",
  "Chưa có lượt điểm danh phù hợp trong khoảng chọn.": "No matching attendance entries in the selected range.",
  "Chưa tìm thấy người nhận được phân công cho lớp/môn. Sử dụng Brian Team để xác minh tài khoản.": "No verified recipient for this class/subject. Verify accounts in Brian Team.",
  "Chưa có bàn giao trong lớp/môn này.": "No handovers for this class/subject.",
  "Chưa có phân công Brian Team trong phạm vi tài khoản.": "No Brian Team assignments in your account scope.",
  "Đã ghi nhận": "Confirmed",
  "Đã hủy": "Cancelled",
  "Chưa có minh chứng": "No evidence yet",
  "Đã xác nhận nhận bàn giao": "Acknowledged",
  "Chờ xác nhận": "Awaiting acknowledgement",
  "Khớp": "Matched",
  "Không có tiết khớp": "No matching period",
  "Tên TKB chưa xác minh": "Unverified timetable name",
  "Bạn": "You",
  "Tài khoản được phân công": "Assigned account",
  "Năm học": "School year",
  "áp dụng": "effective",
  "Dữ liệu kiểm tra bài chưa có trường bộ môn; chỉ hiển thị theo lớp và quyền truy cập. Điểm danh lấy từ hồ sơ chủ nhiệm của tài khoản, tính theo lượt, không phải số học sinh duy nhất.": "Assessment sessions do not include a subject field; they are grouped by class and permissions. Attendance comes from your homeroom records and counts entries, not unique students.",
  "Phân công theo tài khoản đã liên kết; tên trên TKB chỉ dùng để đối chiếu và không cấp quyền. Tổ trưởng thấy phân công của tổ do mình quản lý.": "Assignments use verified accounts. Timetable names are used for matching, not authorization. Leaders see their managed department assignments.",
  "Số liệu từ nhật ký xác nhận, kế hoạch chương trình, kết quả kiểm tra theo lớp, sổ điểm của tài khoản và hồ sơ chủ nhiệm. TKB chỉ phản ánh tuần nguồn đang lưu, không nhân số tiết để giả lập tháng/học kỳ.": "Metrics use confirmed records, curriculum plans, class assessments, your gradebook and homeroom records. The timetable reflects only the saved source week, not extrapolated months or terms."
};
const tabs=[['classroom','Tiết dạy',ClipboardCheck],['curriculum','Tiến độ chương trình',BookOpen],['class','Phân tích lớp',BarChart3],['collaboration','Phối hợp',Network],['audit','Đối soát',ScanSearch],['reports','Báo cáo',FileSpreadsheet]];
const dayLabel=d=>d?d.split('-').reverse().join('/'):'—';
const initials=(shift,period)=>(shift==='S'?'Sáng':'Chiều')+' · Tiết '+period;
const empty=(s)=> <p className="ti-empty">{s}</p>;
const statusText=s=>({planned:'Đang thực hiện',confirmed:'Đã xác nhận',cancelled:'Đã hủy ghi nhận',archived:'Đã lưu trữ'}[s]||s);
const errorText=s=>s?.ok===false?'Không tải được nguồn: '+s.message:s?.limited?'Đã đạt giới hạn tải; số liệu có thể chưa đầy đủ.':'';
function Metric({label,value,detail}){return <div className="ti-metric"><small>{label}</small><strong>{value??'—'}</strong>{detail&&<span>{detail}</span>}</div>}
function Source({state}){const message=errorText(state);return message?<p className="ti-warning" role="status">{message}</p>:null}
function csvDownload(name,rows){const url=URL.createObjectURL(new Blob(['\uFEFF'+csvText(rows)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),1000);}
export default function TeachingStudio({currentUser,slots,teachers,mode,selected,effective,sourceName,language="vi"}){
 const t=key=>language==="en"?(EN[key]||key):key;
 const [tab,setTab]=useState('classroom'),[assignment,setAssignment]=useState(null);
 const personalTeacher=teachers.filter(t=>norm(t.name)===norm(currentUser?.name||currentUser?.full_name));
 const ownTeacherId=personalTeacher.length===1?personalTeacher[0].id:null;
 const initial=initialStudioClass(mode,selected,ownTeacherId,slots);
 const [className,setClass]=useState(initial),[subjectChoice,setSubject]=useState(mode==='subject'?selected:''),[term,setTerm]=useState(/HK2|HKII|HỌC KỲ II/i.test(sourceName||'')?'semester2':'semester1');
 const classes=[...new Set(slots.map(x=>x.className))].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}));
 const subjects=[...new Set(slots.filter(x=>sameClass(x.className,className)).map(x=>x.subject))].sort((a,b)=>a.localeCompare(b,'vi'));
 const subject=subjects.includes(subjectChoice)?subjectChoice:(subjects.find(s=>slots.some(x=>x.teacherId===ownTeacherId&&sameClass(x.className,className)&&sameSubject(x.subject,s)))||subjects[0]||'');
 const week=weekDates(effective),today=localDate(),[day,setDay]=useState(week.find(x=>x.date===today)?.date||week[0]?.date||'');
 const [range,setRange]=useState({from:week[0]?.date||effective,to:week.at(-1)?.date||effective});
 const [data,setData]=useState(null),[loading,setLoading]=useState(false),[refresh,setRefresh]=useState(0),[busy,setBusy]=useState(false),[message,setMessage]=useState('');
 const [periodKey,setPeriod]=useState(''),[title,setTitle]=useState(''),[notes,setNotes]=useState(''),[planId,setPlanId]=useState('');
 const [planTitle,setPlanTitle]=useState(''),[planTarget,setPlanTarget]=useState(1),[planDue,setPlanDue]=useState(week.at(-1)?.date||effective);
 const [recipient,setRecipient]=useState(''),[handoverTitle,setHandoverTitle]=useState(''),[handoverText,setHandoverText]=useState('');
 const [bookIndex,setBookIndex]=useState(0);
 useEffect(()=>{let alive=true;studioAssignments().then(x=>alive&&setAssignment(x)).catch(e=>alive&&setAssignment({ok:false,message:e.message,items:[]}));return()=>{alive=false};},[currentUser.id,refresh]);
 useEffect(()=>{let alive=true;setLoading(true);setData(null);setBookIndex(0);setTitle('');setNotes('');setPlanId('');setRecipient('');setHandoverTitle('');setHandoverText('');setPlanTitle('');setPeriod('');if(className&&subject)loadStudioContext({user:currentUser,className,subject,effective,term}).then(x=>{if(alive)setData(x)}).catch(e=>{if(alive)setMessage(e.message)}).finally(()=>{if(alive)setLoading(false)});else setLoading(false);return()=>{alive=false};},[currentUser.id,className,subject,effective,term,refresh]);
 const rows=data?.records?.items||[],plans=curriculumProgress(rows),ownPlans=plans.filter(r=>r.owner_id===currentUser.id);
 const classSlots=slots.filter(s=>sameClass(s.className,className)&&sameSubject(s.subject,subject));
 const dayNum=week.find(w=>w.date===day)?.day;
 const ownDay=classSlots.filter(s=>s.teacherId===ownTeacherId&&s.day===dayNum).sort((a,b)=>(a.shift==='C'?5:0)+a.period-((b.shift==='C'?5:0)+b.period));
 const activePeriod=ownDay.find(s=>s.shift+s.period===periodKey)||ownDay[0];
 const completed=rows.find(r=>r.kind==='lesson'&&r.owner_id===currentUser.id&&r.period_date===day&&r.shift===activePeriod?.shift&&r.period===activePeriod?.period);
 const canRecord=data?.permission?.allowed===true;
 const weekCoverage=coverageForWeek(classSlots,rows,effective);
 const year=schoolYear(effective);
 const sessionRows=(data?.sessions?.items||[]).filter(x=>x.status==='completed'||(x.completedAt&&!['cancelled','canceled','draft'].includes(x.status))).filter(x=>sameClass(x.className,className)).filter(x=>localDate(x.completedAt||x.startedAt)>=range.from&&localDate(x.completedAt||x.startedAt)<=range.to);
 // Assessment sessions are class-scoped. No subject field exists in their source.
 const book=data?.gradebook?.items?.[bookIndex]||null,students=(book?.workspace?.students||[]).filter(x=>x.active!==false);
 const cells=book?semesterProgressSections(students,book.semester):[];
 const scoreTotal=cells.reduce((a,x)=>a+x.total,0),scoreEntered=cells.reduce((a,x)=>a+x.entered,0);
 const analysis=book?analyzeGradebook({students,semester:book.semester}):null;
 const attendance=attendanceSummary(data?.homeroom?.items?.[0],range.from,range.to);
 const audit=useMemo(()=>auditAssignments(assignment?.items||[],slots,teachers),[assignment,slots,teachers]);
 const confirmedRange=rows.filter(x=>x.kind==='lesson'&&x.status==='confirmed'&&x.period_date>=range.from&&x.period_date<=range.to);
 const pending=(data?.handovers?.items||[]).filter(x=>x.recipient_id===currentUser.id&&!x.acknowledged_at);
 const personName=id=>assignment?.items?.find(a=>a.account_id===id)?.display_name||data?.contacts?.items?.find(a=>a.account_id===id)?.display_name||(id===currentUser.id?t("Bạn"):t("Tài khoản được phân công"));
 const datesValid=range.from&&range.to&&range.from<=range.to;
 async function action(fn){setBusy(true);setMessage('');try{await fn();setRefresh(v=>v+1);setMessage('Đã lưu trên Brian.');}catch(e){setMessage(e.message||'Không thể thực hiện.');}finally{setBusy(false);}}
 async function openLessonCheck(){
  setBusy(true);setMessage('');
  try{const q=await readTeachingQueue(currentUser.id);if(!q.ok)throw Error(q.message);
   const r=await writeTeachingQueue(currentUser.id,{ids:q.queue.activity_ids,className,minutes:q.queue.default_minutes});
   if(!r.ok)throw Error(r.message);
   window.location.hash='#/tool/lesson-check-studio';
  }catch(e){setMessage(e.message||'Không thể mở kiểm tra bài.');}finally{setBusy(false);}
 }
 function submitLesson(e){e.preventDefault();if(!canRecord||!activePeriod||day>today||!title.trim())return;action(()=>saveStudioRecord({kind:'lesson',class_name:className,subject,period_date:day,shift:activePeriod.shift,period:activePeriod.period,title:title.trim(),notes:notes.trim(),status:'confirmed',plan_id:planId||null}));}
 function submitPlan(e){e.preventDefault();if(!canRecord||!planTitle.trim()||!planDue)return; if(planDue<year.split("-")[0]+"-08-01"||planDue>year.split("-")[1]+"-07-31"){setMessage("Hạn kế hoạch phải nằm trong năm học đang chọn.");return;}action(()=>saveStudioRecord({kind:'plan',class_name:className,subject,period_date:planDue,title:planTitle.trim(),status:'planned',target_periods:Number(planTarget)}));}
 function submitHandover(e){e.preventDefault();if(!recipient||!handoverTitle.trim()||!handoverText.trim())return;action(()=>sendStudioHandover({recipient_id:recipient,class_name:className,subject,title:handoverTitle.trim(),message:handoverText.trim()}));}
 function draftHandover(heading,body){setTab('collaboration');setHandoverTitle(heading);setHandoverText(body);}
 function report(){csvDownload('Brian-TI-'+className+'-'+range.from+'.csv',[
 ['Báo cáo','Lớp',className,'Bộ môn',subject,'Từ',range.from,'Đến',range.to],
 ['Nguồn TKB',sourceName,effective],['Tiết tuần TKB đã lưu',classSlots.length],['Nhật ký xác nhận trong khoảng',data?.records?.ok?confirmedRange.length:'Không tải được'],
 ['Kiểm tra bài đã hoàn thành theo lớp (không phân môn)',data?.sessions?.ok?sessionRows.length:'Không tải được'],['Sổ điểm cá nhân đã nhập',book?scoreEntered:'Không có hồ sơ'],['Tổng ô điểm được cấu hình',book?scoreTotal:'Không có hồ sơ'],
 ['Lượt vắng đã ghi nhận',attendance?.absences??'Chưa có dữ liệu'],['Lượt điểm danh',attendance?.records??'Chưa có dữ liệu'],
 ['Kế hoạch','Số tiết mục tiêu',t("Đã ghi nhận"),'Hạn'],...plans.map(p=>[p.title,p.target_periods,p.completed,p.period_date]),
 ['Ngày','Buổi','Tiết','Nội dung','Trạng thái'],...confirmedRange.map(r=>[r.period_date,r.shift,r.period,r.title,r.status]),
 ['Lưu ý','Không suy diễn tiết thực dạy từ thời khóa biểu. Không suy ra vắng mặt từ thiếu dữ liệu. Nguồn có giới hạn tải nếu đạt 1000 bản ghi hoặc 200 phiên.']
 ]);}
 return <div className="ti-studio">
  <header className="ti-hero"><div><span>BRIAN TEACHING INTELLIGENCE</span><h3>{t("Trung tâm điều hành giảng dạy")}</h3><p>{sourceName} · áp dụng {dayLabel(effective)} · Năm học {year}</p></div><button type="button" className="ti-secondary" disabled={loading||busy} onClick={()=>setRefresh(v=>v+1)}><RefreshCw size={16}/>{t("Làm mới")}</button></header>
  <div className="ti-controls"><label>{t("Lớp")}<select value={className} disabled={busy} onChange={e=>{setClass(e.target.value);setSubject('')}}>{classes.map(c=><option key={c}>{c}</option>)}</select></label><label>{t("Bộ môn")}<select value={subject} disabled={busy} onChange={e=>setSubject(e.target.value)}>{subjects.map(s=><option key={s}>{s}</option>)}</select></label><label>{t("Học kỳ sổ điểm")}<select value={term} disabled={busy} onChange={e=>setTerm(e.target.value)}><option value="semester1">{t("Học kỳ I")}</option><option value="semester2">{t("Học kỳ II")}</option></select></label></div>
  <nav className="ti-nav" aria-label={t("Sáu phân hệ giảng dạy")}>{tabs.map(([id,label,Icon])=><button key={id} type="button" aria-pressed={tab===id} onClick={()=>setTab(id)}><Icon size={18}/>{t(label)}{id==='collaboration'&&pending.length>0?' ('+pending.length+')':''}</button>)}</nav>
  {message&&<p className="ti-warning" role="status">{message}</p>}{loading&&<p role="status" className="ti-empty">{t("Đang tải các nguồn Brian theo quyền tài khoản…")}</p>}
  {!loading&&data&&<>
   <div className="ti-metrics"><Metric label={t("Tiết theo TKB tuần")} value={classSlots.length}/><Metric label={t("Ghi nhận khớp TKB tuần")} value={data.records.ok?weekCoverage.confirmed:null} detail={t("Không phải tự xác nhận")}/><Metric label={t("Kế hoạch đang theo dõi")} value={data.records.ok?plans.length:null}/><Metric label={t("Bàn giao cần xác nhận")} value={data.handovers.ok?pending.length:null}/></div>
   <Source state={data.records}/><Source state={data.permission}/>
   {tab==='classroom'&&<div className="ti-grid">
    <section className="ti-card"><h4>{t("Tiết dạy của bạn")}</h4><div className="ti-days">{week.map(w=><button type="button" key={w.date} aria-pressed={day===w.date} onClick={()=>{setDay(w.date);setPeriod('');setTitle('');setNotes('');setPlanId('')}}>{'T'+w.day}<small>{dayLabel(w.date)}</small></button>)}</div>
    {ownTeacherId?ownDay.length?<div className="ti-list">{ownDay.map(s=><button key={s.shift+s.period} type="button" aria-pressed={activePeriod===s} onClick={()=>{setPeriod(s.shift+s.period);setTitle('');setNotes('');setPlanId('')}}>{initials(s.shift,s.period)} · {className} · {subject}</button>)}</div>:empty(t("Không có tiết của bạn cho lớp/môn này trong ngày theo TKB đã lưu.")):empty(t("Chưa khớp duy nhất tài khoản với tên giáo viên trên TKB. Không cho ghi nhận từ tên mơ hồ."))}
    <div className="ti-actions"><a href="#/gradebook">{t("Mở Sổ điểm")}</a>{canRecord&&<button type="button" disabled={busy} onClick={openLessonCheck}>{t("Mở Kiểm tra bài theo lớp")}</button>}<a href="#/homeroom">{t("Mở Chủ nhiệm")}</a><button type="button" onClick={()=>setTab('class')}>{t("Phân tích lớp")}</button><button type="button" onClick={()=>setTab('curriculum')}>{t("Kế hoạch chương trình")}</button></div>
    {completed?<div className="ti-evidence"><strong>{statusText(completed.status)}</strong><p>{completed.title}</p><p>{completed.notes}</p>{completed.status==='confirmed'&&canRecord&&<button type="button" className="ti-secondary" disabled={busy} onClick={()=>action(()=>updateStudioRecord(completed.id,{status:'cancelled'}))}>{t("Hủy ghi nhận")}</button>}{completed.status==='cancelled'&&canRecord&&<button type="button" className="ti-secondary" disabled={busy} onClick={()=>action(()=>updateStudioRecord(completed.id,{status:'confirmed'}))}>{t("Khôi phục ghi nhận")}</button>}</div>:activePeriod&&canRecord&&day<=today?<form className="ti-form" onSubmit={submitLesson}><h5>{t("Ghi nhận tiết đã dạy")}</h5><label>{t("Nội dung thực dạy")}<input required maxLength={200} value={title} onChange={e=>setTitle(e.target.value)}/></label><label>{t("Liên kết kế hoạch")}<select value={planId} onChange={e=>setPlanId(e.target.value)}><option value="">{t("Không liên kết")}</option>{ownPlans.map(p=><option key={p.id} value={p.id}>{p.title}</option>)}</select></label><label>{t("Ghi chú chuyên môn (không nhập thông tin cá nhân học sinh)")}<textarea maxLength={1000} value={notes} onChange={e=>setNotes(e.target.value)}/></label><button disabled={busy} type="submit">{t("Xác nhận đã dạy")}</button></form>:empty(t(canRecord?'Chọn tiết đã diễn ra để ghi nhận.':'Chưa có phân công lớp/môn được xác minh để ghi nhật ký.'))}
    </section><section className="ti-card"><h4>{t("Nhật ký tuần của lớp/môn")}</h4>{weekCoverage.slots.map(({slot,date,records},i)=><div className="ti-line" key={i}><span>{dayLabel(date)} · {initials(slot.shift,slot.period)}</span><strong>{records.some(r=>r.status==='confirmed')?t("Đã ghi nhận"):records.some(r=>r.status==='cancelled')?t("Đã hủy"):t("Chưa có minh chứng")}</strong></div>)}{!weekCoverage.slots.length&&empty(t("Không có tiết theo nguồn TKB này."))}<p className="ti-note">{t("Ghi nhận dựa trên xác nhận của giáo viên, không phải chỉ vì có lịch.")}</p></section>
   </div>}
   {tab==='curriculum'&&<div className="ti-grid"><section className="ti-card"><h4>{t("Kế hoạch và minh chứng thực dạy")}</h4>{plans.length?plans.map(p=><article className="ti-plan" key={p.id}><strong>{p.title}</strong><small>{personName(p.owner_id)} · Hạn {dayLabel(p.period_date)}</small><progress value={p.percent} max="100"/><span>{p.completed}/{p.target_periods} tiết đã xác nhận · {p.remaining} còn lại</span>{p.period_date<today&&p.remaining>0&&<p className="ti-warning">{t("Quá hạn mục tiêu — cần đối chiếu giáo viên.")}</p>}{p.owner_id===currentUser.id&&canRecord&&<button type="button" disabled={busy} className="ti-secondary" onClick={()=>action(()=>updateStudioRecord(p.id,{status:'archived'}))}>{t("Lưu trữ kế hoạch")}</button>}</article>):empty(t("Chưa có kế hoạch chương trình đã lưu cho lớp/môn này. TKB không cho biết tên bài hoặc tiến độ chương trình."))}</section><section className="ti-card"><h4>{t("Thêm nội dung kế hoạch")}</h4>{canRecord?<form className="ti-form" onSubmit={submitPlan}><label>{t("Tên bài/chủ đề")}<input required maxLength={200} value={planTitle} onChange={e=>setPlanTitle(e.target.value)}/></label><label>{t("Số tiết mục tiêu")}<input required type="number" min="1" max="100" value={planTarget} onChange={e=>setPlanTarget(e.target.value)}/></label><label>{t("Ngày dự kiến hoàn thành")}<input required type="date" min={year.split("-")[0]+"-08-01"} max={year.split("-")[1]+"-07-31"} value={planDue} onChange={e=>setPlanDue(e.target.value)}/></label><button type="submit" disabled={busy}>{t("Lưu kế hoạch")}</button></form>:empty(t("Chỉ giáo viên có phân công lớp/môn được xác minh mới lưu kế hoạch.")) }<button className="ti-secondary" type="button" onClick={()=>setTab('classroom')}>{t("Ghi nhận thực dạy liên kết kế hoạch")}</button></section></div>}
   {['class','reports'].includes(tab)&&<section className="ti-card"><h4>{t("Khoảng thời gian minh chứng")}</h4><div className="ti-controls"><label>{t("Từ ngày")}<input type="date" value={range.from} onChange={e=>setRange(v=>({...v,from:e.target.value}))}/></label><label>{t("Đến ngày")}<input type="date" value={range.to} onChange={e=>setRange(v=>({...v,to:e.target.value}))}/></label><button type="button" className="ti-secondary" onClick={()=>setRange({from:year.split('-')[0]+'-08-01',to:today})}>{t("Năm học tới hôm nay")}</button></div>{!datesValid&&<p role="alert">{t("Khoảng thời gian không hợp lệ.")}</p>}</section>}
   {tab==='class'&&datesValid&&<div className="ti-grid"><section className="ti-card"><h4>Sổ điểm cá nhân · {subject}</h4><Source state={data.gradebook}/>{data.gradebook.offline&&<p className="ti-warning">{t("Đang dùng bản lưu trên thiết bị nếu có.")}</p>}{data.gradebook.items?.length>1&&<label>{t("Chọn hồ sơ")}<select value={bookIndex} onChange={e=>setBookIndex(Number(e.target.value))}>{data.gradebook.items.map((b,i)=><option key={i} value={i}>{b.workspace.classProfile.className} · {b.subject} · {dayLabel(b.workspace.updatedAt?.slice(0,10))}</option>)}</select></label>}{book?<><div className="ti-metrics"><Metric label={t("Học sinh")} value={students.length}/><Metric label={t("Ô điểm đã nhập")} value={scoreEntered+' / '+scoreTotal}/><Metric label={t("Cần xem xét theo ngưỡng")} value={analysis.atRisk.length}/></div>{cells.map(c=><div key={c.id} className="ti-line"><span>{c.label}</span><strong>{c.entered}/{c.total}</strong></div>)}<h5>{t("Gợi ý xem xét cá nhân (chỉ sổ điểm của bạn)")}</h5><p className="ti-note">{t("Có điểm dưới 5 hoặc điểm TX gần nhất giảm từ 2 điểm. Đây là gợi ý kiểm tra, không phải xếp loại.")}</p>{analysis.atRisk.slice(0,20).map(s=><div key={s.id} className="ti-line"><span>{s.name}<small>{s.reasons.join(' · ')}</small></span></div>)}{analysis.atRisk.length>20&&<p>Hiển thị 20/{analysis.atRisk.length}; mở Sổ điểm để xem đầy đủ.</p>}</>:empty(t("Chưa có sổ điểm đúng lớp, môn, năm học và học kỳ trong phạm vi tài khoản. Không coi thiếu điểm là 0."))}<a className="ti-link" href="#/gradebook">{t("Mở Sổ điểm đầy đủ")}</a></section><section className="ti-card"><h4>{t("Kiểm tra bài và chuyên cần")}</h4><Source state={data.sessions}/><Source state={data.homeroom}/><div className="ti-metrics"><Metric label={t("Phiên kiểm tra hoàn thành (theo lớp)")} value={data.sessions.ok?sessionRows.length:null}/><Metric label={t("Lượt điểm danh ghi nhận")} value={attendance?.records}/><Metric label={t("Lượt vắng ghi nhận")} value={attendance?.absences}/></div><p className="ti-note">Dữ liệu kiểm tra bài chưa có trường bộ môn; chỉ hiển thị theo lớp và quyền truy cập. Điểm danh lấy từ hồ sơ chủ nhiệm của tài khoản, tính theo lượt, không phải số học sinh duy nhất.</p>{sessionRows.slice(0,12).map(s=><div className="ti-line" key={s.id}><span>{s.activityTitle||s.lessonTitle||'Phiên kiểm tra'}<small>{dayLabel(localDate(s.completedAt||s.startedAt))} · {s.teacherName||'Giáo viên'}</small></span><strong>{s.averageGrade10==null?'—':s.averageGrade10.toFixed(1)}</strong></div>)}{!attendance&&empty(t("Chưa có lượt điểm danh phù hợp trong khoảng chọn."))}<button type="button" className="ti-secondary" onClick={()=>draftHandover('Phối hợp hỗ trợ lớp '+className,'Đề nghị trao đổi tình hình học tập của lớp '+className+' và thống nhất hướng hỗ trợ.')} >{t("Tạo bàn giao lớp")}</button></section></div>}
   {tab==='collaboration'&&<div className="ti-grid"><section className="ti-card"><h4>{t("Bàn giao chuyên môn")}</h4><Source state={data.contacts}/><Source state={data.handovers}/>{data.contacts.items?.length?<form className="ti-form" onSubmit={submitHandover}><label>{t("Người nhận đã xác minh")}<select required value={recipient} onChange={e=>setRecipient(e.target.value)}><option value="">{t("Chọn người nhận")}</option>{data.contacts.items.map(c=><option key={c.account_id} value={c.account_id}>{c.display_name} · {({teacher:'GVBM',homeroom:'GVCN',leader:'TTCM'}[c.scope]||c.scope)}</option>)}</select></label><label>{t("Chủ đề")}<input required maxLength={200} value={handoverTitle} onChange={e=>setHandoverTitle(e.target.value)}/></label><label>{t("Nội dung cấp lớp, không đưa tên/điểm cá nhân học sinh")}<textarea required maxLength={1000} value={handoverText} onChange={e=>setHandoverText(e.target.value)}/></label><button disabled={busy} type="submit">{t("Gửi bàn giao")}</button></form>:empty(t("Chưa tìm thấy người nhận được phân công cho lớp/môn. Sử dụng Brian Team để xác minh tài khoản."))}</section><section className="ti-card"><h4>{t("Hộp bàn giao đến và đi")}</h4>{(data.handovers.items||[]).map(h=><article className="ti-plan" key={h.id}><strong>{h.title}</strong><small>{h.sender_id===currentUser.id?'Đến: '+personName(h.recipient_id):'Từ: '+personName(h.sender_id)} · {dayLabel(localDate(h.created_at))}</small><p>{h.message}</p><span>{h.acknowledged_at?t("Đã xác nhận nhận bàn giao"):t("Chờ xác nhận")}</span>{h.recipient_id===currentUser.id&&!h.acknowledged_at&&<button type="button" className="ti-secondary" disabled={busy} onClick={()=>action(()=>acknowledgeStudioHandover(h.id))}>{t("Xác nhận đã nhận")}</button>}</article>)}{!data.handovers.items?.length&&empty(t("Chưa có bàn giao trong lớp/môn này."))}</section></div>}
   {tab==='audit'&&<section className="ti-card"><h4>{t("Đối soát phân công Brian Team × TKB trường")}</h4><Source state={assignment}/><p className="ti-note">Phân công theo tài khoản đã liên kết; tên trên TKB chỉ dùng để đối chiếu và không cấp quyền. Tổ trưởng thấy phân công của tổ do mình quản lý.</p><div className="ti-metrics"><Metric label={t("Phân công xác minh")} value={assignment?.ok?audit.rows.length:null}/><Metric label={t("Có tiết khớp")} value={assignment?.ok?audit.rows.filter(r=>r.state==='matched').length:null}/><Metric label={t("Cần đối soát")} value={assignment?.ok?audit.rows.filter(r=>r.state!=='matched').length+audit.extras.length:null}/></div><div className="ti-table"><table><thead><tr><th>{t("Giáo viên")}</th><th>{t("Lớp")}</th><th>{t("Môn")}</th><th>{t("Tiết/tuần")}</th><th>{t("Đối soát")}</th></tr></thead><tbody>{audit.rows.map((r,i)=><tr key={i}><td>{r.display_name}</td><td>{r.class_name}</td><td>{r.subject}</td><td>{r.periods??'—'}</td><td>{r.state==='matched'?t("Khớp"):r.state==='missing'?t("Không có tiết khớp"):t("Tên TKB chưa xác minh")}</td></tr>)}{audit.extras.map((r,i)=><tr key={'x'+i}><td>{r.display_name}</td><td>{r.className}</td><td>{r.subject}</td><td>—</td><td>{t("Có TKB, thiếu phân công khớp")}</td></tr>)}</tbody></table></div>{!audit.rows.length&&empty(t("Chưa có phân công Brian Team trong phạm vi tài khoản."))}{audit.rows.length>0&&<button type="button" className="ti-secondary" onClick={()=>csvDownload('Brian-doi-soat.csv',[['Giáo viên','Lớp','Môn','Tiết','Trạng thái'],...audit.rows.map(r=>[r.display_name,r.class_name,r.subject,r.periods,r.state]),...audit.extras.map(r=>[r.display_name,r.className,r.subject,'','TKB ngoài phân công'])])}>{t("Xuất đối soát CSV")}</button>}</section>}
   {tab==='reports'&&datesValid&&<section className="ti-card"><h4>Báo cáo lớp {className} · {subject}</h4><p className="ti-note">Số liệu từ nhật ký xác nhận, kế hoạch chương trình, kết quả kiểm tra theo lớp, sổ điểm của tài khoản và hồ sơ chủ nhiệm. TKB chỉ phản ánh tuần nguồn đang lưu, không nhân số tiết để giả lập tháng/học kỳ.</p><Source state={data.sessions}/><Source state={data.gradebook}/><Source state={data.homeroom}/><div className="ti-metrics"><Metric label={t("Tiết ghi nhận trong khoảng")} value={data.records.ok?confirmedRange.length:null}/><Metric label={t("Phiên kiểm tra theo lớp")} value={data.sessions.ok?sessionRows.length:null}/><Metric label={t("Ô điểm đã nhập (học kỳ)")} value={book?scoreEntered+'/'+scoreTotal:null}/><Metric label={t("Lượt vắng (khoảng chọn)")} value={attendance?.absences}/></div>{plans.map(p=><div key={p.id} className="ti-line"><span>{p.title} · {dayLabel(p.period_date)}</span><strong>{p.completed}/{p.target_periods}</strong></div>)}<div className="ti-actions"><button type="button" onClick={report}>{t("Xuất CSV báo cáo")}</button><button type="button" className="ti-secondary" onClick={()=>setTab('audit')}>{t("Đối soát phân công")}</button></div></section>}
  </>}
 </div>;
}
