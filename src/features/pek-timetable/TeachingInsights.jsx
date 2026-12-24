import React,{useState} from 'react';
import {ArrowUpRight,BookOpen,Copy,Layers3,Users} from 'lucide-react';
import {classColor,PEK_DAYS} from './calendar-model.mjs';
import {slotKey,orderSlots,groupedPeriods,classContext,matchesHomeroom,subjectMatrix} from './teaching-insights.mjs';

export default function TeachingInsights({mode,selected,filtered,slots,names,week,weekday,source,homeroom,language,onSelect}){
  const vi=language!=='en',t=(a,b)=>vi?a:b;
  const weekdays=vi?['Thứ 2','Thứ 3','Thứ 4','Thứ 5','Thứ 6','Thứ 7']:['Mon','Tue','Wed','Thu','Fri','Sat'];
  const [day,setDay]=useState(PEK_DAYS.includes(weekday)?weekday:2);
  const [lessonKey,setLessonKey]=useState('');
  const [copied,setCopied]=useState('');
  const daily=orderSlots(filtered.filter(s=>s.day===day));
  const lesson=daily.find(s=>slotKey(s)===lessonKey)||daily[0];
  const context=classContext(slots,lesson);
  const className=mode==='class'?selected:lesson?.className;
  const groups=groupedPeriods(filtered,mode==='teacher'?s=>s.className:mode==='class'?s=>s.subject:s=>s.teacherId);
  const label=id=>mode==='subject'?names.get(id)||id:id;
  const time=s=>(s.shift==='S'?t('Sáng','AM'):t('Chiều','PM'))+' · '+t('Tiết','Period')+' '+s.period;
  const title=mode==='teacher'?names.get(selected):selected;
  const matrix=mode==='subject'?subjectMatrix(filtered):null;
  const rowName=s=>names.get(s.teacherId)||s.teacherId;
  const sameClass=matchesHomeroom(homeroom,className);
  async function copy(){
    const lines=[t('Phân bổ tiết theo TKB','Planned teaching coverage')+' · '+title,source,filtered.length+' '+t('tiết/tuần (theo lịch)','planned periods/week'),...groups.map(x=>label(x.id)+': '+x.periods+' '+t('tiết','periods'))];
    try{await navigator.clipboard.writeText(lines.join('\n'));setCopied(t('Đã sao chép','Copied'));}catch{setCopied(t('Không thể sao chép','Could not copy'));}
  }
  return <div className="pek-intel">
    <div className="pek-intel-head"><div><h3>{mode==='teacher'?t('Điều hành tiết dạy','Teaching brief'):mode==='class'?t('Toàn cảnh lớp học','Class overview'):t('Phân bổ giảng dạy bộ môn','Subject coverage')}</h3><p>{t('Số liệu theo thời khóa biểu đang lưu, không phải xác nhận đã dạy.','Figures reflect the saved timetable, not completed teaching.')}</p></div><button type="button" className="pek-intel-link" onClick={copy}><Copy size={15}/>{t('Sao chép tổng hợp','Copy summary')}</button><span role="status">{copied}</span></div>
    <div className="pek-intel-grid">
      <section className="pek-intel-card">
        <h4><BookOpen size={18}/>{t('Chuỗi tiết trong ngày','Daily teaching sequence')}</h4>
        <div className="pek-intel-days" aria-label={t('Chọn ngày','Choose day')}>{week.map(w=><button key={w.day} type="button" aria-pressed={day===w.day} onClick={()=>{setDay(w.day);setLessonKey('');}}><span>{weekdays[w.day-2]}</span><strong>{filtered.filter(s=>s.day===w.day).length}</strong></button>)}</div>
        {daily.length?<div className="pek-intel-list">{daily.map(s=><button key={slotKey(s)} className="pek-intel-period" type="button" aria-pressed={lesson&&slotKey(lesson)===slotKey(s)} onClick={()=>setLessonKey(slotKey(s))}><span>{time(s)}</span><strong>{mode==='class'?s.subject:s.className}</strong><small>{mode==='teacher'?s.subject:rowName(s)}</small></button>)}</div>:<p className="pek-intel-empty">{t('Không có tiết theo TKB ngày này.','No scheduled periods for this day.')}</p>}
      </section>
      <section className="pek-intel-card">
        <h4><Users size={18}/>{t('Bối cảnh lớp học','Class context')}{className?' · '+className:''}</h4>
        {context&&lesson?<><div className="pek-intel-focus"><span>{time(lesson)}</span><strong>{lesson.className} · {lesson.subject}</strong><small>{rowName(lesson)}</small></div><div className="pek-intel-neighbors">{[[t('Tiết trước trong ngày','Previous scheduled period'),context.previous],[t('Tiết sau trong ngày','Next scheduled period'),context.next]].map(([caption,s])=><div key={caption}><span>{caption}</span><strong>{s?s.subject:t('Không có','None')}</strong><small>{s?time(s)+' · '+rowName(s):'—'}</small></div>)}</div><h5>{t('Giáo viên cùng dạy lớp trong tuần','Teachers sharing this class')}</h5><div className="pek-intel-peers">{context.colleagues.map(x=><div key={x.id}><span>{names.get(x.id)||x.id}<small>{[...new Set(x.slots.map(s=>s.subject))].join(', ')}</small></span><strong>{x.periods} {t('tiết','periods')}</strong></div>)}</div>{mode!=='class'&&<button type="button" className="pek-intel-link" onClick={()=>onSelect('class',lesson.className)}>{t('Mở toàn cảnh lớp','Open class overview')} <ArrowUpRight size={16}/></button>}</>:<p className="pek-intel-empty">{t('Chọn ngày có tiết để xem bối cảnh.','Select a teaching day to see its context.')}</p>}
        {sameClass&&<div className="pek-intel-homeroom"><strong>{t('Dữ liệu chủ nhiệm Brian','Brian homeroom data')}</strong><span>{homeroom.studentCount} {t('học sinh trong hồ sơ lớp','students in class records')} · {t('Bản lưu trên thiết bị','Local summary')}</span><a href="#/homeroom">{t('Mở Chủ nhiệm','Open homeroom')} <ArrowUpRight size={14}/></a></div>}
      </section>
    </div>
    <section className="pek-intel-card pek-intel-coverage"><h4><Layers3 size={18}/>{mode==='teacher'?t('Phân bổ tiết theo lớp','Periods by class'):mode==='class'?t('Phân bổ tiết theo môn','Periods by subject'):t('Phân bổ tiết theo giáo viên','Periods by teacher')}</h4>
    {groups.length?<div className="pek-intel-bars">{groups.map(x=><div key={x.id} className="pek-intel-bar"><span>{label(x.id)}</span><div className="pek-intel-track"><div style={{width:(x.periods/Math.max(...groups.map(x=>x.periods))*100)+'%'}} data-color={classColor(x.id)}/></div><strong>{x.periods}</strong>{mode==='teacher'||mode==='subject'?<button type="button" onClick={()=>onSelect(mode==='teacher'?'class':'teacher',x.id)} aria-label={t('Xem ','View ')+label(x.id)}><ArrowUpRight size={16}/></button>:<small>{x.teachers} GV</small>}</div>)}</div>:<p>{t('Không có tiết theo TKB.','No scheduled periods.')}</p>}
    {matrix&&matrix.rows.length>0&&<><h5>{t('Ma trận giáo viên × lớp','Teacher × class matrix')}</h5><div className="pek-intel-table" tabIndex={0} aria-label={t('Ma trận phân bổ tiết','Coverage matrix')}><table><thead><tr><th scope="col">{t('Giáo viên','Teacher')}</th>{matrix.classes.map(c=><th scope="col" key={c}>{c}</th>)}<th scope="col">{t('Tổng','Total')}</th></tr></thead><tbody>{matrix.rows.map(r=><tr key={r.id}><th scope="row">{names.get(r.id)||r.id}</th>{matrix.classes.map(c=><td key={c} data-count={r.counts[c]||0}>{r.counts[c]||'–'}</td>)}<td><strong>{r.periods}</strong></td></tr>)}</tbody></table></div></>}
    </section>
  </div>;
}
