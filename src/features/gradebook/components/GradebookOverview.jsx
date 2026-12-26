import React,{useMemo,useState} from 'react';
import { UsersRound, BookOpen, BarChart3, Trophy, PieChart, TrendingUp, ChartColumn, Lightbulb, Grid2X2 } from 'lucide-react';
import { MetricCard } from './Primitives.jsx';
import { buildOverview, buildMockProgressMap, selectMockProgressGroup } from '../../../utils/gradebookOverview.js';
import { gradeRoundScore,gradeScoreNumber,gradeSemesterAverage } from '../../../utils/homeroomGradebookExport.js';
import './GradebookOverview.css';
const names=['TX1','TX2','TX3','TX4','GK','CK'];
const ids=['regular-0','regular-1','regular-2','regular-3','midterm','final'];
const bands=['8.5–10','7–<8.5','5.5–<7','0–<5.5'];
const colors=['#12627a','#55bdc4','#f0c85c','#df7168'];
const fmt=n=>n===null?'—':n.toLocaleString('vi-VN',{maximumFractionDigits:1,minimumFractionDigits:1});
const pct=(n,d)=>d?Math.round(n/d*100):0;
const title=(Icon,label)=><h3><Icon size={18} aria-hidden="true"/>{label}</h3>;
function Legend(){return <div className="aug-ov-legend">{bands.map((b,i)=><span key={b}><i style={{background:colors[i]}}/>{b}</span>)}</div>;}
function Empty(){return <p className="aug-ov-empty">Chưa có dữ liệu điểm</p>;}

const signed=n=>n===null?'—':(n>0?'+':'')+n.toLocaleString('vi-VN',{maximumFractionDigits:2});
const direction=n=>n===null?'missing':n>0?'up':n<0?'down':'same';
const arrow=n=>n===null?'':n>0?' ↑':n<0?' ↓':' =';

const trendInk={up:'#18814f',down:'#b33231',same:'#b58a1d',missing:'#8d9394'};
const trendLabel={up:'Tăng',down:'Giảm',same:'Không đổi',missing:'Chưa đủ điểm'};
function MockTrend({row,count,scale}){
 const trend=row.trend;
 const d=direction(row.delta);
 const width=150,height=42,pad=6,mid=height/2;
 const x=i=>pad+i*(width-2*pad)/Math.max(1,count-1);
 const y=offset=>mid-offset*(mid-5)/scale;
 const description=trend.points.map(p=>'#'+(p.index+1)+': '+signed(p.score)+' ('+signed(p.offset)+')').join(' · ');
 return <div className="aug-mock-trend">
  <svg viewBox={`0 0 ${width} ${height}`} className="aug-mock-spark" role="img" aria-label={description||trendLabel.missing}>
   <title>{description||trendLabel.missing}</title>
   <line x1={pad} y1={mid} x2={width-pad} y2={mid} stroke="#d5d1c9" strokeDasharray="2 3"/>
   {trend.segments.map(s=><line key={s.to.index} x1={x(s.from.index)} y1={y(s.from.offset)} x2={x(s.to.index)} y2={y(s.to.offset)} stroke={trendInk[direction(s.change)]} strokeWidth="1.8" strokeLinecap="round" strokeDasharray={s.gap?'3 3':undefined}/>)}
   {trend.points.map((p,i)=><circle key={p.index} cx={x(p.index)} cy={y(p.offset)} r={i===0?2.8:3.1} fill={i===0?'#fffdf9':trendInk[direction(trend.segments[i-1].change)]} stroke={i===0?trendInk.missing:undefined} strokeWidth="1.5"><title>{'#'+(p.index+1)+': '+signed(p.score)+' · '+signed(p.offset)}</title></circle>)}
  </svg>
  <span className="aug-mock-trend-label" data-direction={d}>{trendLabel[d]}{row.delta===null?'':' '+signed(row.delta)}</span>
 </div>;
}

