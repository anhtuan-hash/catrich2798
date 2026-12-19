import React,{useEffect,useMemo,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {schoolYearInVietnam} from '../utils/verifiedSchoolDirectory.js';
import {W,validScore,studentKey,requestedTerms,combineTerms,comparison,distribution,termMetrics,recentWeeks,weeklyChanges,studentWeeklyScore,studentProgress,weeklyBoxStats} from './weeklyScoreAnalyticsModel.js';
import './WeeklyLearningAnalytics.css';
const DAYS=['Thứ Hai','Thứ Ba','Thứ Tư','Thứ Năm','Thứ Sáu'];
const num=(x,d=0)=>x==null?'—':Number(x).toLocaleString('vi-VN',{maximumFractionDigits:d});
const rate=r=>Number(r?.assigned)>0?100*Number(r.completed)/Number(r.assigned):null;
const pct=x=>x==null?'—':num(x,1)+'%';
const minute=x=>x==null?'—':num(x/60,1)+' phút';
const icons={book:'M3 5h7l2 2 2-2h7v15h-7l-2 2-2-2H3zM12 7v15',check:'M5 3h14v18H5zM8 12l3 3 5-6',users:'M9 12a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM2 21v-2a7 7 0 0 1 14 0v2M16 6a3 3 0 0 1 0 6m2 3a5 5 0 0 1 4 5',target:'M12 3a9 9 0 1 0 9 9M12 7a5 5 0 1 0 5 5M12 12l9-9m-4 0h4v4',chart:'M3 21h18M6 17v-6m6 6V4m6 13V8',clock:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l4 2',alert:'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v6m0 3v1',calendar:'M3 5h18v16H3zM7 3v4m10-4v4M3 10h18',layers:'M12 3l10 5-10 5-10-5zM2 12l10 5 10-5M2 16l10 5 10-5',download:'M12 3v12m-5-5 5 5 5-5M4 16v5h16v-5',print:'M6 9V3h12v6M6 17H3V9h18v8h-3M6 14h12v7H6z',search:'M10 3a7 7 0 1 0 0 14 7 7 0 0 0 0-14zM15 15l6 6'};
function Icon({name}){return <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.65" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d={icons[name]||icons.chart}/></svg>}

const shortDays=['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6'];
const COLORS={'1':'#397b5d','2':'#a82c2c'};
const termName=t=>t==='1'?'HK I':'HK II';
const scoreText=v=>validScore(v)==null?'—':num(v,2);
const deltaText=(a,b)=>a==null||b==null?'—':(b-a>0?'+':'')+num(b-a,2);
function Legend({terms=['1','2']}){return <div className="wla-v2-legend">{terms.map(t=><span key={t}><i style={{background:COLORS[t]}}/>{termName(t)}</span>)}</div>}

function ScoreTimeline({rows,term,week}){
  const points = recentWeeks({weekly:rows},term,8);
  const changes = weeklyChanges(points);
  const X = i => 65+i*805/Math.max(1,points.length-1);
  const Y = v => 170-v*13;

  if(!points.length){
    return <p className="wla-notice">
      Chưa có dữ liệu điểm theo tuần.
    </p>;
  }

  return <div>
    <p className="wla-note">
      {points.length} tuần gần nhất có dữ liệu điểm
    </p>
    <svg className="wla-v2-svg wla-v2-timeline"
      viewBox="0 0 935 220"
      role="img"
      aria-label="Xu hướng điểm trung bình theo tuần">

      {[0,2,4,6,8,10].map(v=>
        <g key={v}>
          <line x1="45" x2="900"
            y1={Y(v)} y2={Y(v)}
            stroke="#ded8cb"
            strokeDasharray="3 3"/>
          <text x="35" y={Y(v)+4}
            textAnchor="end">{num(v,1)}</text>
        </g>
      )}

      <polyline
        points={points.map((p,i)=>
          X(i)+','+Y(p.score)).join(' ')}
        fill="none"
        stroke="#397b5d"
        strokeWidth="2.5"
        strokeLinejoin="round"/>

      {changes.map((p,i)=>
        <g key={p.term+'-'+p.week}>
          <circle cx={X(i)} cy={Y(p.score)}
            r="4.5" fill="#fdfbf6"
            stroke="#397b5d" strokeWidth="2">
            <title>
              {termName(p.term)+' · Tuần '+p.week+
              ': '+scoreText(p.score)}
            </title>
          </circle>

          <text x={X(i)} y={Y(p.score)-12}
            textAnchor="middle"
            className="wla-v2-value">
            {scoreText(p.score)}
          </text>

          <text x={X(i)} y="190"
            textAnchor="middle">
            {'Tuần '+(term==='all'
              ?p.absoluteWeek:p.week)}
          </text>

          {p.delta!==null&&
            <text x={X(i)} y="207"
              textAnchor="middle"
              style={{
                fill:p.delta>0?'#397b5d':
                  p.delta<0?'#a82c2c':'#68746a',
                fontWeight:700
              }}>
              {(p.delta>0?'↑ +':
                p.delta<0?'↓ ':'→ ')+num(p.delta,2)}
            </text>
          }
        </g>
      )}
    </svg>
    <p className="wla-note">
      Mức tăng giảm so với tuần có điểm liền trước.
    </p>
  </div>;
}


function WeeklyHeatmap({students,weekly,term}){
  const weeks=recentWeeks({weekly},term,8);
  const color=v=>{
    if(v===null)return '#e5e7eb';
    if(v<5)return '#a82c2c';
    if(v<6.5)return '#d7a25b';
    if(v<8)return '#c4d5a5';
    if(v<9)return '#79a58a';
    return '#397b5d';
  };

  const bands=[
    ['#a82c2c','Dưới 5'],
    ['#d7a25b','5 đến dưới 6,5'],
    ['#c4d5a5','6,5 đến dưới 8'],
    ['#79a58a','8 đến dưới 9'],
    ['#397b5d','9 đến 10'],
    ['#e5e7eb','Chưa có điểm']
  ];

  return (
    <article className="wla-card">
      <h3>
        <Icon name="chart"/>
        Bản đồ nhiệt điểm số theo tuần
      </h3>

      <p className="wla-note">
        Điểm trung bình của từng học sinh
        trong tối đa 8 tuần gần nhất có dữ liệu.
      </p>

      {!weeks.length||!students.length?(
        <p className="wla-note">
          Chưa có dữ liệu điểm.
        </p>
      ):(
        <div style={{
          overflow:'auto',
          maxHeight:420
        }}>
          <table style={{
            width:'100%',
            borderSpacing:4,
            minWidth:650,
            fontSize:12
          }}>
            <thead>
              <tr>
                <th style={{textAlign:'left'}}>
                  Họ và tên
                </th>
                <th>Lớp</th>
                {weeks.map(w=>(
                  <th key={w.term+'-'+w.week}>
                    {'T'+(term==='all'&&w.term==='2'
                      ?21+w.week:w.week)}
                  </th>
                ))}
              </tr>
            </thead>

            <tbody>
              {students.map(s=>(
                <tr key={studentKey(s)}>
                  <td style={{whiteSpace:'nowrap'}}>
                    {s.name}
                  </td>
                  <td style={{textAlign:'center'}}>
                    {s.class_name}
                  </td>

                  {weeks.map(w=>{
const v=studentWeeklyScore(s,w);
                    return (
                      <td
                        key={w.term+'-'+w.week}
                        title={s.name+' · '+termName(w.term)
                          +' · Tuần '+w.week+' · '
                          +(v===null?'Chưa có điểm':num(v,2))}
                        style={{
                          background:color(v),
                          color:v!==null&&(v<5||v>=9)
                            ?'#ffffff':'#26352d',
                          textAlign:'center',
                          padding:'8px 6px',
                          borderRadius:3,
                          fontWeight:600
                        }}
                      >
                        {v===null?'—':num(v,2)}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      <div style={{
        display:'flex',
        flexWrap:'wrap',
        gap:12,
        marginTop:16,
        fontSize:11
      }}>
        {bands.map(([c,label])=>(
          <span key={label} style={{
            display:'inline-flex',
            alignItems:'center',
            gap:5
          }}>
            <i style={{
              width:12,
              height:12,
              background:c,
              borderRadius:2
            }}/>
            {label}
          </span>
        ))}
      </div>
    </article>
  );
}


function ColumnChart({items,max=10,grouped=false,terms=['1','2'],integer=false,empty=false,label}){
 const width=460,left=35,right=450,bottom=138,top=22,span=right-left,slot=span/Math.max(1,items.length);
 const Y=v=>bottom-(bottom-top)*Math.max(0,v)/max,bw=Math.min(grouped?30:62,slot/(grouped?3:1.7));
 const ticks=Array.from({length:5},(_,i)=>max*i/4);
 return <svg className="wla-v2-svg" viewBox={'0 0 '+width+' 163'} role="img" aria-label={label}>
 {ticks.map((v,i)=><g key={i}><line x1={left} x2={right} y1={Y(v)} y2={Y(v)} stroke="#ded8cb" strokeDasharray="3 3"/><text x={left-5} y={Y(v)+3} textAnchor="end">{num(v,integer?0:1)}</text></g>)}
 {items.map((item,i)=>{const center=left+(i+.5)*slot;const series=grouped?terms.map(t=>({v:t==='1'?item.score1:item.score2,color:COLORS[t],term:t})): [{v:item.value,color:item.color||'#54816a'}];return <g key={item.label}>{series.map((s,j)=>{const x=center+(j-(series.length-1)/2)*(bw+4)-bw/2;return <g key={j}>{s.v!==null&&s.v!==undefined&&!empty&&<rect x={x} y={Y(s.v)} width={bw} height={Math.max(0,bottom-Y(s.v))} rx="1" fill={s.color}><title>{item.label+(s.term?' · '+termName(s.term):'')+': '+num(s.v,integer?0:2)}</title></rect>}<text className="wla-v2-value" x={x+bw/2} y={s.v==null||empty?bottom-9:Math.max(13,Y(s.v)-5)} textAnchor="middle">{s.v==null||empty?'—':num(s.v,integer?0:2)}</text></g>})}<text x={center} y="155" textAnchor="middle">{item.label}</text></g>})}
 </svg>
}
function GroupBars({rows,terms,onSelect,group}){
 return <div className="wla-v2-groups"><div className="wla-v2-bar-axis"><span/><div>{[0,2,4,6,8,10].map(v=><span key={v}>{v}</span>)}</div><span/></div>{rows.map(r=><button type="button" className="wla-v2-group-row" key={r.label} onClick={()=>onSelect(r.label)}><strong>{group==='grades'?'Khối '+r.label:r.label}</strong><div>{terms.map(t=>{const v=t==='1'?r.score1:r.score2;return <div key={t} className="wla-v2-group-line"><span className="wla-v2-track"><i style={{background:COLORS[t],width:v==null?'0%':v*10+'%'}}/></span><b>{scoreText(v)}</b></div>})}</div></button>)}{!rows.length&&<p className="wla-note">Chưa có điểm</p>}</div>
}
function Sparkline({scores,term}){
 const terms=term==='all'?['1','2']:[term],points=terms.flatMap(t=>W.map(w=>({term:t,score:validScore(scores[t]?.[w])}))),X=i=>2+i*126/Math.max(1,points.length-1),Y=v=>22-v*2;
 if(!points.some(p=>p.score!==null))return <span>—</span>;
 return <svg className="wla-v2-spark" viewBox="0 0 130 24" role="img" aria-label="Xu hướng điểm">{terms.length===2&&<line x1="65" x2="65" y1="1" y2="23" stroke="#d1c9b9" strokeDasharray="2 2"/>}{terms.map(t=><path key={t} d={points.map((p,i)=>p.term===t&&p.score!==null?((i>0&&points[i-1].term===t&&points[i-1].score!==null)?'L':'M')+X(i)+' '+Y(p.score):'').join(' ')} stroke={COLORS[t]} strokeWidth="1.2" fill="none"/>)}{points.map((p,i)=>p.score!==null&&<circle key={i} cx={X(i)} cy={Y(p.score)} r="1.2" fill={COLORS[p.term]}><title>{termName(p.term)+' · '+scoreText(p.score)}</title></circle>)}</svg>
}
function Rank({rows}){
 const [mode,setMode]=useState('high');const scored=rows.filter(r=>validScore(r.score)!==null);
 const sorted=[...scored].sort((a,b)=>mode==='low'?a.score-b.score:mode==='high'?b.score-a.score:0);
 const visible=mode==='all'?sorted:sorted.slice(0,10),mean=scored.length?scored.reduce((s,r)=>s+r.score,0)/scored.length:null;
 return <aside className="wla-card wla-v2-ranking"><header><h3><Icon name="chart"/>Xếp hạng điểm học sinh</h3><select aria-label="Sắp xếp biểu đồ" value={mode} onChange={e=>setMode(e.target.value)}><option value="high">10 điểm cao nhất</option><option value="low">10 điểm thấp nhất</option><option value="all">Tất cả học sinh</option></select></header><div className="wla-v2-rank-axis"><span/><div>{[0,2,4,6,8,10].map(v=><span key={v}>{v}</span>)}</div><span/></div><div className="wla-v2-rank-list">{visible.map((r,i)=><div className="wla-v2-rank-row" key={studentKey(r)} title={r.name+' · '+r.class_name+' · '+scoreText(r.score)}><span><small>{i+1}.</small> {r.name}<small> · {r.class_name}</small></span><div className="wla-v2-track"><i style={{width:r.score*10+'%',background:r.score<5?'#aa3732':r.score<6.5?'#ae8c55':'#54816a'}}/>{mean!==null&&<b style={{left:mean*10+'%'}}/>}</div><strong>{scoreText(r.score)}</strong></div>)}</div>{!visible.length&&<p className="wla-note">Chưa có điểm</p>}<p className="wla-note">{num(scored.length)} / {num(rows.length)} học sinh có điểm · TB nhóm {scoreText(mean)}</p></aside>
}
function download(rows,term,week){
 const esc=x=>'"'+String(x??'').replace(/^[=+@\-\t\r]/,"'$&").replaceAll('"','""')+'"';
 const csv=[['Phạm vi dữ liệu','Họ và tên','Lớp','Bài đã mở/ghi nhận','Bài hoàn thành','Điểm TB /10','Thời lượng TB (giây)','Bài còn lại','Điểm HK I','Điểm HK II','Chênh lệch HK II − HK I'],...rows.map(r=>['Kết quả học tập hợp lệ',r.name,r.class_name,r.assigned,r.completed,r.score==null?'':Math.round(r.score*100)/100,r.duration==null?'':Math.round(r.duration),Math.max(0,r.assigned-r.completed),r.score1,r.score2,r.score1!=null&&r.score2!=null?Math.round((r.score2-r.score1)*100)/100:''])].map(r=>r.map(esc).join(',')).join('\r\n');
 const url=URL.createObjectURL(new Blob(['\ufeff',csv],{type:'text/csv;charset=utf-8'}));const a=document.createElement('a');a.href=url;a.download='Thong-ke-'+(term==='all'?'Ca-nam':'HK'+term)+'-'+(week?'Tuan-'+week:'Tat-ca-tuan')+'.csv';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
}
export default function WeeklyLearningAnalytics({revision=0}){
 const [teacher,setTeacher]=useState(''),[teachers,setTeachers]=useState([]),[term,setTerm]=useState('all'),[week,setWeek]=useState(0),[grade,setGrade]=useState(''),[cls,setCls]=useState(''),[search,setSearch]=useState(''),[tab,setTab]=useState('overview'),[compare,setCompare]=useState('classes'),[data,setData]=useState(null),[loading,setLoading]=useState(true),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[page,setPage]=useState(0),[onlyMissing,setOnlyMissing]=useState(false);
 useEffect(()=>{let alive=true;setLoading(true);setError('');setData(null);if(!supabase){setError('Chưa kết nối cơ sở dữ liệu.');setLoading(false);return;}
  Promise.all(requestedTerms(term,week).map(async scope=>{const {data,error}=await supabase.rpc('bes_weekly_teacher_dashboard',{p_year:schoolYearInVietnam(),p_term:scope.term,p_week:scope.week,p_grade:grade,p_class:cls,p_teacher:teacher||null});if(error)throw error;if(data?.assignment_source!=='brian-team-master-v2')throw Error('Chưa xác minh được nguồn thống kê chuẩn Brian Team.');if(!data?.official)throw Error('Không tải được thống kê');if(!Object.hasOwn(data.official.summary||{},'score_n'))throw Error('Dữ liệu thống kê chưa sẵn sàng.');return {...data,term:scope.term}})).then(results=>{if(!alive)return;setTeachers(results[0]?.teachers||[]);setData(combineTerms(results))}).catch(e=>{if(alive)setError(e.message||'Không tải được thống kê')}).finally(()=>{if(alive)setLoading(false)});return()=>{alive=false}},[term,week,grade,cls,revision,refresh,teacher]);
 useEffect(()=>{
   let timer;
   const refreshMaster=()=>{clearTimeout(timer);timer=setTimeout(()=>setRefresh(value=>value+1),250)};
   window.addEventListener('bes-class-roster-updated',refreshMaster);
   window.addEventListener('bes-school-class-registry-updated',refreshMaster);
   window.addEventListener('focus',refreshMaster);
   return ()=>{clearTimeout(timer);window.removeEventListener('bes-class-roster-updated',refreshMaster);window.removeEventListener('bes-school-class-registry-updated',refreshMaster);window.removeEventListener('focus',refreshMaster)};
 },[]);
  useEffect(() => {
   const defaultTeacher = teachers.find(
     t => t.name?.trim() === 'Nguyễn Anh Tuấn'
   );
   if (defaultTeacher) {
     setTeacher(defaultTeacher.id);
   }
 }, [teachers.length]);
const activeTeacher=teachers.find(t=>t.id===teacher),gradeOptions=teacher?[...new Set((activeTeacher?.classes||[]).map(c=>c.split('.')[0]))].sort():['10','11','12'];
 const s=data?.summary||{},all=data?.students||[],choices=data?.choices||[];
 const rows=useMemo(()=>all.filter(r=>!search||((r.name+' '+r.class_name).toLocaleLowerCase('vi-VN')).includes(search.trim().toLocaleLowerCase('vi-VN'))).filter(r=>!onlyMissing||Number(r.assigned)>Number(r.completed)),[all,search,onlyMissing]);
 useEffect(()=>setPage(0),[term,week,grade,cls,search,onlyMissing,refresh,teacher]);
 const terms=term==='all'?['1','2']:[term],visibleTerms=requestedTerms(term,week).map(t=>t.term);
 const chooseTab=id=>{setTab(id);if(id==='semester')setWeek(0);if(id==='week'&&!week)setWeek(1);if(id==='grade')setCompare('grades');if(id==='class')setCompare('classes');if(id==='student')setOnlyMissing(false)};
 const selectGroup=label=>{if(compare==='grades'){setGrade(label);setCls('')}else{setGrade(label.split('.')[0]);setCls(label)}};
 const scope=(term==='all'?'Cả năm (HK I + HK II)':termName(term))+(week?' · Tuần '+week:'');
 const weekOptions=term==='all'?Array.from({length:42},(_,i)=>i+1):W;
 const hist=distribution(all),histMax=Math.max(4,Math.ceil(Math.max(0,...hist.map(r=>r.value))/4)*4);
 const compared=data?comparison(data,compare,grade,cls):[],tm1=data?termMetrics(data,'1'):[],tm2=data?termMetrics(data,'2'):[];
 const tableTerm=term==='all'&&!week?'Cả năm':'Điểm TB';
 return <section className="wla wla-v2" aria-label="Thống kê học tập">
 <div className="wla-filter wla-teacher-filter"><label className="wla-teacher-field"><Icon name="users"/><span>Giáo viên<select value={teacher} onChange={e=>{setTeacher(e.target.value);setGrade('');setCls('')}}><option value="">Tất cả giáo viên</option>{teachers.map(t=><option key={t.id} value={t.id} disabled={!t.classes?.length}>{t.name+(!t.classes?.length?' (chưa phân công lớp)':'')}</option>)}</select></span></label><label><Icon name="book"/><span>Học kỳ<select value={term} onChange={e=>{setTerm(e.target.value);setWeek(0)}}><option value="all">Cả năm (HK I + HK II)</option><option value="1">Học kỳ I</option><option value="2">Học kỳ II</option></select></span></label><label><Icon name="calendar"/><span>Tuần<select value={week} onChange={e=>setWeek(+e.target.value)}><option value="0">Tất cả tuần</option>{weekOptions.map(w=><option value={w} key={w}>{term==='all'?(w>21?'HK II · Tuần '+(w-21):'HK I · Tuần '+w):'Tuần '+w}</option>)}</select></span></label><label><Icon name="layers"/><span>Khối<select value={grade} onChange={e=>{setGrade(e.target.value);setCls('')}}><option value="">Tất cả khối</option>{gradeOptions.map(g=><option key={g} value={g}>Khối {g}</option>)}</select></span></label><label><Icon name="users"/><span>Lớp<select value={cls} onChange={e=>{setCls(e.target.value);if(e.target.value)setGrade(e.target.value.split('.')[0])}}><option value="">Tất cả lớp</option>{[...new Set([...(cls?[cls]:[]),...choices])].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true})).map(c=><option key={c}>{c}</option>)}</select></span></label><div className="wla-actions"><button type="button" onClick={()=>setRefresh(v=>v+1)} title="Làm mới" aria-label="Làm mới">↻</button><button type="button" className="wla-primary" disabled={loading||!data} onClick={()=>download(rows,term,week)}><Icon name="download"/>Xuất CSV</button><button type="button" disabled={loading||!data} onClick={()=>window.print()}><Icon name="print"/>In báo cáo</button></div></div>
 {activeTeacher&&<div className="wla-teacher-classes"><strong>{activeTeacher.name}</strong><span>{activeTeacher.classes.length} lớp</span>{activeTeacher.classes.map(c=><button key={c} type="button" aria-pressed={cls===c} onClick={()=>{setGrade(cls===c?'':c.split('.')[0]);setCls(cls===c?'':c)}}>{c}</button>)}</div>}
 <nav className="wla-tabs" aria-label="Góc nhìn thống kê">{[['overview','chart','Tổng quan'],['semester','book','Theo học kỳ'],['week','calendar','Theo tuần'],['grade','layers','Theo khối'],['class','users','Theo lớp'],['student','users','Học sinh']].map(([id,icon,label])=><button type="button" key={id} aria-pressed={tab===id} onClick={()=>chooseTab(id)}><Icon name={icon}/>{label}</button>)}</nav>
 {loading&&<p className="wla-notice" role="status">Đang tổng hợp thống kê…</p>}{error&&<p className="wla-notice wla-error" role="alert">{error}</p>}
 {!loading&&data&&<>
 <div className="wla-card wla-v2-kpis"><div className="wla-v2-hero-score"><div><Icon name="chart"/><span>Điểm trung bình</span></div><strong>{scoreText(s.score)} <small>/ 10</small></strong><small>{scope}</small></div><div><span><Icon name="users"/>Học sinh có điểm</span><strong>{num(s.scored)} / {num(s.students)}</strong></div><div><span><Icon name="target"/>Tỷ lệ hoàn thành</span><strong>{pct(rate(s))}</strong></div><div><span><Icon name="check"/>Kết quả ghi nhận</span><strong>{num(s.completed)}</strong></div></div>
 <div className="wla-v2-primary-charts"><article className="wla-card"><h3><Icon name="chart"/>Diễn biến điểm trung bình theo tuần</h3><ScoreTimeline rows={data.weekly} term={term} week={week}/></article><article className="wla-card"><h3><Icon name="chart"/>Phân bố điểm học sinh</h3><ColumnChart items={hist} max={histMax} empty={!s.scored} integer label="Phân bố điểm học sinh"/><p className="wla-note">{num(s.scored)} / {num(s.students)} học sinh có điểm</p></article></div>

<div className="wla-v2-secondary-charts">
  <article className="wla-card">
    <header>
      <h3>
        <Icon name="layers"/>
        {compare==='classes'?'So sánh điểm theo lớp':'So sánh điểm theo khối'}
      </h3>
      <div className="wla-switch">
        {[['classes','Theo lớp'],['grades','Theo khối']].map(([id,label])=>(
          <button key={id} type="button" aria-pressed={compare===id} onClick={()=>setCompare(id)}>
            {label}
          </button>
        ))}
      </div>
    </header>
    <Legend terms={visibleTerms}/>
    <GroupBars rows={compared} terms={visibleTerms} onSelect={selectGroup} group={compare}/>
  </article>

  <article className="wla-card">
    <h3><Icon name="calendar"/>Điểm theo ngày trong tuần</h3>
    <ColumnChart
      items={data.daily.map((r,i)=>({
        label:shortDays[i],
        value:validScore(r.score)
      }))}
      label="Điểm theo ngày trong tuần"
    />
  </article>

  <article className="wla-card">
    <h3><Icon name="calendar"/>So sánh điểm giữa các tuần</h3>
    <ColumnChart
      items={data.weekly
        .filter(w=>(term==='all'||w.term===term)&&validScore(w.score)!==null)
        .sort((a,b)=>Number(a.term)-Number(b.term)||a.week-b.week)
        .slice(-8)
        .map(w=>({
          label:'T'+(term==='all'&&w.term==='2'?21+w.week:w.week),
          value:validScore(w.score),
          color:'#397b5d'
        }))}
      label="So sánh điểm giữa các tuần"
    />
    <p className="wla-note">
      Tối đa 8 tuần gần nhất có dữ liệu điểm trong phạm vi đã chọn.
    </p>
  </article>
</div>
  <WeeklyHeatmap
  students={rows}
  weekly={data.weekly}
  term={term}
/>
 <div className="wla-v2-lower"><article className="wla-card wla-students"><header><h3><Icon name="users"/>Kết quả theo học sinh</h3><div className="wla-search-visible"><Icon name="search"/><input type="search" aria-label="Tìm học sinh hoặc lớp…" placeholder="Tìm học sinh hoặc lớp…" value={search} onChange={e=>setSearch(e.target.value)}/></div><label><input type="checkbox" checked={onlyMissing} onChange={e=>setOnlyMissing(e.target.checked)}/> Còn bài</label></header><div className="wla-table-wrap"><table><thead><tr>{['STT','Họ và tên','Lớp',...(term==='all'?['HK I','HK II']:[]),tableTerm,...(term==='all'?['Chênh lệch']:[]),'Xu hướng điểm'].map(h=><th key={h}>{h}</th>)}</tr></thead><tbody>{rows.slice(page*15,page*15+15).map((r,i)=><tr key={studentKey(r)}><td>{page*15+i+1}</td><td title={r.name}>{r.name}</td><td>{r.class_name}</td>{term==='all'&&<><td>{scoreText(r.score1)}</td><td>{scoreText(r.score2)}</td></>}<td className="wla-v2-score-cell">{scoreText(r.score)}</td>{term==='all'&&<td className={r.score1!=null&&r.score2!=null?(r.score2>=r.score1?'wla-v2-up':'wla-v2-down'):''}>{deltaText(r.score1,r.score2)}</td>}<td><Sparkline scores={r.weekScores} term={term}/></td></tr>)}</tbody></table>{!rows.length&&<p className="wla-notice">Không có học sinh phù hợp.</p>}</div><footer><span>{num(rows.length)} học sinh phù hợp</span><button type="button" disabled={!page} onClick={()=>setPage(v=>v-1)}>←</button><span>{page+1} / {Math.max(1,Math.ceil(rows.length/15))}</span><button type="button" disabled={(page+1)*15>=rows.length} onClick={()=>setPage(v=>v+1)}>→</button></footer></article><Rank rows={rows}/></div>
 <p className="wla-note">Chỉ sử dụng điểm từ kết quả hợp lệ trong thống kê hiện tại. Không tính dữ liệu dự kiến hoặc mô phỏng. Điểm cả năm tính theo toàn bộ lượt có điểm; không quy đổi sang điểm tổng kết môn.</p>
 </>}
 </section>
}
