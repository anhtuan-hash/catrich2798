// Browser-only heritage discoveries. No requests, personal details or timetable data.
export const chapters=['Cố đô','Sông Hương','Khu vườn','Đại học sĩ','Thời gian','Mật thất'];
export const eggs=[
['sun',0,'Nhật nguyệt Cố đô','Đêm xuống, cung điện lên đèn.','moon',3],
['emperor',0,'Hoàng thượng vi hành','Trẫm đã xem thời khóa biểu. Khanh vất vả rồi!','cat',5],
['petals',0,'Đào hoa hữu duyên','Một chút hương xuân xứ Huế.','petals',1],
['cranes',0,'Bạch hạc quy lai','Đàn hạc trở về trong gió.','birds',1],
['palace-lanterns',0,'Cố đô hoa đăng','Đêm Cố đô rực ánh đèn.','lanterns',1],
['boat',1,'Chuyến đò sông Hương','Chậm lại một chút, Huế vẫn đang đợi bạn.','boat',1],
['bell',1,'Chuông chùa Thiên Mụ','Một lời chúc bình an.','ripples',3],
['sunset',1,'Hoàng hôn xứ Huế','Một vệt nắng cuối ngày.','sunset',1],
['wish',1,'Hoa đăng nguyện ước','Mong điều tốt lành đến với bạn.','lanterns',5],
['rain',1,'Mưa Huế','Mưa nhẹ trên dòng sông.','rain',1],
['koi',2,'Cá Koi hoàng kim','Một vị khách vàng ghé hồ.','fish',1],
['cat-letter',2,'Mèo đưa thư','Nhớ dành một chút thời gian cho chính mình nhé!','letter',1],
['fireflies',2,'Vũ điệu đom đóm','Những đốm sáng tìm đường về.','fireflies',1],
['lotus',2,'Sen vàng nở rộ','Hoa sen vàng chúc bạn bình yên.','lotus',1],
['artifact',2,'Cổ vật thất lạc','Một dấu ấn nhỏ từ khu vườn tưởng tượng.','seal',1],
['cats',2,'Hội nghị loài mèo','Nghị quyết hôm nay: thêm cá!','cats',1],
['rainbow',2,'Cầu vồng hữu duyên','Sau mưa là một chút sắc màu.','rainbow',1],
['free-day',3,'Thánh chỉ nghỉ dạy','Trẫm chúc khanh một ngày bình yên. Đây chỉ là lời chúc, không phải quyết định nghỉ dạy.','scroll',5],
['scholar',3,'Đại học sĩ Brian','Sắc phong danh hiệu vui: Đại học sĩ Brian.','scroll',8],
['royal-avatar',3,'Long bào giáo viên','Một chiếc mũ quan dành cho người hữu duyên.','hat',5],
['dream',3,'Ngày trong mơ','TKB tưởng tượng (không phải lịch thật): 07:00 ngủ thêm · 09:00 trà · 14:00 dạo Huế.','scroll',7],
['gazette',3,'Mật báo triều đình','Bản tin vui: giáo viên có thể tồn tại bằng cà phê và tinh thần trách nhiệm.','letter',5],
['lunch',3,'Ngự thiện','Thực đơn tưởng tượng: một chút thời gian nghỉ và một tách trà.','tea',3],
['tet',4,'Lộc xuân Cố đô','Chúc mừng năm mới!','envelope',1],
['mid-autumn',4,'Trung thu đoàn viên','Chúc một đêm trăng ấm áp.','moon',1],
['teachers',4,'Tri ân người lái đò','Cảm ơn những người gieo tri thức.','letter',1],
['clock',4,'Khoảnh khắc hữu duyên','Một khoảnh khắc bình yên dành riêng cho bạn.','fireflies',1],
['founder',5,'Dấu ấn người sáng lập','Designed & developed by Nguyễn Anh Tuấn.','seal',5],
['history',5,'Cỗ máy thời gian','BRIAN OS V1.3 — bản thiết kế Hidden Heritage.','scroll',7],
['vault',5,'Mật thất Augustophile','Mỗi khám phá là một dấu ấn. Cảm ơn bạn đã cùng Brian đi hết hành trình.','vault',1]
].map(([id,chapter,title,message,effect,clicks])=>Object.freeze({id,chapter,title,message,effect,clicks}));
export const defaults=()=>({enabled:true,groups:chapters.map(()=>true),intensity:'balanced',passport:true});
export const keyFor=id=>id?'brian-heritage-v1:'+encodeURIComponent(String(id)):null;
export function normalize(raw){const d=defaults();return {enabled:raw?.enabled!==false,groups:d.groups.map((v,i)=>raw?.groups?.[i]!==false),intensity:['eco','balanced','cinema'].includes(raw?.intensity)?raw.intensity:d.intensity,passport:raw?.passport!==false};}
export function load(storage,id){try{const k=keyFor(id);const raw=k?JSON.parse(storage.getItem(k)||'{}'):{};return {config:normalize(raw.config),found:[...new Set(Array.isArray(raw.found)?raw.found.filter(x=>eggs.some(e=>e.id===x)&&x!=='vault'):[])].concat(Array.isArray(raw.found)&&raw.found.includes('vault')&&eggs.slice(0,29).every(e=>raw.found.includes(e.id))?['vault']:[])};}catch{return {config:defaults(),found:[]}}}
export function save(storage,id,state){try{const k=keyFor(id);if(k)storage.setItem(k,JSON.stringify(state));return Boolean(k)}catch{return false}}
export function discover(state,id){const egg=eggs.find(x=>x.id===id);if(!egg||!state.config.enabled||!state.config.groups[egg.chapter]||(id==='vault'&&!eggs.slice(0,29).every(e=>state.found.includes(e.id))))return null;return {...state,found:state.config.passport?[...new Set([...state.found,id])]:state.found};}
export function countClick(previous,at,threshold,windowMs=5000){const n=previous&&at-previous.start<=windowMs?previous.count+1:1;return n>=threshold?{hit:true,count:0,start:at}:{hit:false,count:n,start:previous&&n>1?previous.start:at};}
export function rare(random=Math.random,probability=.02){return random()<probability;}
export const SIGNAL='brian:heritage:discover';
export function signal(id){if(typeof window!=='undefined')window.dispatchEvent(new CustomEvent(SIGNAL,{detail:id}));}
export function clickTrigger(id,counters,at=Date.now()){const egg=eggs.find(x=>x.id===id);if(!egg)return false;const next=countClick(counters.get(id),at,egg.clicks);counters.set(id,next);if(next.hit)signal(id);return next.hit;}