function MockProgressMap({groups,onNavigate}){
 const [selection,setSelection]=useState('');
 const [filter,setFilter]=useState('all');
 const [query,setQuery]=useState('');
 const group=useMemo(()=>selectMockProgressGroup(groups,selection),[groups,selection]);
 const map=useMemo(()=>buildMockProgressMap(group?.students,group?.mockExams),[group]);
 const scale=Math.max(2,...map.rows.flatMap(r=>r.trend.points.map(p=>Math.abs(p.offset))));
 const rows=map.rows.filter(r=>(filter==='all'||direction(r.delta)===filter)&&r.name.toLocaleLowerCase('vi').includes(query.trim().toLocaleLowerCase('vi')));
 return <section className="ags-card aug-mock-map" aria-label="Bản đồ tiến bộ sau các lần thi thử">
  <div className="aug-mock-map-head">{title(TrendingUp,'Bản đồ tiến bộ sau các lần thi thử')}{groups.length>0&&<label><span>Lớp / Môn</span><select aria-label="Lớp và môn thi thử" value={group?.key||''} onChange={e=>{setSelection(e.target.value);setFilter('all');setQuery('')}}>{groups.map(g=><option key={g.key} value={g.key}>{g.className} · {g.subject}</option>)}</select></label>}</div>
  {!groups.length?<p className="aug-ov-empty">Chưa có sổ thi thử trong phạm vi phân công.</p>:!map.attempts.length?<p className="aug-ov-empty">Chưa có lần thi thử nào trong sổ điểm này.</p>:<>
   <div className="aug-mock-map-summary">{[['all','Học sinh',map.rows.length],['up','Tiến bộ',map.improved],['same','Giữ nguyên',map.unchanged],['down','Giảm điểm',map.declined],['missing','Chưa đủ điểm',map.incomparable]].map(([key,label,value])=><button type="button" key={key} data-direction={key} aria-pressed={filter===key} onClick={()=>setFilter(key)}><strong>{value}</strong><span>{label}</span></button>)}<div className="aug-mock-map-mean"><strong>{signed(map.meanDelta)}</strong><span>Chênh lệch TB</span></div></div>
   <div className="aug-mock-map-tools"><div className="aug-mock-map-key"><span data-direction="up">↑ Tăng</span><span data-direction="same">= Không đổi</span><span data-direction="down">↓ Giảm</span><span data-direction="missing">— Chưa có điểm / mốc đầu</span></div><input type="search" aria-label="Tìm học sinh trong bản đồ thi thử" placeholder="Tìm học sinh" value={query} onChange={e=>setQuery(e.target.value)}/></div>
   <div className="aug-mock-map-scroll" tabIndex={0} role="region" aria-label="Bảng tiến bộ học sinh theo lần thi"><table className="aug-mock-map-table"><thead><tr><th scope="col">Học sinh</th>{map.attempts.map((a,i)=><th scope="col" key={a.id} title={a.label}>{a.label||'Lần '+(i+1)}{a.date&&<small>{a.date.split('-').reverse().join('/')}</small>}</th>)}<th scope="col">Xu hướng</th></tr></thead><tbody>{rows.map(r=><tr key={r.id}><th scope="row">{r.name}</th>{r.scores.map((n,i)=><td key={map.attempts[i].id}><span data-direction={direction(r.changes[i])} title={n===null?'Chưa có điểm':r.changes[i]===null?'Không có điểm lần liền trước để so sánh':'Thay đổi '+signed(r.changes[i])+' điểm'}>{n===null?'—':<><b>{n.toLocaleString('vi-VN',{maximumFractionDigits:2})}</b>{r.changes[i]!==null&&<small className="aug-mock-change">{arrow(r.changes[i]).trim()} {signed(r.changes[i])}</small>}</>}</span></td>)}<td><MockTrend row={r} count={map.attempts.length} scale={scale}/></td></tr>)}</tbody></table>{!rows.length&&<p className="aug-ov-empty">Không có học sinh phù hợp.</p>}</div>
   <p className="aug-ov-caption"><span>Mức tăng giảm so với lần thi liền trước. Biểu đồ lấy lần thi thứ nhất làm mốc 0.</span>{' '}<span>Nét đứt nối các điểm thực tế qua lần thi bị thiếu. Thi thử không tính vào điểm học kỳ.</span></p>
  </>}
 </section>;
}

