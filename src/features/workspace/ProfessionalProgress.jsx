import React,{useMemo,useState} from 'react';
import {UsersRound,Download,Search,ChevronRight} from 'lucide-react';
export default function ProfessionalProgress({rows,nameFor,selected,onSelect,onExport,language}){
 const en=language==='en',tr=(vi,e)=>en?e:vi;
 const [q,setQ]=useState('');
 const visible=useMemo(()=>rows.filter(p=>nameFor(p.id).toLocaleLowerCase().includes(q.trim().toLocaleLowerCase())),[rows,nameFor,q]);
 return <section className="aws-progress">
  <header><div><h3><UsersRound size={18}/>{tr('Tiến độ theo giáo viên','Teacher progress')}</h3><small>{tr('Chỉ tính nhiệm vụ bạn quản lý đã tải; không gồm bản nháp, hồ sơ đã hủy hoặc lưu trữ.','Loaded items you manage only; excludes drafts, archived and cancelled items.')}</small></div><button disabled={!rows.length} onClick={onExport}><Download size={15}/>CSV</button></header>
  <div className="aws-progress-toolbar"><label><Search size={15}/><input aria-label={tr('Tìm giáo viên','Find teacher')} value={q} onChange={e=>setQ(e.target.value)} placeholder={tr('Tìm giáo viên','Find teacher')}/></label>{selected&&<button onClick={()=>onSelect('')}>{tr('Bỏ lọc giáo viên','Clear teacher filter')}</button>}</div>
  {visible.length?<div className="aws-progress-scroll"><table><thead><tr><th>{tr('Giáo viên','Teacher')}</th><th>{tr('Đã giao','Assigned')}</th><th>{tr('Chờ duyệt','Review')}</th><th>{tr('Quá hạn','Overdue')}</th><th>{tr('Tiến độ','Progress')}</th><th>{tr('Hồ sơ','Records')}</th></tr></thead><tbody>{visible.map(p=><tr key={p.id} data-selected={selected===p.id}><td><strong>{nameFor(p.id)}</strong><small>{p.done}/{p.total} {tr('hoàn thành','done')}</small></td><td>{p.total}</td><td>{p.review}</td><td className={p.overdue?'aws-overdue':''}>{p.overdue}</td><td><div className="aws-person-progress" role="progressbar" aria-label={nameFor(p.id)} aria-valuemin={0} aria-valuemax={100} aria-valuenow={p.percent}><span style={{width:p.percent+'%'}}/></div><small>{p.percent}%</small></td><td><button aria-pressed={selected===p.id} onClick={()=>onSelect(selected===p.id?'':p.id)}>{tr('Xem','View')}<ChevronRight size={13}/></button></td></tr>)}</tbody></table></div>:<p className="aws-empty">{tr('Chưa có giáo viên trong phạm vi công việc đã tải.','No teachers in the loaded work items.')}</p>}
 </section>;
}
