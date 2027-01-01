const app=document.querySelector('#app'),err=document.querySelector('#error');
let code=new URLSearchParams(location.search).get('code')?.toUpperCase()||'',session=null,room=null,busy=false,timer,signature='';
try{const saved=JSON.parse(sessionStorage.getItem('lr:'+code)||'null');if(saved)session=saved}catch{}
function el(tag,text,cls){const node=document.createElement(tag);if(text!==undefined)node.textContent=text;if(cls)node.className=cls;return node}
function btn(label,onClick,cls,disabled=false){const b=el('button',label,cls);b.disabled=disabled;b.addEventListener('click',onClick);return b;}
async function api(action,extra={}){const r=await fetch('/api/gateway?handler=learning-race',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({action,code,...session,...extra})});const d=await r.json();if(!r.ok)throw Error(d.error||'Kết nối thất bại.');return d;}
async function run(action,extra={}){if(busy)return;busy=true;err.textContent='';try{const d=await api(action,extra);room=d.room;if(d.token){session={token:d.token,team:extra.team};try{sessionStorage.setItem('lr:'+code,JSON.stringify(session))}catch{}}signature='';render();}catch(e){err.textContent=e.message}finally{busy=false}}
function render(){
 const sig=JSON.stringify([room?.phase,room?.index,room?.teams,room?.myAnswer,session?.team]);if(sig===signature)return;signature=sig;app.replaceChildren();
 if(!room){app.append(el('h2','Tham gia cuộc đua'));const input=el('input');input.value=code;input.placeholder='Mã phòng 10 ký tự';input.maxLength=10;input.setAttribute('aria-label','Mã phòng');app.append(input,btn('Tìm phòng',()=>{code=input.value.trim().toUpperCase();run('discover')},'primary'));return}
 if(!session){app.append(el('h2','Chọn đội của bạn'),el('small','Mã phòng '+code));if(room.phase!=='lobby'){app.append(el('p','Cuộc đua đã bắt đầu. Hãy xin giáo viên mở phiên mới.'));return}room.teams.forEach(t=>app.append(btn(t.name+(t.joined?' · Đã có thiết bị':''),()=>run('join',{team:t.id}),t.joined?'':'primary',t.joined)));return}
 app.append(el('small','Đội '+(room.teams.find(t=>t.id===session.team)?.name||'')+' · '+code));
 if(room.phase==='lobby')app.append(el('h2','Đã vào phòng'),el('p','Chờ giáo viên cho xuất phát.','muted'));
 else if(room.phase==='paused')app.append(el('h2','Tạm dừng'),el('p','Chờ giáo viên tiếp tục.'));
 else if(room.phase==='finished')app.append(el('h2','Cuộc đua hoàn thành!'));
 else if(room.question){const q=room.question;app.append(el('small','Câu '+(room.index+1)+' / '+room.total),el('h2',q.stem));q.options.forEach((o,i)=>app.append(btn('ABCD'[i]+'. '+o,()=>run('answer',{answer:i,index:room.index}),room.phase==='reveal'&&i===q.correct?'correct':room.myAnswer===i?'selected':'',room.phase!=='active'||room.myAnswer!==undefined||Date.now()>=room.deadline)));if(room.myAnswer!==undefined&&room.phase==='active')app.append(el('p','Đã gửi đáp án. Chờ công bố.','muted'));if(room.phase==='reveal')app.append(el('p',q.explanation||'Đáp án đúng: '+'ABCD'[q.correct]));}
 if(room.phase==='reveal'||room.phase==='finished'){app.append(el('h2','Xếp hạng'));[...room.teams].sort((a,b)=>b.score-a.score).forEach(t=>{const row=el('div',undefined,'rank');row.append(el('b',t.name),el('span',t.score+' điểm'));app.append(row)})}
}
async function poll(){if(session&&!busy){try{const d=await api('view');room=d.room;render();err.textContent=''}catch(e){err.textContent=e.message}}else if(code&&room&&!busy){try{room=(await api('discover')).room;render()}catch{}}timer=setTimeout(poll,document.hidden?6000:2200)}
render();if(code)run(session?'view':'discover');poll();window.addEventListener('pagehide',()=>clearTimeout(timer));
