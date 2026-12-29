import {STUDENTS,CLASSES,LEVELS,SKILLS,WEEKS,GROUPS,WEIGHTS,COMPONENT_NAMES,STATUS,DECISIONS,TIERS,VALIDATION,mean,round,mastery,percent,summarize,filterStudents,defaultPlan,recommendedTier,readWorkspace,exportRows,exportSessions,validateReview,validatePlan,validateSession,analysisSummary,canonicalScore} from './model.js';
import {hasWorkspaceData} from './cloud.js';

const fmt=n=>Number(n).toLocaleString('vi-VN',{minimumFractionDigits:1,maximumFractionDigits:1});
const ariFmt=n=>Number(n).toLocaleString('vi-VN',{minimumFractionDigits:2,maximumFractionDigits:2});
const count=n=>Number(n).toLocaleString('vi-VN');
const pct=(n,d)=>d?fmt(percent(n,d))+'%':'—';
const delta=n=>(n>=0?'+':'')+fmt(n);
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const e=escape;
const option=(value,label,current)=>'<option value="'+e(value)+'"'+(String(value)===String(current)?' selected':'')+'>'+e(label)+'</option>';
const options=(values,current)=>values.map(v=>option(v,v,current)).join('');
const badge=s=>'<span class="ew-risk ew-risk-'+s.level+'"><i></i>'+LEVELS[s.level]+'</span>';
const alertLabel=s=>s.flag?'<span class="ew-flag">Cần rà soát</span>':'<span class="ew-neutral">Không</span>';
const groupLabel=s=>GROUPS[s.group]||s.group;
const empty=' <p class="ew-empty">Không có hồ sơ phù hợp. Hãy thử thay đổi bộ lọc.</p>';
const numInput=(n)=>Math.max(0,Math.min(100,n));
const progress=(v,kind='')=>'<span class="ew-track '+kind+'"><span style="width:'+numInput(v)+'%"></span></span>';
const metric=(label,value,sub,kind='')=>'<article class="ew-metric '+kind+'"><span>'+label+'</span><strong>'+value+'</strong><small>'+sub+'</small></article>';
const classSummary=rows=>CLASSES.map(cls=>({cls,...summarize(rows.filter(s=>s.cls===cls))})).filter(x=>x.n);

