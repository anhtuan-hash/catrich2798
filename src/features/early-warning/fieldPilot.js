// Dedicated preparatory workspace: no simulated or real learner data are read, imported or stored.
export const CONFIG_TABLE='bes_early_warning_real_setup';
export const SCOPE=Object.freeze([
 ['10.1',26],['10.2',26],['10.3',26],['10.4',25],['10.5',25],['10.6',27],['10.7',26],['10.8',26],['10.9',27],['10.10',28],['10.11',28],['10.12',25],
 ['11.1',27],['11.2',27],['11.3',27],['11.4',27],['11.5',17],['11.6',18]
].map(Object.freeze));
const CODES=new Set(SCOPE.map(([c])=>c));
const STAFF=['teacher','department_head','admin'];
const blank = () => ({t0_date:null,approved_headcounts:{},revision:0,mode:'PREPARATION_LOCKED'});
export function isDate(v){
 if(typeof v!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(v)||v<'2020-01-01'||v>'2100-12-31') return false;
 const d=new Date(v+'T00:00:00Z');return !Number.isNaN(+d)&&d.toISOString().slice(0,10)===v;
}
export function timeline(start){
 if(!isDate(start))return [];
 return [0,2,4,6,8].map(w=>{const d=new Date(start+'T00:00:00Z');d.setUTCDate(d.getUTCDate()+7*w);return {week:w,date:d.toISOString().slice(0,10)}});
}
export function validateDraft(date,headcounts){
 if(date!==null&&date!==''&&!isDate(date))throw Error('Ngày T0 không hợp lệ.');
 if(!headcounts||typeof headcounts!=='object'||Array.isArray(headcounts))throw Error('Sĩ số không hợp lệ.');
 const validated={};
 for(const [k,v] of Object.entries(headcounts)){
  if(!CODES.has(k)||!Number.isInteger(v)||v<0||v>1000)throw Error('Sĩ số phải là số nguyên 0–1000 của lớp trong danh mục.');
  validated[k]=v;
 }
 return {t0_date:date||null,approved_headcounts:validated};
}
function parseRow(x){
 if(!x||x.id!==1||x.mode!=='PREPARATION_LOCKED'||!Number.isSafeInteger(x.revision)||x.revision<1)throw Error('Cấu hình không hợp lệ hoặc chưa cài đặt.');
 return {...validateDraft(x.t0_date,x.approved_headcounts),revision:x.revision,mode:x.mode,updated_at:x.updated_at};
}
const COLS='id,mode,t0_date,approved_headcounts,revision,updated_at';
export function createFieldPilotCloud(client,user,role){
 if(!client||user?.provider!=='supabase'||!user.id||user.approved!==true||!STAFF.includes(role))return null;
 return {
  canEdit:role==='admin',
  async load(){
   const {data,error}=await client.from(CONFIG_TABLE).select(COLS).eq('id',1).maybeSingle();
   if(error||!data)throw Error('Không đọc được cấu hình thực tế hoặc chưa được cấp quyền.');
   return parseRow(data);
  },
  async save(draft,rev){
   if(role!=='admin')throw Error('Chỉ quản trị viên được lưu cấu hình.');
   if(!Number.isSafeInteger(rev)||rev<1)throw Error('Cần tải cấu hình trước khi lưu.');
   const next=validateDraft(draft.t0_date,draft.approved_headcounts);
   const {data,error}=await client.from(CONFIG_TABLE).update({...next,revision:rev+1}).eq('id',1).eq('revision',rev).select(COLS).maybeSingle();
   if(error)throw Error('Không lưu được cấu hình; dữ liệu nhập chưa được ghi.');
   if(!data)throw Object.assign(Error('Cấu hình đã thay đổi. Hãy tải lại bản mới trước khi lưu.'),{code:'conflict'});
   return parseRow(data);
  }
 };
}
const h=(tag,cls,text)=>{const e=document.createElement(tag);if(cls)e.className=cls;if(text!=null)e.textContent=text;return e;};
const dateLabel=s=>s?s.split('-').reverse().join('/'):'Chưa xác định';
function input(type,label){
 const lab=h('label','fp-label',label),f=h('input');f.type=type;lab.append(f);return [lab,f];
}
export function mountFieldPilot(root,{cloud}={}){
 let current=blank(),busy=false,alive=true,loaded=false,conflict=false;
 root.replaceChildren();const shell=h('section','ew-shell fp-shell');root.append(shell);
 const hero=h('div','fp-hero'),heroCopy=h('div');heroCopy.append(h('p','fp-eyebrow','THỰC TẾ · GIAI ĐOẠN CHUẨN BỊ'),h('h1','','Thí điểm thực tế'),h('p','fp-sub','Cấu hình riêng cho 18 lớp khối 10–11. Chưa thu thập hoặc nhập bất kỳ hồ sơ học sinh thật nào.'));hero.append(heroCopy,h('span','fp-lock','Đang khóa dữ liệu thật'));shell.append(hero);
 const stats=h('div','fp-stats');
 for(const [label,n,sub] of [['Phạm vi dự kiến','18 lớp','12 lớp khối 10 · 6 lớp khối 11'],['Hồ sơ thực tế','0','Chưa tiếp nhận'],['Sĩ số thực tế','—','Chờ xác nhận']]){
   const c=h('article','fp-card');c.append(h('p','fp-label',label),h('strong','fp-value',n),h('small','fp-sub',sub));stats.append(c);
 }
 shell.append(stats);const status=h('p','fp-notice');status.setAttribute('role','status');status.setAttribute('aria-live','polite');shell.append(status);
 const form=h('form','fp-form'),plan=h('section','fp-panel'),planHeader=h('div','fp-panel-head');planHeader.append(h('h2','','Lịch 8 tuần'),h('p','fp-sub','Mốc ngày dự kiến, điều chỉnh theo lịch học và nghỉ của trường.'));plan.append(planHeader);
 const [dateWrap,date]=input('date','Ngày chẩn đoán T0');date.min='2020-01-01';date.max='2100-12-31';date.name='t0';plan.append(dateWrap);
 const schedule=h('div','fp-timeline');plan.append(schedule);
 const gates=h('section','fp-panel');gates.append(h('h2','','Điều kiện trước khi mở nhập liệu'));
 const items=[['Phạm vi / BGH','Lưu căn cứ xác nhận phạm vi 18 lớp, thời gian và người phụ trách.'],['Công cụ đo A/B','Thẩm định độc lập, khóa đề và rubric.'],['Phân quyền lớp','Giao lớp cụ thể, kiểm tra đọc/ghi chéo, người không có quyền.'],['Bảo vệ dữ liệu','Mã hóa, lưu trữ có kiểm soát, quy trình sao lưu và xóa.'],['Kiểm thử vận hành','UAT riêng với dữ liệu thử không định danh; chỉ mở sau khi đạt.']];
 for(const [title,detail] of items){const line=h('div','fp-gate');line.append(h('span','fp-step','○'),h('div'));line.lastChild.append(h('strong','',title),h('p','fp-sub',detail));gates.append(line);}
 const upper=h('div','fp-upper');upper.append(plan,gates);form.append(upper);
 const classes=h('section','fp-panel');classes.append(h('h2','','Phạm vi theo lớp'),h('p','fp-sub','Sĩ số mô phỏng chỉ dùng tham chiếu. Điền số được duyệt thực tế khi nhà trường xác nhận; không mặc định 458.'));
 const grid=h('div','fp-class-grid'),fields=new Map();
 const titles=h('div','fp-class-row fp-class-head');titles.append(h('span','','Lớp'),h('span','','Mô phỏng'),h('span','','Sĩ số thực tế'));grid.append(titles);
 for(const [code,design] of SCOPE){
  const row=h('div','fp-class-row'),lv=h('strong','',code),label=h('label','fp-count-label'),n=h('input');
  n.name=code;n.type='number';n.min='0';n.max='1000';n.step='1';n.inputMode='numeric';n.placeholder='Chưa rõ';n.setAttribute('aria-label','Sĩ số thực tế lớp '+code);
  label.append(n);row.append(lv,h('span','fp-sub',String(design)),label);grid.append(row);fields.set(code,n);
 }
 classes.append(grid);form.append(classes);
 const actions=h('div','fp-actions'),save=h('button','ew-btn ew-primary','Lưu cấu hình'),refresh=h('button','ew-btn','Tải lại cấu hình');save.type='submit';refresh.type='button';actions.append(save,refresh);form.append(actions);
 shell.append(form);
 function collect(){const v={};for(const [code,i] of fields)if(i.value!=='')v[code]=Number(i.value);return validateDraft(date.value||null,v);}
 function refreshUi(){
  const edit=!!cloud?.canEdit&&loaded&&!busy&&!conflict;
  date.disabled=!edit;for(const i of fields.values())i.disabled=!edit;save.disabled=!edit;save.hidden=!cloud?.canEdit;refresh.disabled=!cloud||busy;
  schedule.replaceChildren();const times=timeline(date.value);if(!times.length){schedule.append(h('p','fp-sub','Chưa có ngày T0.'));}else for(const m of times){const row=h('div','fp-mile');row.append(h('span','fp-week','T'+m.week),h('strong','',dateLabel(m.date)));schedule.append(row);}
  const counts=Object.values(current.approved_headcounts);stats.children[2].querySelector('strong').textContent=counts.length===18?String(counts.reduce((s,v)=>s+v,0)):counts.length?counts.length+'/18 lớp':'—';
 }
 function fill(){date.value=current.t0_date||'';for(const [c,i] of fields)i.value=String(current.approved_headcounts[c]??'');}
 async function load(){
  if(busy||!cloud)return;busy=true;loaded=false;conflict=false;status.textContent='Đang đọc cấu hình…';refreshUi();
  try{const next=await cloud.load();if(!alive)return;current=next;loaded=true;fill();status.textContent=cloud.canEdit?'Cấu hình đã tải. Chỉ lưu ngày và sĩ số; nhập liệu học sinh vẫn bị khóa.':'Cấu hình chỉ đọc. Quản trị viên có quyền cập nhật lịch và phạm vi.';}
  catch(err){if(alive)status.textContent=err.message||'Không kết nối được; không cho phép lưu.';}
  finally{busy=false;if(alive)refreshUi();}
 }
 date.addEventListener('change',refreshUi);
 refresh.addEventListener('click',load);
 form.addEventListener('submit',async ev=>{
  ev.preventDefault();if(!cloud?.canEdit||!loaded||busy||conflict)return;
  let draft;try{draft=collect();}catch(err){status.textContent=err.message;return;}
  busy=true;refreshUi();status.textContent='Đang lưu…';
  try{const next=await cloud.save(draft,current.revision);if(!alive)return;current=next;fill();status.textContent='Đã lưu cấu hình. Chế độ thực tế vẫn khóa nhập liệu.';}
  catch(err){if(!alive)return;conflict=err.code==='conflict';status.textContent=err.message||'Lỗi lưu cấu hình.';}
  finally{busy=false;if(alive)refreshUi();}
 });
 fill();refreshUi();
 if(cloud)load();else status.textContent='Chỉ có tài khoản Supabase đã được duyệt mới được đọc cấu hình; không lưu cục bộ.';
 return ()=>{alive=false;root.replaceChildren();};
}
