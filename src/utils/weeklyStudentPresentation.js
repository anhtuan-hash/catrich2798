// Inject only into the known Daily English Practice template; original Drive HTML stays intact.
export function isDailyEditorialTemplate(html){
 return ['class="hero"','class="status"','class="layout"','id="main"','id="nav"','id="lesson-title"','DAILY ENGLISH PRACTICE'].every(marker=>String(html).includes(marker));
}
export const STUDENT_EDITORIAL_CSS=`
:root{--canvas:#faf7f2;--surface:#fcfaf7;--ink:#222321;--muted:#65615b;--line:#e0d9cf;--red:#a3322b;--green:#235c42;--sand:#eee3d8}
body>header{padding:12px 26px;gap:12px;background:#faf7f2}
.brand small{letter-spacing:.12em}.mark{border-radius:3px}
body>.hero{padding:20px 26px 15px;align-items:center;gap:16px}
.hero h1{font-size:clamp(2rem,3.5vw,3.6rem);line-height:1.08;letter-spacing:-.045em;margin:8px 0}
.hero-index span{font-size:clamp(3rem,5.6vw,5.4rem)}
body>.status{padding:10px 26px;gap:12px;font-size:.85rem}
.track{height:6px;border-radius:8px;overflow:hidden}.track div{background:var(--green)}
body .layout{padding:0 20px;min-height:0}
body aside{padding:16px 14px 16px 0}
body nav button{padding:10px 7px;min-height:40px;border-radius:0}
body nav button.active{border-radius:5px;border-left:3px solid var(--red)}
body main{padding:15px 0 25px 20px}
.activity-head{padding:0 0 12px;margin-bottom:5px;border-bottom:1px solid var(--line)}
.activity-head h2{font-size:clamp(1.5rem,2.4vw,2.2rem)}
.counter{border-radius:12px;padding:5px 10px;background:#eeeee6}
.question{background:var(--surface);border-top:1px solid var(--line);padding:15px 16px;margin:0}
.question-title{gap:12px;margin-bottom:10px}.question-title strong{font-size:1em}
button,.field{border-radius:6px}.choice{padding:9px 12px}
body>footer{padding:10px 24px}
@media(min-width:900px) and (min-height:430px){
 body{height:100dvh;display:grid;grid-template-columns:clamp(210px,23vw,350px) minmax(0,1fr);grid-template-rows:auto auto auto minmax(0,1fr);overflow:hidden}
 body>header{grid-column:1/-1;grid-row:1}
 body>.hero{grid-column:2;grid-row:2}
 body>.status{grid-column:2;grid-row:3}
 body>.layout{display:contents}
 body>.layout>aside{grid-column:1;grid-row:2/5;overflow:auto;min-height:0;padding:18px 18px 20px 24px}
 body>.layout>main{grid-column:2;grid-row:4;overflow:auto;min-height:0;padding:16px 26px 24px;scrollbar-gutter:stable}
 body>footer{display:none}
}
@media(max-width:899px),(max-height:429px){
 body{height:auto;overflow:auto;display:block}
 body>.layout{display:block;padding:0 14px}
 body>.layout>aside{border-right:0;border-bottom:1px solid var(--line);padding:12px 0}
 body>.layout>aside nav{display:flex;overflow-x:auto;gap:6px}
 body>.layout>aside nav button{flex:0 0 155px;min-height:44px;border:1px solid var(--line);padding:8px}
 body>.layout>main{padding:15px 0 24px}
 body>header,body>.hero,body>.status{padding-left:14px;padding-right:14px}
 .hero h1{font-size:clamp(1.6rem,5vw,2.8rem)}
}
@media print{body{display:block;height:auto;overflow:visible}body>.layout{display:block}body>.layout>aside{display:none}body>.layout>main{overflow:visible;padding:0}body>header,body>.status,body>footer{display:none}}
`;
export function applyStudentEditorial(html){
 if(!isDailyEditorialTemplate(html)||String(html).includes('id="augustophile-student-editorial"'))return html;
 return String(html).replace(/<\/head\s*>/i,()=>'<style id="augustophile-student-editorial">'+STUDENT_EDITORIAL_CSS+'</style></head>');
}