export function mountEarlyWarning(root,{account,storage,cloud}={}) {
  if(!storage){try{storage=globalThis.localStorage}catch{storage={getItem(){throw new Error('Storage unavailable')},setItem(){throw new Error('Storage unavailable')}}}}
  if (!account) throw new Error('Teacher account required');
  const key='brian:early-warning:simulation:v1:'+encodeURIComponent(account);
  const local=readWorkspace(storage,key);
  let workspace=cloud?{reviews:{},plans:{},error:''}:local;
  let revision=0,busy=false,disposed=false,cloudReady=!cloud,syncState=cloud?'Đang kết nối…':'Chỉ lưu trên trình duyệt',cloudDate='',supervision=[],supervisionError='';
  const localAvailable=hasWorkspaceData(local)&&!local.error;
  let state={tab:'overview',grade:'',cls:'',level:'',flag:'',search:'',sort:'risk',page:0,profile:null,reviewFilter:'',planFilter:'',notice:workspace.error,noticeError:Boolean(workspace.error)};
  const PAGE_SIZE=20;
  const selected=()=>filterStudents(STUDENTS,state).filter(s=>(!state.reviewFilter||(workspace.reviews[s.id]?.decision||DECISIONS[0])===state.reviewFilter)&&(!state.planFilter||(workspace.plans[s.id]?.status||'Chưa lập')===state.planFilter));
  const saveWorkspace=async(next)=>{
    if(cloud){
      if(!cloudReady){state.notice='Chưa kết nối được Supabase. Hãy đồng bộ lại trước khi lưu.';state.noticeError=true;return false;}
      try{
        const result=await cloud.save(next,revision);
        if(disposed)return false;
        workspace=result.workspace;revision=result.revision;cloudDate=result.updatedAt;
        syncState='Đã đồng bộ Supabase';state.notice='Đã lưu và đồng bộ trên Supabase.';state.noticeError=false;
        if(cloud.supervisor)refreshSummary();
        return true;
      }catch(err){if(disposed)return false;state.notice=err.message||'Không lưu được trên Supabase.';state.noticeError=true;if(err.code==='conflict'){cloudReady=false;syncState='Có xung đột phiên bản';}return false;}
    }
    try {storage.setItem(key,JSON.stringify({reviews:next.reviews,plans:next.plans}));workspace=next;state.notice='Đã lưu trên trình duyệt này.';state.noticeError=false;return true;}
    catch {state.notice='Không lưu được: hãy kiểm tra dung lượng hoặc quyền lưu trữ trình duyệt.';state.noticeError=true;return false;}
  };
  async function refreshSummary(){
    if(!cloud?.supervisor)return;
    try{const result=await cloud.summary();if(!disposed){supervision=result;supervisionError='';}}
    catch{if(!disposed){supervision=[];supervisionError='Không đọc được thống kê giám sát; hãy đồng bộ lại.';}}
    if(!disposed&&state.tab==='supervision'&&!state.profile)render();
  }
  async function loadCloud(){
    if(!cloud||busy||disposed)return;
    busy=true;cloudReady=false;syncState='Đang đồng bộ…';render();
    try{
      const result=await cloud.load();
      if(disposed)return;
      workspace=result.workspace;revision=result.revision;cloudDate=result.updatedAt;
      cloudReady=true;syncState='Đã kết nối Supabase';
      state.notice=localAvailable&&!revision?'Có dữ liệu mô phỏng lưu trên thiết bị từ phiên bản cũ. Chỉ nhập khi thầy/cô chọn Nhập bản lưu cục bộ.':localAvailable&&revision?'Bản đám mây là bản đang dùng; bản lưu cục bộ cũ vẫn được giữ riêng.':'Đã đọc bản lưu đám mây.';
      state.noticeError=false;
    }catch(err){if(!disposed){syncState='Chưa kết nối';state.notice=err.message||'Không đọc được Supabase.';state.noticeError=true;}}
    finally{busy=false;if(!disposed){render();if(cloudReady)refreshSummary();}}
  }
  function syncBar(){
    return '<div class="ew-sync-bar"><span><strong>'+e(syncState)+'</strong>'+ (cloudDate?' · '+e(new Date(cloudDate).toLocaleString('vi-VN')):'')+'</span><div>'+
      (cloud?'<button type="button" class="ew-btn ew-ghost" data-action="sync" '+(busy?'disabled':'')+'>Đồng bộ lại</button>':'')+
      (cloud&&cloudReady&&revision===0&&localAvailable?'<button type="button" class="ew-btn ew-secondary" data-action="import-local">Nhập bản lưu cục bộ</button>':'')+'</div></div>';
  }
  const renderFilters=()=>'<div class="ew-filters" aria-label="Bộ lọc hồ sơ">'+
    '<label>Khối<select data-filter="grade">'+option('','Tất cả khối',state.grade)+['10','11'].map(v=>option(v,'Khối '+v,state.grade)).join('')+'</select></label>'+
    '<label>Lớp<select data-filter="cls">'+option('','Tất cả lớp',state.cls)+CLASSES.filter(c=>!state.grade||c.startsWith(state.grade+'.')).map(v=>option(v,v,state.cls)).join('')+'</select></label>'+
    '<label>Mức ARI<select data-filter="level">'+option('','Tất cả mức',state.level)+LEVELS.map((v,i)=>option(i,v,state.level)).join('')+'</select></label>'+
    '<label>Cảnh báo<select data-filter="flag">'+option('','Tất cả',state.flag)+option('yes','Cần rà soát',state.flag)+option('no','Không cảnh báo',state.flag)+'</select></label>'+
    '<label>Rà soát<select data-filter="reviewFilter">'+option('','Tất cả',state.reviewFilter)+options(DECISIONS,state.reviewFilter)+'</select></label>'+
    '<label>Kế hoạch<select data-filter="planFilter">'+option('','Tất cả',state.planFilter)+options(['Chưa lập',...STATUS],state.planFilter)+'</select></label>'+
    '<label class="ew-search" data-bes-keep-search="true">Tìm hồ sơ<input type="search" data-filter="search" placeholder="Mã PILOT hoặc lớp" value="'+e(state.search)+'"></label><button type="button" class="ew-btn ew-ghost" data-action="reset">Đặt lại</button></div>';
  function metrics(rows) {
    const m=summarize(rows);
    return '<div class="ew-metrics">'+metric('Hồ sơ trong phạm vi',count(m.n),count(new Set(rows.map(s=>s.cls)).size)+' lớp · dữ liệu PILOT')+
      metric('Cảnh báo đầu vào',count(m.flagged),pct(m.flagged,m.n)+' cần giáo viên rà soát','ew-warm')+
      metric('Đạt chuẩn nội bộ tuần 8',pct(m.after,m.n),count(m.before)+' → '+count(m.after)+' hồ sơ đạt ngưỡng','ew-green')+
      metric('Mức ARI rất cao',count(m.levels[3]),'ARI ≥ 50','ew-red')+'</div>';
  }
  function overview(rows) {
    if (!rows.length)return empty;
    const m=summarize(rows), classes=classSummary(rows);
    return '<div class="ew-dashboard-grid">'+
      '<article class="ew-panel ew-panel-risk"><div class="ew-panel-head"><div><h2>Phân bố nguy cơ</h2><p>Điểm ARI đầu vào</p></div><strong>'+count(m.flagged)+' <small>cảnh báo</small></strong></div>'+
      '<div class="ew-stacked" aria-label="Phân bố các mức ARI">'+m.levels.map((n,i)=>'<span class="ew-segment ew-segment-'+i+'" style="flex:'+n+'" title="'+LEVELS[i]+': '+n+'"></span>').join('')+'</div>'+
      '<div class="ew-risk-grid">'+LEVELS.map((v,i)=>'<button type="button" data-action="risk" data-value="'+i+'" class="ew-risk-card"><span class="ew-risk ew-risk-'+i+'"><i></i>'+v+'</span><strong>'+m.levels[i]+'</strong><small>'+pct(m.levels[i],m.n)+'</small></button>').join('')+'</div>'+
      '<p class="ew-footnote">Cảnh báo = ARI ≥ 35 hoặc một trong 4 kỹ năng nghe, nói, đọc, viết dưới 40.</p><button type="button" data-action="alerts" class="ew-btn ew-primary">Rà soát hồ sơ →</button></article>'+
      '<article class="ew-panel"><div class="ew-panel-head"><div><h2>Tiến bộ trong 8 tuần</h2><p>Điểm trung bình 5 thành tố / 100</p></div><strong class="ew-gain">'+delta(m.post-m.pre)+' <small>điểm</small></strong></div>'+
      '<div class="ew-week-chart" aria-label="Điểm trung bình các tuần">'+m.progress.map((v,i)=>'<div class="ew-week-column"><strong>'+fmt(v.mean)+'</strong><div class="ew-week-bar"><span style="height:'+numInput(v.mean)+'%"></span></div><span>Tuần '+WEEKS[i]+'</span><small>'+pct(v.mastered,m.n)+' đạt</small></div>').join('')+'</div>'+
      '<p class="ew-footnote">Kết quả mô phỏng; không phải kết quả thực nghiệm tại trường.</p></article>'+
      '<article class="ew-panel"><div class="ew-panel-head"><div><h2>Năng lực tiếng Anh</h2><p>Tuần 0 và tuần 8 · thang 100</p></div><span class="ew-legend"><i></i> Đầu vào <i></i> Tuần 8</span></div><div class="ew-skill-list">'+m.skills.map((x,i)=>'<div class="ew-skill"><div><b>'+SKILLS[i]+'</b><span>'+fmt(x.pre)+' → '+fmt(x.post)+'</span></div>'+progress(x.pre,'ew-before')+progress(x.post,'ew-after')+'</div>').join('')+'</div></article>'+
      '<article class="ew-panel"><div class="ew-panel-head"><div><h2>Theo lớp</h2><p>Tỷ lệ cảnh báo đầu vào</p></div><span>'+classes.length+' lớp</span></div><div class="ew-class-list">'+classes.map(x=>'<button type="button" data-action="class" data-value="'+e(x.cls)+'" class="ew-class-row"><b>'+e(x.cls)+'</b>'+progress(percent(x.flagged,x.n))+'<span>'+x.flagged+'/'+x.n+'</span><span>'+pct(x.flagged,x.n)+'</span></button>').join('')+'</div></article>'+
      '</div>';
  }
  function table(rows,plansOnly=false){
    if(plansOnly)rows=rows.filter(s=>workspace.plans[s.id]);
    const pages=Math.max(1,Math.ceil(rows.length/PAGE_SIZE));
    state.page=Math.min(state.page,pages-1);
    const visible=rows.slice(state.page*PAGE_SIZE,(state.page+1)*PAGE_SIZE);
    return '<article class="ew-panel ew-table-panel"><div class="ew-panel-head"><div><h2>'+ (plansOnly?'Kế hoạch can thiệp':'Danh sách hồ sơ')+'</h2><p>'+count(rows.length)+' hồ sơ '+(plansOnly?'đã lập kế hoạch':'trong bộ lọc')+'</p></div>'+
      '<label class="ew-sort">Sắp xếp <select data-filter="sort">'+option('risk','ARI giảm dần',state.sort)+option('id','Mã học sinh',state.sort)+option('class','Lớp',state.sort)+option('gain','Tiến bộ',state.sort)+'</select></label></div>'+
      (!rows.length?(plansOnly?'<p class="ew-empty">Chưa có kế hoạch trong phạm vi này. Mở hồ sơ ở tab Cảnh báo & hồ sơ để lập kế hoạch.</p>':empty):
      '<div class="ew-table-scroll" tabindex="0" aria-label="Danh sách hồ sơ mô phỏng"><table><thead><tr><th>Mã / Lớp</th><th>ARI</th><th>Mức nguy cơ</th><th>Cảnh báo</th><th>Tuần 0 → 8</th><th>Rà soát</th><th>Kế hoạch</th><th><span class="ew-sr">Mở hồ sơ</span></th></tr></thead><tbody>'+
      visible.map(s=>'<tr><td><b>'+e(s.id)+'</b><small>'+e(s.cls)+'</small></td><td class="ew-ari">'+ariFmt(s.ari)+'</td><td>'+badge(s)+'</td><td>'+alertLabel(s)+'</td><td>'+fmt(s.pre)+' → '+fmt(s.post)+'<small class="ew-gain">'+delta(s.post-s.pre)+'</small></td><td>'+e(workspace.reviews[s.id]?.decision||DECISIONS[0])+'</td><td>'+e(workspace.plans[s.id]?.status||'Chưa lập')+'</td><td><button type="button" class="ew-btn ew-ghost ew-open" data-action="open" data-value="'+e(s.id)+'">Mở →</button></td></tr>').join('')+
      '</tbody></table></div><div class="ew-pagination"><span>'+ (rows.length?state.page*PAGE_SIZE+1:0)+'–'+Math.min((state.page+1)*PAGE_SIZE,rows.length)+' / '+rows.length+'</span><div><button class="ew-btn ew-ghost" data-action="prev" '+(!state.page?'disabled':'')+'>Trước</button><span>'+ (state.page+1)+' / '+pages+'</span><button class="ew-btn ew-ghost" data-action="next" '+(state.page+1>=pages?'disabled':'')+'>Sau</button></div></div>')+'</article>';
  }
  function planSummary(rows){
    const plans=rows.map(s=>workspace.plans[s.id]).filter(Boolean);
    return '<div class="ew-plan-summary" aria-label="Tổng hợp can thiệp">'+metric('Đã lập kế hoạch',count(plans.length),'trong phạm vi bộ lọc')+metric('Đang can thiệp',count(plans.filter(p=>p.status===STATUS[1]).length),'kế hoạch đang thực hiện','ew-warm')+metric('Hoàn thành',count(plans.filter(p=>p.status===STATUS[3]).length),'trạng thái do giáo viên xác nhận','ew-green')+metric('Buổi hỗ trợ',count(plans.reduce((n,p)=>n+p.sessions.length,0)),'nhật ký trên trình duyệt')+'</div>';
  }
  function methodology(){
    const v=VALIDATION;
    const measures=Object.entries({ 'Mô hình ARI':v.ari,'Chỉ điểm kiểm tra':v.score }).map(([label,x])=>'<tr><th>'+label+'</th><td>'+x.TP+'</td><td>'+x.FN+'</td><td>'+x.FP+'</td><td>'+x.TN+'</td><td>'+pct(x.TP,x.TP+x.FN)+'</td><td>'+pct(x.TN,x.TN+x.FP)+'</td></tr>').join('');
    return '<div class="ew-dashboard-grid"><article class="ew-panel"><h2>Cách tính ARI</h2><p class="ew-footnote">Điểm nguy cơ 0–100. Mức thấp &lt; 25; theo dõi 25–&lt;35; cao 35–&lt;50; rất cao ≥ 50.</p><div class="ew-method-list">'+COMPONENT_NAMES.map((name,i)=>'<div><b>R'+(i+1)+' · '+name+'</b><strong>'+Math.round(WEIGHTS[i]*100)+'%</strong></div>').join('')+'</div><p class="ew-footnote">R1 = 100 − trung bình 3 bài kiểm tra; R2 = 100 − trung bình 5 thành tố đầu vào; R3 = giới hạn 50 − 5 × (T3 − T1) trong 0–100; R4 = 100 − tỷ lệ hoàn thành; R5 = 100 − (0,6 × chuyên cần + 0,4 × tham gia, làm tròn 1 chữ số). ARI là tổng có trọng số, làm tròn 2 chữ số. Hiển thị điểm gốc CSV (sai khác làm tròn tối đa 0,01 khi tính lại).</p></article>'+
      '<article class="ew-panel"><h2>Chuẩn năng lực nội bộ</h2><p>Trung bình 5 thành tố ≥ 60/100 và từng kỹ năng nghe, nói, đọc, viết ≥ 50/100.</p><p class="ew-footnote">Đây là ngưỡng vận hành của mô hình sáng kiến, không phải chuẩn chính thức của Bộ GD&amp;ĐT. Cảnh báo là gợi ý để rà soát; không tự động xếp loại, kỷ luật hoặc thông báo học sinh.</p><h2>Quy trình can thiệp</h2><ol class="ew-method-steps"><li>Phát hiện tín hiệu</li><li>Giáo viên đối chiếu và ghi lý do</li><li>Lập kế hoạch mục tiêu / chuyên sâu</li><li>Ghi nhật ký, tái kiểm tra và rà soát</li></ol></article>'+
      '<article class="ew-panel ew-wide"><h2>Đánh giá mô hình · kịch bản VAL</h2><p class="ew-footnote">Bộ kiểm định độc lập mô phỏng 458 hồ sơ (không cộng vào 458 hồ sơ PILOT), với 200 trường hợp hụt chuẩn tương lai giả định. Không phải bằng chứng về hiệu quả thực tế.</p><div class="ew-table-scroll" tabindex="0"><table><thead><tr><th>Phương pháp</th><th>TP</th><th>FN</th><th>FP</th><th>TN</th><th>Độ nhạy</th><th>Độ đặc hiệu</th></tr></thead><tbody>'+measures+'</tbody></table></div><p class="ew-footnote">ARI phát hiện nhiều hơn trong kịch bản kiểm định (83% so với 75%), đồng thời tăng cảnh báo dương tính giả. Cần hiệu chỉnh bằng dữ liệu thực tế được phê duyệt trước khi vận hành thật.</p></article></div>';
  }
  function analytics(rows){
    if(!rows.length)return empty;
    const a=analysisSummary(rows),t=a.transition;
    const trans=[['Chưa đạt → Chưa đạt',t[0]],['Chưa đạt → Đạt',t[1]],['Đạt → Chưa đạt',t[2]],['Đạt → Đạt',t[3]]];
    const groupRows=a.groups.map(g=>'<tr><th>'+e(g.label)+'</th><td>'+g.n+'</td><td>'+fmt(g.pre)+'</td><td>'+fmt(g.post)+'</td><td>'+delta(g.gain)+'</td><td>'+pct(g.before,g.n)+' → '+pct(g.after,g.n)+'</td><td>'+g.attended+'/'+g.planned+'</td></tr>').join('');
    return '<div class="ew-dashboard-grid"><article class="ew-panel"><div class="ew-panel-head"><div><h2>Chuyển trạng thái chuẩn nội bộ</h2><p>Tuần 0 → tuần 8</p></div></div><div class="ew-skill-list">'+trans.map(([label,n])=>'<div class="ew-skill"><div><b>'+label+'</b><span>'+n+' · '+pct(n,a.n)+'</span></div>'+progress(percent(n,a.n),'ew-after')+'</div>').join('')+'</div></article>'+
      '<article class="ew-panel"><h2>Thay đổi tỷ lệ đạt</h2><div class="ew-week-chart" aria-label="Tỷ lệ đạt các tuần">'+a.progress.map((v,i)=>'<div class="ew-week-column"><strong>'+pct(v.mastered,a.n)+'</strong><div class="ew-week-bar"><span style="height:'+percent(v.mastered,a.n)+'%"></span></div><span>Tuần '+WEEKS[i]+'</span><small>'+v.mastered+'/'+a.n+'</small></div>').join('')+'</div><p class="ew-footnote">Chênh lệch '+delta(percent(a.after,a.n)-percent(a.before,a.n))+' điểm phần trăm.</p></article>'+
      '<article class="ew-panel ew-wide"><h2>So sánh theo nhóm kịch bản</h2><p class="ew-footnote">Thống kê mô tả các nhóm được sinh trong PILOT; không phải so sánh ngẫu nhiên hoặc bằng chứng tác động nhân quả. Kết quả tuần 8 cố định, độc lập với kế hoạch ghi trên Brian.</p><div class="ew-table-scroll" tabindex="0"><table><thead><tr><th>Nhóm mô phỏng</th><th>n</th><th>Đầu vào</th><th>Tuần 8</th><th>Chênh</th><th>Tỷ lệ đạt</th><th>Dự / kế hoạch mô phỏng</th></tr></thead><tbody>'+groupRows+'</tbody></table></div></article></div>';
  }
  function supervisionPanel(){
    if(!cloud?.supervisor)return empty;
    const totals=supervision.reduce((a,r)=>{for(const k of ['reviewed','confirmed','planned','active','completed','sessions'])a[k]+=(Number(r[k])||0);return a;},{reviewed:0,confirmed:0,planned:0,active:0,completed:0,sessions:0});
    return '<article class="ew-panel ew-wide"><h2>Giám sát can thiệp mô phỏng</h2><p class="ew-footnote">'+(cloud.role==='admin'?'Quản trị viên: tổng hợp tất cả tài khoản có bản lưu.':'Tổ trưởng: tổng hợp tài khoản của bản thân và giáo viên thuộc tổ đã được phân công trên Brian.')+' Không hiển thị mã học sinh, nội dung hoặc tên giáo viên khác. Một giáo viên có thể thao tác cùng mã PILOT; các tổng dưới đây tính lượt hồ sơ theo tài khoản, không phải số học sinh duy nhất.</p>'+
      (supervisionError?'<p class="ew-notice ew-error">'+e(supervisionError)+'</p>':'<div class="ew-plan-summary">'+metric('Tài khoản có bản lưu',count(supervision.length),'Phạm vi được cấp quyền')+metric('Đã rà soát',count(totals.reviewed),count(totals.confirmed)+' lượt xác nhận hỗ trợ')+metric('Kế hoạch',count(totals.planned),count(totals.active)+' đang can thiệp · '+count(totals.completed)+' hoàn thành')+metric('Buổi hỗ trợ',count(totals.sessions),'Lượt nhật ký đã đồng bộ')+'</div>')+'</article>';
  }
  function render({restoreSearch=false,focusFilter='',focusAction='',focusValue=''}={}){
    const rows=selected(), countPlans=rows.filter(s=>workspace.plans[s.id]).length;
    const searchCursor=restoreSearch?root.querySelector('[data-filter="search"]')?.selectionStart:null;
    root.innerHTML='<section class="ew-shell"><div class="ew-title-row"><div><div class="ew-context"><span class="ew-sim"><i></i> MÔ PHỎNG</span><span>BRIAN · ENGLISH LEARNING ANALYTICS</span></div><h1>Cảnh báo sớm<br> <span>&amp; Can thiệp học tập</span></h1><p>458 hồ sơ ẩn danh · 18 lớp · Khối 10–11 · Pétrus Ký</p></div><div class="ew-heading-actions"><button type="button" data-action="export" class="ew-btn ew-secondary">Xuất hồ sơ CSV ↓</button><button type="button" data-action="export-sessions" class="ew-btn ew-secondary">Xuất nhật ký ↓</button><button type="button" data-action="export-xlsx" class="ew-btn ew-secondary">Excel</button><button type="button" data-action="export-docx" class="ew-btn ew-secondary">Word</button><button type="button" data-action="print" class="ew-btn ew-secondary">In / PDF</button><a class="ew-btn ew-ghost" href="#/apps">← Ứng dụng</a></div></div>'+
      '<div class="ew-simulation-note"><span>Chế độ mô phỏng</span> Không kết nối hồ sơ học sinh thật. '+(cloud?'Bản lưu mô phỏng riêng theo tài khoản; Supabase chỉ đồng bộ dữ liệu thao tác.':'Rà soát và kế hoạch lưu trên trình duyệt theo tài khoản.')+' Không nhập tên hoặc thông tin nhận dạng.</div>'+syncBar()+
      '<nav class="ew-tabs" aria-label="Phân hệ">'+[['overview','Tổng quan'],['records','Cảnh báo & hồ sơ'],['plans','Can thiệp ('+countPlans+')'],['analytics','Phân tích'],['method','Phương pháp'],...(cloud?.supervisor?[['supervision','Giám sát']]:[])].map(([id,label])=>'<button type="button" data-action="tab" data-value="'+id+'" '+(state.tab===id?'aria-current="page" class="ew-tab-active"':'')+'>'+e(label)+'</button>').join('')+'</nav>'+
      (state.tab==='method'?methodology():state.tab==='supervision'?supervisionPanel():renderFilters()+metrics(rows)+(state.tab==='plans'?planSummary(rows):'')+(state.tab==='overview'?overview(rows):state.tab==='analytics'?analytics(rows):table(rows,state.tab==='plans')))+
      '<p class="ew-notice" role="status" aria-live="polite">'+e(state.notice||'')+'</p><dialog class="ew-dialog" aria-labelledby="ew-profile-title"></dialog></section>';
    root.querySelector('.ew-notice')?.classList.toggle('ew-error',state.noticeError);
    if(restoreSearch){const el=root.querySelector('[data-filter="search"]');el?.focus();if(searchCursor!==null)try{el?.setSelectionRange(searchCursor,searchCursor)}catch{}}
    else if(focusFilter)root.querySelector('[data-filter="'+focusFilter+'"]')?.focus();
    else if(focusAction){const next=[...root.querySelectorAll('[data-action]')].find(el=>el.dataset.action===focusAction&&(!focusValue||el.dataset.value===focusValue));(next||root.querySelector('.ew-tab-active'))?.focus();}
  }
  let opener=null;
  function showProfile(id){
    const s=STUDENTS.find(x=>x.id===id);if(!s)return;
    state.profile=id;
    const review=workspace.reviews[id]||{decision:DECISIONS[0],reason:''},plan=workspace.plans[id]||defaultPlan(s);
    const dialog=root.querySelector('dialog');
    dialog.innerHTML='<div class="ew-dialog-head"><div><div class="ew-context"><span class="ew-sim">MÔ PHỎNG</span><span>LỚP '+e(s.cls)+'</span></div><h2 id="ew-profile-title">'+e(s.id)+'</h2><div>'+badge(s)+' · ARI <strong>'+ariFmt(s.ari)+'</strong> · '+(s.flag?'Cần rà soát':'Không cảnh báo')+'</div><p class="ew-dialog-notice" role="status" aria-live="polite"></p></div><button type="button" class="ew-btn ew-ghost ew-close" data-action="close" aria-label="Đóng hồ sơ">✕</button></div>'+
      '<div class="ew-dialog-body"><div class="ew-profile-summary">'+metric('Điểm đầu vào',fmt(s.pre),s.before?'Đạt ngưỡng nội bộ':'Chưa đạt ngưỡng nội bộ')+metric('Điểm tuần 8',fmt(s.post),s.after?'Đạt ngưỡng nội bộ':'Chưa đạt ngưỡng nội bộ','ew-green')+metric('Tiến bộ',delta(s.post-s.pre),'điểm / 100')+'</div>'+
      '<section class="ew-profile-section"><h3>Căn cứ cảnh báo</h3><p>'+e(s.ari>=35?'ARI ≥ 35.':'ARI dưới 35.')+' '+e(s.skillFlag?'Có kỹ năng nghe/nói/đọc/viết dưới 40.':'Không có kỹ năng nghe/nói/đọc/viết dưới 40.')+'</p><div class="ew-input-grid">'+['T1','T2','T3','Hoàn thành','Chuyên cần','Tham gia'].map((label,i)=>'<div><small>'+label+'</small><b>'+fmt(s.inputs[i])+'</b></div>').join('')+'</div><div class="ew-method-list">'+s.components.map((x,i)=>'<div><b>R'+(i+1)+' · '+COMPONENT_NAMES[i]+'</b><span>'+fmt(x)+' × '+Math.round(WEIGHTS[i]*100)+'%</span><strong>'+fmt(x*WEIGHTS[i])+'</strong></div>').join('')+'</div></section>'+
      '<section class="ew-profile-section"><h3>Tiến độ và kỹ năng mô phỏng</h3><div class="ew-table-scroll" tabindex="0"><table><thead><tr><th>Thành tố</th>'+WEEKS.map(w=>'<th>T'+w+'</th>').join('')+'</tr></thead><tbody>'+SKILLS.map((name,i)=>'<tr><th>'+name+'</th>'+s.skills.map(k=>'<td>'+fmt(k[i])+'</td>').join('')+'</tr>').join('')+'<tr><th>Trung bình</th>'+s.skills.map(k=>'<td>'+fmt(mean(k))+'</td>').join('')+'</tr><tr><th>Đạt ngưỡng</th>'+s.skills.map(k=>'<td>'+(mastery(k)?'Có':'Chưa')+'</td>').join('')+'</tr></tbody></table></div><p class="ew-footnote">Nhóm kịch bản: '+e(groupLabel(s))+' · Buổi tham dự mô phỏng: '+s.attended+'/'+s.planned+'. Kế hoạch tạo trên Brian bên dưới độc lập với kết quả này.</p></section>'+
      '<section class="ew-profile-section"><h3>1. Giáo viên rà soát</h3><form data-form="review"><div class="ew-form-grid"><label>Quyết định<select name="decision">'+options(DECISIONS,review.decision)+'</select></label><label class="ew-form-full">Lý do / căn cứ <textarea name="reason" required maxlength="1000" rows="2" placeholder="Ghi căn cứ rà soát mô phỏng">'+e(review.reason)+'</textarea></label></div><button class="ew-btn ew-primary" type="submit">Lưu rà soát</button></form></section>'+
      '<section class="ew-profile-section"><h3>2. Kế hoạch can thiệp</h3><p class="ew-footnote">Gợi ý: '+recommendedTier(s)+' · '+e(defaultPlan(s).skill)+'; giáo viên điều chỉnh theo kết quả rà soát.</p><form data-form="plan"><div class="ew-form-grid"><label>Tầng hỗ trợ<select name="tier">'+options(TIERS,plan.tier)+'</select></label><label>Kỹ năng ưu tiên<select name="skill">'+options(SKILLS,plan.skill)+'</select></label><label class="ew-form-full">Mục tiêu định lượng<textarea name="objective" required rows="2" maxlength="1000" placeholder="Ví dụ: Nghe đạt 50/100 sau 4 tuần">'+e(plan.objective)+'</textarea></label><label>Ngày rà soát<input name="reviewDate" required type="date" value="'+e(plan.reviewDate)+'"></label><label>Trạng thái<select name="status">'+options(STATUS,plan.status)+'</select></label><label class="ew-form-full">Hoạt động / điều chỉnh<textarea name="notes" rows="2" maxlength="2000">'+e(plan.notes)+'</textarea></label></div><button type="submit" class="ew-btn ew-primary">Lưu kế hoạch</button></form></section>'+
      '<section class="ew-profile-section"><h3>3. Nhật ký buổi hỗ trợ</h3>'+(!workspace.plans[id]?'<p class="ew-footnote">Lưu kế hoạch trước khi ghi nhật ký.</p>':'<form data-form="session"><div class="ew-form-grid"><label>Ngày hỗ trợ<input name="date" type="date" required></label><label>Kết quả điểm (0–100, không bắt buộc)<input name="score" type="number" min="0" max="100" step="0.1"></label><label class="ew-form-full">Hoạt động và phản hồi<textarea name="note" rows="2" maxlength="1000" required></textarea></label></div><button class="ew-btn ew-primary" type="submit">Thêm buổi</button></form>')+
      (Array.isArray(plan.sessions)&&plan.sessions.length?'<ul class="ew-sessions">'+plan.sessions.map((x,i)=>'<li><b>'+e(x.date)+'</b><span>'+e(x.note)+'</span><small>'+ (x.score!==''?e(x.score)+'/100':'Không nhập điểm')+' · Buổi '+(i+1)+'</small></li>').join('')+'</ul>':'<p class="ew-footnote">Chưa có nhật ký trên Brian.</p>')+'</section></div>';
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('.ew-dialog-notice').textContent=state.notice||'';dialog.querySelector('.ew-dialog-notice').classList.toggle('ew-error',state.noticeError);
  }
  function closeProfile(){
    const dialog=root.querySelector('dialog');
    if(dialog?.open)dialog.close();
    state.profile=null;
    const id=opener?.dataset.value;render();
    if(id)root.querySelector('[data-action="open"][data-value="'+id+'"]')?.focus();
    opener=null;
  }
  async function click(ev){
    const target=ev.target.closest('[data-action]');if(!target||!root.contains(target))return;
    const {action,value}=target.dataset;
    if(busy)return;
    if(state.tab==='supervision'&&['export','export-sessions','export-xlsx','export-docx','print'].includes(action)){state.notice='Vui lòng chọn Tổng quan hoặc Cảnh báo & hồ sơ để xuất báo cáo của tài khoản mình.';state.noticeError=false;render();return;}
    if(action==='sync'){loadCloud();return;}
    if(action==='import-local'){
      if(!cloud||!cloudReady||revision!==0||!localAvailable)return;
      busy=true;render();
      await saveWorkspace(local);
      busy=false;if(!disposed)render();return;
    }
    if(action==='open'){opener=target;showProfile(value);return;}
    if(action==='close'){closeProfile();return;}
    if(['export-xlsx','export-docx','print'].includes(action)){
      const rows=state.tab==='plans'?selected().filter(s=>workspace.plans[s.id]):selected();
      busy=true;
      try{const {downloadReport}=await import('./report.js');await downloadReport(action,rows,workspace,root);state.notice=action==='print'?'Đã mở báo cáo in; chọn Lưu dưới dạng PDF.':'Đã tạo báo cáo mô phỏng.';state.noticeError=false;}
      catch{state.notice='Không tạo được báo cáo; thử lại hoặc sử dụng CSV.';state.noticeError=true;}
      busy=false;if(!disposed)render({focusAction:action});return;
    }
    if(action==='export'||action==='export-sessions'){
      const rows=state.tab==='plans'?selected().filter(s=>workspace.plans[s.id]):selected();
      const url=URL.createObjectURL(new Blob([action==='export-sessions'?exportSessions(rows,workspace):exportRows(rows,workspace)],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download=action==='export-sessions'?'Brian_Nhat_ky_can_thiep_MO_PHONG.csv':'Brian_Canh_bao_som_MO_PHONG.csv';root.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);state.notice='Đã tạo báo cáo CSV mô phỏng.';state.noticeError=false;render({focusAction:action});return;
    }
    if(action==='tab'){state.tab=value;state.page=0;}
    if(action==='reset'){Object.assign(state,{grade:'',cls:'',level:'',flag:'',search:'',sort:'risk',reviewFilter:'',planFilter:'',page:0});}
    if(action==='risk'){state.level=value;state.tab='records';state.page=0;}
    if(action==='class'){state.cls=value;state.tab='records';state.page=0;}
    if(action==='alerts'){state.flag='yes';state.tab='records';state.page=0;}
    if(action==='prev')state.page=Math.max(0,state.page-1);
    if(action==='next')state.page++;
    render({focusAction:action,focusValue:value});
  }
  function filter(ev) {
    const field=ev.target.dataset.filter;if(!field||busy)return;
    if(ev.type==='input'&&(field!=='search'||ev.isComposing))return;
    if(ev.type==='change'&&field==='search')return;
    state[field]=ev.target.value;state.page=0;
    if(field==='grade'&&state.grade&&state.cls&&!state.cls.startsWith(state.grade+'.'))state.cls='';
    render({restoreSearch:field==='search',focusFilter:field});
  }
  async function submit(ev){
    const kind=ev.target.dataset.form;if(!kind||!state.profile)return;
    ev.preventDefault();if(busy)return;
    const id=state.profile, f=Object.fromEntries(new FormData(ev.target));
    const latest=cloud?workspace:readWorkspace(storage,key);
    const next={reviews:{...latest.reviews},plans:{...latest.plans},error:''};
    const invalid=message=>{state.notice=message;state.noticeError=true;const notice=root.querySelector('.ew-dialog-notice');if(notice){notice.textContent=message;notice.classList.add('ew-error');}};
    if(latest.error&&!Object.keys(latest.reviews).length&&!Object.keys(latest.plans).length&&Object.keys(workspace.reviews).length+Object.keys(workspace.plans).length>0){invalid('Không đọc được bản lưu mới nhất; tải lại trang trước khi tiếp tục.');return;}
    if(kind==='review'){
      if(!validateReview(f)){invalid('Vui lòng chọn quyết định và nhập lý do hợp lệ (không chỉ khoảng trắng).');return;}next.reviews[id]={decision:f.decision,reason:f.reason.trim(),updatedAt:new Date().toISOString()};
    }
    if(kind==='plan'){
      if(!validatePlan(f)){invalid('Vui lòng nhập mục tiêu, ngày rà soát và thông tin kế hoạch hợp lệ.');return;}
      next.plans[id]={...f,objective:f.objective.trim(),sessions:next.plans[id]?.sessions||[],updatedAt:new Date().toISOString()};
    }
    if(kind==='session'){
      if(!next.plans[id]||!validateSession(f)){invalid('Vui lòng lưu kế hoạch, nhập ngày, hoạt động và điểm hợp lệ.');return;}
      next.plans[id]={...next.plans[id],sessions:[...(next.plans[id].sessions||[]),{date:f.date,score:canonicalScore(f.score),note:f.note.trim()}],updatedAt:new Date().toISOString()};
    }
    if(!cloudReady){invalid('Chưa có bản lưu đồng bộ hoặc có xung đột. Đóng hồ sơ và chọn Đồng bộ lại trước khi lưu.');return;}
    busy=true;const controls=[...root.querySelectorAll('dialog input,dialog select,dialog textarea,dialog button')];controls.forEach(el=>el.disabled=true);
    const saved=await saveWorkspace(next);
    busy=false;controls.forEach(el=>el.disabled=false);if(disposed)return;
    if(saved){
      const body=root.querySelector('.ew-dialog-body'), scroll=body?.scrollTop||0;
      // Preserve other unsaved forms: update only the submitting section's content on session changes.
      if(kind==='review'||kind==='plan'){
        if(kind==='plan'&&!root.querySelector('[data-form="session"]')){
          // Enable session entry without discarding unsubmitted review text.
          const reviewForm=root.querySelector('[data-form="review"]'), draft=reviewForm?Object.fromEntries(new FormData(reviewForm)):null;
          showProfile(id);
          if(draft){const r=root.querySelector('[data-form="review"]');r.elements.decision.value=draft.decision;r.elements.reason.value=draft.reason;}
          root.querySelector('.ew-dialog-body').scrollTop=scroll;
        }
      }else{
        // Preserve unsaved edits in the review and plan while refreshing session history.
        const current={};for(const name of ['review','plan']){const form=root.querySelector('[data-form="'+name+'"]');if(form)current[name]=Object.fromEntries(new FormData(form));}
        showProfile(id);
        for(const [name,fields] of Object.entries(current)){const form=root.querySelector('[data-form="'+name+'"]');for(const [k,v] of Object.entries(fields))if(form.elements[k])form.elements[k].value=v;}
        root.querySelector('.ew-dialog-body').scrollTop=scroll;
      }
    }
    const notice=root.querySelector('.ew-dialog-notice');if(notice){notice.textContent=state.notice;notice.classList.toggle('ew-error',state.noticeError);}
  }
  function compositionEnd(ev){if(ev.target.dataset.filter==='search')filter({target:ev.target,type:'input',isComposing:false});}
  function cancel(ev){if(ev.target.matches('.ew-dialog')){ev.preventDefault();if(!busy)closeProfile();}}
  root.addEventListener('click',click);root.addEventListener('change',filter);root.addEventListener('input',filter);root.addEventListener('submit',submit);root.addEventListener('cancel',cancel,true);root.addEventListener('compositionend',compositionEnd);
  render();if(cloud)loadCloud();
  return ()=>{disposed=true;root.removeEventListener('click',click);root.removeEventListener('change',filter);root.removeEventListener('input',filter);root.removeEventListener('submit',submit);root.removeEventListener('cancel',cancel,true);root.removeEventListener('compositionend',compositionEnd);root.replaceChildren();};
}
