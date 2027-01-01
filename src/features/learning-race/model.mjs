export const TEAM_NAMES=['Sen','Trúc','Phượng','Rồng','Hương','Ngự','Kim','Mộc','Thủy','Vân'];
export const COLORS=['#a82a2b','#277553','#c58a20','#24436d','#875c96','#a45f42','#557b85','#6b7440','#3665a1','#b05e79'];
export const SAMPLE=[
{stem:'Hue is famous ___ its imperial heritage.',options:['for','with','at','by'],correct:0,explanation:'Be famous for + noun.'},
{stem:'Choose the word closest in meaning to “preserve”.',options:['destroy','protect','forget','replace'],correct:1,explanation:'Preserve means protect or maintain.'},
{stem:'The Perfume River ___ through Hue.',options:['flow','flowing','flows','flowed always'],correct:2,explanation:'A geographical fact uses the present simple.'},
{stem:'If we protect heritage sites, future generations ___ enjoy them.',options:['would','had','have','can'],correct:3,explanation:'A real future possibility can use can.'},
{stem:'Choose the correct passive sentence.',options:['The monument was restored.','The monument restored it.','The monument was restore.','The monument has restoring.'],correct:0,explanation:'Be + past participle forms the passive.'}
];
export function validateQuestions(raw){
 if(!Array.isArray(raw)||raw.length<1||raw.length>40)throw Error('Cần 1–40 câu hỏi.');
 return raw.map(q=>{
 const stem=String(q?.stem||q?.question||'').trim(),options=Array.isArray(q?.options)?q.options.map(o=>String(o?.text??o??'').trim()):[];
 let c=q?.correct??q?.correct_answer??q?.correctAnswer;
 if(typeof c==='string'&&/^[A-D]$/i.test(c))c=c.toUpperCase().charCodeAt(0)-65;
 else if(typeof c==='string'&&options.includes(c))c=options.indexOf(c);
 if(!stem||stem.length>1500||options.length!==4||options.some(o=>!o||o.length>500)||!Number.isInteger(c)||c<0||c>3)throw Error('Mỗi câu cần nội dung, 4 lựa chọn và đáp án A–D.');
 return {stem,options,correct:c,explanation:String(q?.explanation||'').slice(0,1200)};
 });
}
export function newRoom(questions,count,duration=25,names=TEAM_NAMES){
 const qs=validateQuestions(questions); if(!Number.isInteger(count)||count<2||count>10)throw Error('Chọn 2–10 đội.');
 return {questions:qs,duration:Math.max(10,Math.min(90,Number(duration)||25)),phase:'lobby',index:0,deadline:0,remaining:0,teams:Array.from({length:count},(_,i)=>({id:i,name:String(names?.[i]||TEAM_NAMES[i]).trim().slice(0,30)||TEAM_NAMES[i],score:0,correct:0,joined:false,token:'',answers:{}}))};
}
export function transition(old,action,arg={},now=Date.now()){
 const s=structuredClone(old),q=s.questions[s.index];
 if(action==='start'&&s.phase==='lobby'||action==='next'&&s.phase==='reveal'&&s.index<s.questions.length-1){
 if(action==='next')s.index++;s.phase='active';s.deadline=now+s.duration*1000;return s;
 }
 if(action==='pause'&&s.phase==='active'&&now<s.deadline){s.remaining=s.deadline-now;s.phase='paused';return s;}
 if(action==='resume'&&s.phase==='paused'){s.deadline=now+s.remaining;s.phase='active';return s;}
 if(action==='reveal'&&['active','paused'].includes(s.phase)){s.phase='reveal';return s;}
 if(action==='finish'&&s.phase==='reveal'){s.phase='finished';return s;}
 if(action==='join'&&s.phase==='lobby'){const t=s.teams[arg.team];if(!t||t.joined)throw Error('Đội đã có thiết bị hoặc không tồn tại.');t.joined=true;t.token=arg.token;return s;}
 if(action==='answer'){const t=s.teams[arg.team];if(!t||s.phase!=='active'||now>=s.deadline||arg.index!==s.index)throw Error('Câu hỏi đã đóng hoặc chưa bắt đầu.');
 if(Object.hasOwn(t.answers,s.index))throw Error('Đội đã trả lời câu này.');
 if(!Number.isInteger(arg.answer)||arg.answer<0||arg.answer>3)throw Error('Đáp án không hợp lệ.');
 const good=arg.answer===q.correct;const points=good?100:0;t.answers[s.index]={answer:arg.answer,correct:good,points};t.score+=points;t.correct+=Number(good);return s;}
 throw Error('Thao tác không phù hợp trạng thái hiện tại.');
}
export function publicRoom(s,teacher=false,team=-1){
 const revealed=['reveal','finished'].includes(s.phase),q=s.questions[s.index];
 return {phase:s.phase,index:s.index,total:s.questions.length,duration:s.duration,deadline:s.deadline,remaining:s.remaining,
 question:s.phase==='lobby'?null:{stem:q.stem,options:q.options,...(revealed||teacher?{correct:q.correct,explanation:q.explanation}:{})},
 teams:s.teams.map(t=>({id:t.id,name:t.name,joined:t.joined,score:revealed||teacher?t.score:t.score-(t.answers[s.index]?.points||0),correct:revealed||teacher?t.correct:t.correct-Number(t.answers[s.index]?.correct||false),answered:Object.hasOwn(t.answers,s.index),...(teacher?{answers:t.answers}:{})})),
 myAnswer:team>=0?s.teams[team]?.answers[s.index]?.answer:undefined,serverNow:Date.now()};
}

// Scores are shown only once a question is revealed, including on the teacher's projector.
export function stageTeams(room){
 const concealed=['active','paused'].includes(room.phase);
 return room.teams.map(t=>({...t,score:Math.max(0,t.score-(concealed?(t.answers?.[room.index]?.points||0):0))}));
}
export function rankedTeams(teams){
 const ordered=[...teams].sort((a,b)=>b.score-a.score||a.id-b.id);
 return ordered.map((t,i)=>({...t,rank:i&&t.score===ordered[i-1].score?ordered.findIndex(x=>x.score===t.score)+1:i+1}));
}
export function questionStats(teams,total){
 return Array.from({length:total},(_,i)=>{
 const answers=teams.map(t=>t.answers?.[i]).filter(Boolean);
 return {index:i,answered:answers.length,correct:answers.filter(a=>a.correct).length,wrong:answers.filter(a=>!a.correct).length,missing:teams.length-answers.length};
 });
}
// Spreadsheet paste: question, A, B, C, D, correct letter, optional explanation.
export function parseQuestionTSV(text){
 const lines=String(text).trim().split(/\r?\n/).filter(l=>l.trim());
 if(!lines.length)throw Error('No questions / Chưa có câu hỏi.');
 if(/^(question|stem|câu hỏi|nội dung)\t/i.test(lines[0]))lines.shift();
 return validateQuestions(lines.map((line,i)=>{
 const [stem,...rest]=line.split('\t').map(s=>s.trim());
 if(rest.length<5||!(/^[A-D]$/i.test(rest[4]))) throw Error('Row / Dòng '+(i+1)+': A–D + correct answer required.');
 return {stem,options:rest.slice(0,4),correct:rest[4],explanation:rest.slice(5).join(' ')};
 }));
}