export default function GradebookOverview({students,semester,progress,sections,audit,onNavigate,onSection,portfolio,onOpenClass,mockExams=[],mockEligible=false}){
 const data=useMemo(()=>portfolio||buildOverview(students,semester,gradeRoundScore,gradeScoreNumber,gradeSemesterAverage),[students,semester,portfolio]);
 const total=data.rows.length, max=Math.max(1,...data.bands);
 let offset=0;
 const stops=data.bands.map((n,i)=>{const start=offset;offset+=data.count?n/data.count*100:0;return colors[i]+' '+start+'% '+offset+'%';}).join(',');
 const points=data.sections.map((s,i)=>s.mean===null?null:{x:34+i*57,y:138-s.mean*11.2,mean:s.mean,count:s.count});
 return <div className="ags-overview aug-ov">
  <div className="aug-ov-kpis">{[[total,portfolio?'Lượt học sinh theo môn':'Học sinh',UsersRound],[portfolio?portfolio.classes.length:6,portfolio?'Sổ điểm được phân công':'Thành phần điểm',BookOpen],[progress.percent+'%','Tiến độ nhập điểm',BarChart3],[fmt(data.average),'Điểm TB tạm tính',Trophy]].map(([value,label,Icon])=><MetricCard key={label} icon={Icon} value={value} label={label}/>)}</div>
  <div className="aug-ov-charts">
   <section className="ags-card aug-ov-chart">{title(PieChart,'Phân bố mức điểm')}<p className="aug-ov-caption">{data.count}/{total} · {'Học sinh có điểm'}</p>{data.count?<div className="aug-ov-donut-row"><div className="aug-ov-donut" style={{background:'conic-gradient('+stops+')'}} aria-hidden="true"><div><strong>{fmt(data.average)}</strong><small>TB</small></div></div><div className="aug-ov-donut-key">{bands.map((b,i)=><div key={b}><i style={{background:colors[i]}}/><span>{b}</span><strong>{pct(data.bands[i],data.count)}% ({data.bands[i]})</strong></div>)}</div></div>:<Empty/>}</section>
   <section className="ags-card aug-ov-chart">{title(ChartColumn,'Số học sinh theo mức điểm')}<p className="aug-ov-caption">Thống kê theo điểm TB tạm tính</p>{data.count?<div className="aug-ov-bars">{data.bands.map((n,i)=><div key={i} className="aug-ov-bar"><strong>{n}</strong><div><i style={{height:(n/max*100)+'%',background:colors[i]}}/></div><span>{bands[i]}</span></div>)}</div>:<Empty/>}</section>
   <section className="ags-card aug-ov-chart">{title(TrendingUp,'Điểm TB theo thành phần')}<p className="aug-ov-caption">Chỉ tính điểm đã nhập</p>{points.some(Boolean)?<><svg viewBox="0 0 350 168" className="aug-ov-line" role="img" aria-label={data.sections.map((s,i)=>names[i]+': '+fmt(s.mean)+' ('+s.count+'/'+total+')').join('; ')}>{[0,2.5,5,7.5,10].map(n=><g key={n}><line x1="30" x2="332" y1={138-n*11.2} y2={138-n*11.2} stroke="#dedbd2"/><text x="24" y={142-n*11.2} textAnchor="end">{n}</text></g>)}{points.map((p,i)=>p&&points[i-1]?<line key={i} x1={points[i-1].x} y1={points[i-1].y} x2={p.x} y2={p.y} stroke="#12627a" strokeWidth="2.5"/>:null)}{points.map((p,i)=><g key={i}>{p?<><circle cx={p.x} cy={p.y} r="4" fill="#12627a"><title>{names[i]+': '+fmt(p.mean)+' ('+p.count+'/'+total+')'}</title></circle><text x={p.x} y={p.y-9} textAnchor="middle" className="aug-ov-point">{fmt(p.mean)}</text></>:null}<text x={34+i*57} y="158" textAnchor="middle">{names[i]}</text></g>)}</svg><div className="aug-ov-counts">{data.sections.map((s,i)=><span key={i}>{s.count}/{total}</span>)}</div></>:<Empty/>}</section>
  </div>
  {(portfolio||mockEligible)&&<MockProgressMap groups={portfolio?portfolio.classes.filter(c=>c.workspaceId&&c.mockEligible):[{key:'current',className:'Lớp đang mở',subject:'Thi thử',students,mockExams}]} onNavigate={onNavigate}/>}
  <div className="aug-ov-middle">
   <section className="ags-card">{title(BarChart3,'Kết quả theo thành phần điểm')}<div className="aug-ov-stacks">{data.sections.map((s,i)=><button key={i} type="button" disabled={Boolean(portfolio)} onClick={()=>onSection(ids[i])} className="aug-ov-stack" title={names[i]+': '+s.count+'/'+total}><strong>{names[i]}</strong><span className="aug-ov-track">{s.bands.map((n,b)=>n>0?<i key={b} style={{width:(n/total*100)+'%',background:colors[b]}} title={bands[b]+': '+n}>{n/total>=.13?pct(n,total)+'%':''}</i>:null)}</span><small>{s.count}/{total}</small></button>)}</div><Legend/><p className="aug-ov-caption">Phần nền nhạt: chưa có điểm</p></section>
   <section className="ags-card">{title(Lightbulb,'Nhận định nhanh')}<div className="aug-ov-insights">{[[progress.percent+'%','Tiến độ nhập điểm'],[data.complete+'/'+total,'Đủ 6 thành phần điểm'],[data.count+'/'+total,'Học sinh có điểm'],[data.count?String(data.bands[3]):'—','Điểm TB tạm tính dưới 5,5']].map(([v,l])=><div key={l}><strong>{v}</strong><span>{l}</span></div>)}</div><p className="aug-ov-caption">Điểm TB tạm tính theo hệ số hiện có; không phải xếp loại học kỳ. Tiến độ tổng hợp = số ô điểm đã nhập / số ô cần nhập theo cấu hình sổ điểm; không phải tỷ lệ học sinh đủ 6 thành phần.</p></section>
  </div>
  <div className="aug-ov-middle">
   {portfolio?<section className="ags-card"><div className="ags-card-head">{title(Grid2X2,'So sánh các lớp được phân công')}</div><div className="aug-ov-heat-scroll" tabIndex={0}><table className="aug-ov-heat"><thead><tr><th>Lớp</th><th>Môn học</th><th>Học sinh</th>{names.map(n=><th key={n}>{n}</th>)}<th>TB*</th><th>Tiến độ</th></tr></thead><tbody>{portfolio.classes.map(r=><tr key={r.key}><th scope="row"><button type="button" onClick={()=>onOpenClass(r)} disabled={!r.workspaceId}>{r.className}</button></th><td>{r.subject}</td><td>{r.workspaceId?r.data.rows.length:'—'}</td>{r.data.sections.map((section,i)=><td key={i}>{fmt(section.mean)}</td>)}<td><strong>{fmt(r.data.average)}</strong></td><td>{r.workspaceId?r.percent+'%':'—'}</td></tr>)}</tbody></table></div></section>:<section className="ags-card"><div className="ags-card-head">{title(Grid2X2,'Bản đồ điểm lớp')}<button type="button" onClick={()=>onNavigate('grades')}>Mở sổ điểm →</button></div><div className="aug-ov-heat-scroll" tabIndex={0}><table className="aug-ov-heat"><thead><tr><th>Học sinh</th>{names.map(n=><th key={n}>{n}</th>)}<th>TB*</th></tr></thead><tbody>{data.rows.map(r=><tr key={r.id}><th scope="row">{r.name}</th>{[...r.values,r.average].map((n,i)=><td key={i}><span style={{background:n===null?'#edeae2':colors[n>=8.5?0:n>=7?1:n>=5.5?2:3],color:n!==null&&n>=8.5?'#fff':'#132d3b'}}>{fmt(n)}</span></td>)}</tr>)}</tbody></table></div><Legend/></section>}
   <section className="ags-card"><div className="ags-card-head"><h3>Tiến độ nhập điểm{Number.isFinite(progress.entered)&&Number.isFinite(progress.total)? <small> · {progress.entered}/{progress.total} ô điểm</small>:null}</h3>{!portfolio&&<button type="button" onClick={()=>onNavigate('grades')}>Mở sổ điểm →</button>}</div>{sections.map(s=><button type="button" className="ags-progress-row" key={s.id} disabled={Boolean(portfolio)} onClick={()=>onSection(s.id)}><span>{s.label}</span><i><b style={{width:s.percent+'%'}}/></i><strong>{s.percent}%</strong></button>)}</section>
  </div>
  <section className="ags-card"><div className="ags-card-head"><h3>Hoạt động gần đây</h3>{!portfolio&&<button type="button" onClick={()=>onNavigate('audit')}>Nhật ký →</button>}</div><div className="aug-ov-audit">{audit.slice(0,5).map((a,i)=><div key={a.id||i} className="ags-activity"><strong>{a.action==='restore'?'Khôi phục điểm':'Lưu sổ điểm'} · {a.count} thay đổi</strong><small>{new Date(a.at).toLocaleString('vi-VN')} · {a.author||'Giáo viên'}{a.className?' · '+a.className:''}</small></div>)}</div>{!audit.length?<p className="ags-muted">Chưa có nhật ký lưu điểm.</p>:null}</section>
 </div>;
}

