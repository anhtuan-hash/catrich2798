const app=document.querySelector('#app'),err=document.querySelector('#error');
const params=new URLSearchParams(location.search);
let code=params.get('code')?.toUpperCase()||'',session=null,room=null,busy=false,timer,clockTimer,signature='',epoch=0,version=-1,offset=0;
function readSession(){try{return JSON.parse(sessionStorage.getItem('lr:'+code)||'null')}catch{return null}}
session=readSession();
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
function btn(label,onClick,cls,disabled=false){const b=el('button',label,cls);b.disabled=disabled;b.addEventListener('click',onClick);return b;}
async function api(action,extra={}){const r=await fetch('/api/gateway?handler=learning-race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,...session,...extra}),signal:AbortSignal.timeout(10000)});let d;try{d=await r.json()}catch{throw Error('Không thể kết nối Preview. Kiểm tra quyền truy cập Vercel.')}if(!r.ok)throw Error(d.error||'Kết nối thất bại.');return d;}
function accept(d){if(Number.isFinite(d.version)&&d.version<version)return;if(Number.isFinite(d.version))version=d.version;room=d.room;if(Number.isFinite(room?.serverNow))offset=room.serverNow-Date.now();}
function remaining(){return Math.max(0,Math.ceil(((room?.phase==='paused'?room.remaining:room?.deadline-Date.now()-offset)||0)/1000))}
function tick(){const node=document.querySelector('#race-clock');if(!node)return;const n=remaining();node.textContent=n+' giây';const bar=document.querySelector('#race-clock-bar');if(bar)bar.style.transform='scaleX('+Math.min(1,n/Math.max(1,room.duration))+')';if(!n&&room.phase==='active'){app.querySelectorAll('[data-answer]').forEach(b=>b.disabled=true)}}
async function run(action,extra={}){
 if(busy)return;busy=true;epoch++;err.textContent='';
 if(action==='answer')app.querySelectorAll('[data-answer]').forEach(b=>b.disabled=true);
 try{const d=await api(action,extra);accept(d);if(d.token){session={token:d.token,team:extra.team};try{sessionStorage.setItem('lr:'+code,JSON.stringify(session))}catch{}}signature='';render();}
 catch(e){err.textContent=e.message;signature='';render()}finally{busy=false;epoch++}
}
function render(){
 const sig=JSON.stringify([room?.phase,room?.index,room?.teams,room?.myAnswer,session?.team,room?.deadline,room?.remaining]);if(sig===signature){tick();return}signature=sig;app.replaceChildren();
 if(!room){app.append(el('h2','Tham gia cuộc đua'));const input=el('input');input.value=code;input.placeholder='Mã phòng 10 ký tự';input.maxLength=10;input.autocapitalize='characters';input.setAttribute('aria-label','Mã phòng');app.append(input,btn('Tìm phòng',()=>{code=input.value.trim().toUpperCase();session=readSession();version=-1;run(session?'view':'discover')},'primary'));return}
 if(!session){app.append(el('h2','Chọn đội của bạn'),el('small','Mã phòng '+code));if(room.phase!=='lobby'){app.append(el('p','Cuộc đua đã bắt đầu. Hãy xin giáo viên mở phiên mới.'));return}room.teams.forEach(t=>app.append(btn(t.name+(t.joined?' · Đã có thiết bị':''),()=>run('join',{team:t.id}),t.joined?'':'primary',t.joined)));return}
 app.append(el('small','Đội '+(room.teams.find(t=>t.id===session.team)?.name||'')+' · '+code));
 if(room.phase==='lobby')app.append(el('h2','Đã vào phòng'),el('p','Chờ giáo viên cho xuất phát.','muted'));
 else if(room.phase==='paused')app.append(el('h2','Tạm dừng'),el('p','Chờ giáo viên tiếp tục.'));
 else if(room.phase==='finished')app.append(el('h2','Cuộc đua hoàn thành!'));
 else if(room.question){
 const q=room.question;app.append(el('small','Câu '+(room.index+1)+' / '+room.total));
 if(room.phase==='active'){const clock=el('span','','clock');clock.id='race-clock';const track=el('div',undefined,'clock-track'),bar=el('i');bar.id='race-clock-bar';track.append(bar);app.append(clock,track)}
 app.append(el('h2',q.stem));
 q.options.forEach((o,i)=>{const b=btn('ABCD'[i]+'. '+o,()=>run('answer',{answer:i,index:room.index}),room.phase==='reveal'&&i===q.correct?'correct':room.myAnswer===i?'selected':'',room.phase!=='active'||room.myAnswer!==undefined||remaining()===0);b.dataset.answer='';app.append(b)});
 if(room.myAnswer!==undefined&&room.phase==='active')app.append(el('p','Đã gửi đáp án. Chờ công bố.','muted'));
 if(room.phase==='reveal')app.append(el('p',q.explanation||'Đáp án đúng: '+'ABCD'[q.correct]));
 }
 if(room.phase==='reveal'||room.phase==='finished'){app.append(el('h2','Xếp hạng'));const sorted=[...room.teams].sort((a,b)=>b.score-a.score||a.id-b.id);sorted.forEach(t=>{const row=el('div',undefined,'rank');row.append(el('b',(sorted.findIndex(x=>x.score===t.score)+1)+'. '+t.name),el('span',t.score+' điểm'));app.append(row)})}
 tick();
}
async function poll(){const current=epoch;if(code&&room&&!busy){try{const d=await api(session?'view':'discover');if(current===epoch&&!busy){accept(d);render();err.textContent=''}}catch(e){if(current===epoch)err.textContent=e.message}}timer=setTimeout(poll,document.hidden?6000:2200)}
render();if(code)run(session?'view':'discover');timer=setTimeout(poll,2200);clockTimer=setInterval(tick,250);
window.addEventListener('pagehide',()=>{clearTimeout(timer);clearInterval(clockTimer)});
window.addEventListener('pageshow',e=>{if(e.persisted){clearTimeout(timer);clearInterval(clockTimer);poll();clockTimer=setInterval(tick,250)}});
