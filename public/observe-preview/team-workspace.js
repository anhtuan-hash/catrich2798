// Preview work queue and team registration report. No network calls or extra permissions.
import {validDate,dateLabel} from './calendar.js';
const esc=x=>String(x??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const arr=x=>Array.isArray(x)?x:[];
const dateAdd=(date,days)=>{if(!validDate(date))return '';const d=new Date(date+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+days);return d.toISOString().slice(0,10);};
const daysBetween=(a,b)=>(Date.parse(b+'T00:00:00Z')-Date.parse(a+'T00:00:00Z'))/86400000;
const fmtDate=d=>validDate(d)?dateLabel(d):'Chưa có ngày';
const personKey=(data,source)=>data?.me?.user_id?source+':'+data.me.user_id:'';
const doneStatuses=new Set(['Finalized','Follow-up','Cancelled']);
const rank={urgent:0,action:1,upcoming:2,info:3};
export const workspaceKey=personKey;
export function rangeFor(preset,today){
 const year=Number(today.slice(0,4)),m=Number(today.slice(5,7)),academic=m>=9?year:year-1;
 if(preset==='term1')return {from:academic+'-09-01',to:(academic+1)+'-01-31'};
 if(preset==='term2')return {from:(academic+1)+'-02-01',to:(academic+1)+'-06-30'};
 if(preset==='year')return {from:academic+'-09-01',to:(academic+1)+'-08-31'};
 const last=new Date(Date.UTC(year,m,0)).toISOString().slice(0,10);
 return {from:today.slice(0,7)+'-01',to:last};
}
export function buildTasks({data,source='demo',today,sessions=[],goals=[],role='viewer',read={}}){
 const me=data?.me;if(!me||!validDate(today))return [];
 const leader=me.member_role==='leader',id=me.user_id,regs=arr(data.registrations),ats=arr(data.attendance),list=[];
 function add(kind,priority,entity,title,detail,date,action,version=''){
  const key=[kind,entity,version].join('|');
  list.push({key,kind,priority,entity,title,detail,date:validDate(date)?date:'',action,read:read[key]===true});
 }
 const lessonLabel=r=>r.title+' · Lớp '+r.class_name;
 const dateDetail=r=>fmtDate(r.lesson_date)+' · '+(r.shift==='morning'?'Sáng':'Chiều')+' · Tiết '+r.period;
 const stamp=r=>r.updated_at||r.created_at||r.status;
 for(const r of regs){
  const own=r.owner_id===id,self=ats.find(a=>a.registration_id===r.id&&a.participant_id===id),upcoming=r.status==='approved'&&validDate(r.lesson_date)&&r.lesson_date>=today&&r.lesson_date<=dateAdd(today,7);
  if(leader&&r.status==='pending')add('approval','action',r.id,'Tiết chờ duyệt: '+lessonLabel(r),dateDetail(r),r.lesson_date,'booking',stamp(r));
  if(own&&r.status==='needs_changes')add('revision','urgent',r.id,'Cần sửa đăng ký: '+lessonLabel(r),r.review_note||'Xem ý kiến của tổ trưởng.',r.lesson_date,'booking',stamp(r));
  if(own&&r.status==='rejected')add('decision','info',r.id,'Đăng ký chưa được duyệt: '+lessonLabel(r),r.review_note||'Xem kết quả xét duyệt.',r.lesson_date,'booking',stamp(r));
  if(own&&r.status==='approved')add('decision','info',r.id,'Tiết đã được duyệt: '+lessonLabel(r),dateDetail(r),r.lesson_date,'booking',stamp(r));
  if(r.status==='approved'&&self?.status==='invited')add('invitation','action',r.id,'Lời mời dự giờ: '+lessonLabel(r),dateDetail(r)+' · Hãy xác nhận hoặc từ chối.',r.lesson_date,'booking',self.updated_at||self.status);
  if(r.status==='approved'&&self?.status==='confirmed'&&self.kind!=='assigned')add('schedule','info',r.id,'Lịch bạn đã xác nhận: '+lessonLabel(r),dateDetail(r),r.lesson_date,'booking',stamp(r)+'|'+(self.updated_at||self.status));
  if(r.status==='approved'&&self?.status==='confirmed'&&self.kind==='assigned')add('assignment','info',r.id,'Được phân công dự giờ: '+lessonLabel(r),dateDetail(r),r.lesson_date,'booking',stamp(r)+'|'+(self.updated_at||self.status));
  // Date changes create a new version of the reminder. No assertion that attendance happened.
  if(upcoming&&(own||self?.status==='confirmed'))add('upcoming',r.lesson_date===today?'urgent':'upcoming',r.id,(r.lesson_date===today?'Hôm nay: ':'Sắp tới: ')+lessonLabel(r),dateDetail(r)+(own?' · Tiết bạn dạy':' · Bạn đã xác nhận dự'),r.lesson_date,'booking',stamp(r)+'|'+r.lesson_date);
  if(r.status==='cancelled'&&(own||self&&['invited','confirmed'].includes(self.status)))add('cancelled','info',r.id,'Tiết dự giờ đã hủy: '+lessonLabel(r),dateDetail(r),r.lesson_date,'booking',stamp(r));
 }
 // Only sessions explicitly linked to this actor/source may create personal reminders.
 for(const s of arr(sessions)){
  if(s.bookingActor!==id||s.bookingSource!==source||!s.bookingId||doneStatuses.has(s.status))continue;
  if(!regs.some(r=>r.id===s.bookingId&&r.status==='approved'))continue;
  if(validDate(s.date)&&s.date<today&&['Preparing','Observing','Reflecting','Conference'].includes(s.status))add('unfinished','urgent',s.id,'Hồ sơ chưa hoàn tất: '+s.title,'Tiết đã qua ngày dự kiến. Kiểm tra hồ sơ cá nhân.',s.date,'session',s.status+'|'+s.date);
 }
 // Goals are local on-device, not attributed to an account in the old schema.
 // Show only in demo to users who can manage them; never treat as team/cloud data.
 if(source==='demo'&&['ttcm','teacher'].includes(role))for(const g of arr(goals)){
  if(g.done||!validDate(g.date))continue;const remaining=daysBetween(today,g.date);
  if(remaining<=7)add('goal',remaining<0?'urgent':'upcoming',g.id,(remaining<0?'Mục tiêu quá hạn: ':'Mục tiêu sắp đến hạn: ')+g.title,'Hạn '+fmtDate(g.date)+' · Mục tiêu trên thiết bị.',g.date,'goal',g.date+'|'+g.title);
 }
 return list.sort((a,b)=>rank[a.priority]-rank[b.priority]||(a.date||'9999').localeCompare(b.date||'9999')||a.title.localeCompare(b.title,'vi'));
}
export function buildTeamReport({data,from,to,today,target=2}){
 const me=data?.me;if(!me||!validDate(from)||!validDate(to)||from>to)return null;
 const leader=me.member_role==='leader',scope=leader?arr(data.roster):arr(data.roster).filter(m=>m.user_id===me.user_id);
 const all=arr(data.registrations).filter(r=>validDate(r.lesson_date)&&r.lesson_date>=from&&r.lesson_date<=to);
 const attendance=arr(data.attendance);
 const relevant=leader?all:all.filter(r=>r.owner_id===me.user_id||attendance.some(a=>a.registration_id===r.id&&a.participant_id===me.user_id&&['confirmed','invited'].includes(a.status)));
 const approved=relevant.filter(r=>r.status==='approved'),approvedIds=new Set(approved.map(r=>r.id));
 const confirmed=attendance.filter(a=>approvedIds.has(a.registration_id)&&a.status==='confirmed'&&(leader||a.participant_id===me.user_id));
 const invited=attendance.filter(a=>approvedIds.has(a.registration_id)&&a.status==='invited'&&(leader||a.participant_id===me.user_id));
 const rows=scope.map(m=>{
  const hosted=approved.filter(r=>r.owner_id===m.user_id).length;
  const attended=confirmed.filter(a=>a.participant_id===m.user_id).length;
  const assigned=confirmed.filter(a=>a.participant_id===m.user_id&&a.kind==='assigned').length;
  return {id:m.user_id,name:m.display_name,role:m.member_role,hosted,attended,assigned,total:hosted+attended,percent:Math.min(100,Math.round((hosted+attended)/target*100))};
 }).sort((a,b)=>a.name.localeCompare(b.name,'vi'));
 return {leader,from,to,target,rows,registered:relevant.length,pending:relevant.filter(r=>r.status==='pending').length,revision:relevant.filter(r=>r.status==='needs_changes').length,rejected:relevant.filter(r=>r.status==='rejected').length,cancelled:relevant.filter(r=>r.status==='cancelled').length,approved:approved.length,upcoming:approved.filter(r=>r.lesson_date>=today).length,past:approved.filter(r=>r.lesson_date<today).length,confirmed:confirmed.length,invited:invited.length,covered:rows.filter(r=>r.total>=target).length,missingObservers:leader?approved.filter(r=>!confirmed.some(a=>a.registration_id===r.id)).length:null};
}
const button=(label,a,v='',cls='',disabled=false)=>`<button type="button" data-act="${esc(a)}" data-val="${esc(v)}" class="${cls}" ${disabled?'disabled':''}>${esc(label)}</button>`;
const stat=(label,v,desc='')=>`<div class="stat"><small>${esc(label)}</small><strong>${esc(v)}</strong>${desc?`<small class="stat-desc">${esc(desc)}</small>`:''}</div>`;
const priorityText={urgent:'Cần chú ý',action:'Cần xử lý',upcoming:'Sắp tới',info:'Thông tin'};
export function taskView({tasks,source,me,localAccess=false,filter,busy,embedded}){
 const unread=tasks.filter(t=>!t.read).length;
 const shown=tasks.filter(t=>filter==='all'||filter==='new'&&!t.read||filter==='action'&&['urgent','action'].includes(t.priority)||filter==='upcoming'&&(t.priority==='upcoming'||t.kind==='upcoming'));
 return `<div class="section-title"><div><h2>Việc cần làm</h2><p class="muted">Nhắc những việc cần xử lý và lịch dự giờ sắp tới ngay trong Observe.</p></div>${me||localAccess?button('Đánh dấu đã xem tất cả','taskReadAll','','',unread===0):''}</div><div class="workspace-source"><div><b>${source==='cloud'?'Lịch chung trực tuyến':'Dữ liệu dùng thử trên thiết bị'}</b><small>${me?esc(me.display_name):localAccess?'Chưa tải lịch chung · vẫn xem được việc trên thiết bị':'Bạn đang ở chế độ chỉ xem'} · Không gửi email hay thông báo điện thoại.</small></div>${embedded?button(source==='cloud'?'Làm mới lịch chung':'Mở lịch chung','booking-cloud','','',busy):''}</div>${me||localAccess?`<div class="stats task-stats">${stat('Chưa xem',unread)}${stat('Cần xử lý',tasks.filter(t=>['urgent','action'].includes(t.priority)).length)}${stat('Sắp tới 7 ngày',tasks.filter(t=>t.kind==='upcoming').length)}${stat('Tổng việc',tasks.length)}</div><section class="panel tasks-panel"><div class="row between"><h3>Danh sách nhắc việc</h3><small class="muted">Đã xem không có nghĩa đã xử lý.</small></div><div class="task-filters">${[['all','Tất cả'],['new','Chưa xem'],['action','Cần xử lý'],['upcoming','Sắp tới']].map(([k,n])=>button(n,'taskFilter',k,filter===k?'selected':'')).join('')}</div>${shown.length?shown.map(t=>`<article class="task-card ${t.read?'task-seen':''}" data-task-kind="${esc(t.kind)}"><div class="task-marker ${esc(t.priority)}" aria-hidden="true"></div><div class="task-copy"><div class="row task-meta"><span class="task-priority ${esc(t.priority)}">${priorityText[t.priority]}</span>${!t.read?'<span class="task-new">Chưa xem</span>':''}${t.date?`<span>${fmtDate(t.date)}</span>`:''}</div><h4>${esc(t.title)}</h4><p>${esc(t.detail)}</p><div class="row task-actions">${button(t.action==='booking'?'Xem tiết dự giờ':t.action==='session'?'Mở hồ sơ':t.action==='study'?'Mở chuyên đề':'Xem mục tiêu','taskOpen',t.key,'primary')}${button(t.read?'Đánh dấu chưa xem':'Đánh dấu đã xem','taskToggle',t.key)}</div></div></article>`).join(''):`<div class="booking-empty"><h4>${filter==='all'?'Chưa có việc cần làm':'Không có việc phù hợp'}</h4><p>${filter==='all'?'Các đăng ký, lời mời và lịch sắp tới sẽ tự xuất hiện tại đây khi bạn mở Observe.':'Chọn Tất cả để xem các việc khác.'}</p>${button(filter==='all'?'Xem lịch dự giờ':'Xem tất cả',filter==='all'?'tab':'taskFilter',filter==='all'?'registration':'all','')}</div>`}</section>`:'<section class="panel"><p>Chế độ chỉ xem không nhận nhắc việc cá nhân. Hãy dùng tài khoản được cấp quyền hoặc đổi vai trò dùng thử trong Cài đặt.</p></section>'}`;
}
export function reportView({report,source,preset,from,to,target,busy,embedded,me,today}){
 if(!me)return `<div class="section-title"><div><h2>Quản lý tổ</h2><p class="muted">Thống kê kế hoạch dự giờ theo thời gian.</p></div></div><section class="panel"><p>${busy?'Đang tải lịch chung…':'Chưa tải lịch chung hoặc tài khoản chưa được cấp quyền. Kiểm tra kết nối để xem thống kê.'}</p>${embedded?button('Làm mới lịch chung','booking-cloud','','primary',busy):button('Xem lịch dự giờ','tab','registration','primary')}</section>`;
 const r=report,leader=me.member_role==='leader';
 return `<div class="section-title"><div><h2>${leader?'Quản lý tổ':'Kế hoạch dự giờ của tôi'}</h2><p class="muted">${leader?'Theo dõi lịch đã duyệt, phân công và tiến độ lập kế hoạch của tổ.':'Theo dõi tiết bạn dạy và những tiết bạn đã xác nhận dự.'}</p></div><div class="row report-actions">${button('Xuất Excel','teamExport','','primary',!r)}${button('Tải CSV','teamCSV','','',!r)}</div></div><div class="workspace-source"><div><b>${source==='cloud'?'Lịch chung trực tuyến':'Báo cáo dùng thử · dữ liệu trên thiết bị'}</b><small>Chỉ lấy dữ liệu lịch đăng ký bạn được phép xem; không lấy điểm hoặc nhận xét cá nhân của đồng nghiệp.</small></div>${embedded?button(source==='cloud'?'Làm mới lịch chung':'Mở lịch chung','booking-cloud','','',busy):''}</div><section class="panel team-filter"><h3>Thời gian báo cáo</h3><div class="row task-filters">${[['month','Tháng này'],['term1','Học kỳ I'],['term2','Học kỳ II'],['year','Năm học'],['custom','Tùy chọn']].map(([k,n])=>button(n,'teamPeriod',k,preset===k?'selected':'')).join('')}</div><form data-form="team-range" class="form team-range"><label>Từ ngày<input type="date" name="from" value="${esc(from)}" required></label><label>Đến ngày<input type="date" name="to" value="${esc(to)}" required></label><label>Mục tiêu lượt/người<input type="number" name="target" min="1" max="100" value="${esc(target)}" required></label><button class="primary">Áp dụng</button></form><p class="muted form-hint">Học kỳ I: tháng 9–1; học kỳ II: tháng 2–6. Có thể chọn ngày khác nếu lịch trường khác. Mục tiêu chỉ dùng để so sánh lượt dự kiến, không phải chỉ tiêu chính thức.</p></section>${r?`<div class="stats team-stats">${stat('Tiết đã duyệt',r.approved,'Trong kỳ chọn')}${stat('Chờ tổ trưởng duyệt',r.pending)}${stat('Lượt xác nhận dự',r.confirmed,'Chưa xác minh có mặt')}${stat(leader?'Tiết thiếu người xác nhận':'Lời mời chưa trả lời',leader?r.missingObservers:r.invited)}</div><div class="team-summary-grid"><section class="panel"><h3>Tình hình lịch dự giờ</h3><div class="team-bars">${[['Đã duyệt',r.approved,'success'],['Chờ duyệt',r.pending,'warning'],['Cần điều chỉnh',r.revision,'warning'],['Từ chối',r.rejected,'neutral'],['Đã hủy',r.cancelled,'neutral']].map(([n,v,c])=>`<div class="team-bar"><div class="row between"><span>${n}</span><b>${v}</b></div><div class="bar ${c}"><span style="width:${r.registered?100*v/r.registered:0}%"></span></div></div>`).join('')}</div></section><section class="panel"><h3>Tiến độ lập kế hoạch</h3><div class="team-progress"><strong>${r.covered}<small>/${r.rows.length}</small></strong><span>${leader?'Thành viên đạt mục tiêu số lượt dự kiến':'Đạt mục tiêu số lượt dự kiến'}</span></div><div class="bar"><span style="width:${r.rows.length?100*r.covered/r.rows.length:0}%"></span></div><div class="row between team-line"><span>Tiết đã qua ngày dự kiến</span><b>${r.past}</b></div><div class="row between team-line"><span>Tiết hôm nay và sắp tới</span><b>${r.upcoming}</b></div><p class="muted form-hint">Không tính tiết đã qua ngày là tiết đã thực hiện. Cần hồ sơ hoàn tất để xác nhận kết quả thực tế.</p></section></div><section class="panel team-members"><div class="row between"><h3>${leader?'Kế hoạch theo thành viên':'Lượt dự giờ của tôi'}</h3><small class="muted">${fmtDate(from)} – ${fmtDate(to)}</small></div><div class="member-grid">${r.rows.map(m=>`<article class="member-card"><div class="row between"><h4>${esc(m.name)}</h4><span class="status-chip ${m.total>=r.target?'done':'scheduled'}">${m.total>=r.target?'Đạt mục tiêu dự kiến':'Chưa đủ lượt dự kiến'}</span></div><div class="member-numbers"><div><strong>${m.hosted}</strong><small>Tiết đăng ký đã duyệt</small></div><div><strong>${m.attended}</strong><small>Lượt xác nhận dự</small></div><div><strong>${m.assigned}</strong><small>Trong đó được phân công</small></div></div><div class="row between"><small>Tổng lượt dự kiến / mục tiêu</small><b>${m.total}/${r.target}</b></div><div class="bar"><span style="width:${m.percent}%"></span></div></article>`).join('')||'<p class="empty">Chưa có thành viên trong dữ liệu đang xem.</p>'}</div><p class="muted form-hint">Không xếp hạng giáo viên. Báo cáo chỉ tổng hợp kế hoạch; kết quả dự giờ và nội dung nhận xét vẫn nằm trong hồ sơ riêng.</p></section>`:'<div class="notice">Khoảng thời gian không hợp lệ. Chọn lại ngày bắt đầu và kết thúc.</div>'}`;
}
export function reportRows(r){
 if(!r)return [];return [['Báo cáo kế hoạch dự giờ','Từ',r.from,'Đến',r.to],['Tiết đã duyệt',r.approved,'Chờ duyệt',r.pending,'Lượt xác nhận dự (không phải có mặt)',r.confirmed],['Thành viên','Tiết đăng ký đã duyệt','Lượt xác nhận dự','Trong đó phân công','Tổng lượt dự kiến','Mục tiêu','Tiến độ lập kế hoạch (%)'],...r.rows.map(m=>[m.name,m.hosted,m.attended,m.assigned,m.total,r.target,m.percent]),['Lưu ý: số liệu là kế hoạch và xác nhận tham dự, không phải số tiết thực tế đã hoàn tất.']];
}
