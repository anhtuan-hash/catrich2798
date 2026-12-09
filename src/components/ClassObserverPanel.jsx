import React,{useEffect,useState} from 'react';
import {LockKeyhole,Eye,RefreshCcw} from 'lucide-react';
import {supabase} from '../utils/supabase.js';

function valueLabel(v){
 if(v===null||v===undefined||v==='')return '—';
 if(typeof v==='string'||typeof v==='number')return String(v);
 if(Array.isArray(v))return v.map(valueLabel).join(' · ');
 if(typeof v==='object')return Object.values(v).map(valueLabel).join(' · ');
 return '—';
}
function ReadTable({headers,rows,empty}){
 return <div style={{overflow:'auto',maxHeight:'340px'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
 <thead style={{position:'sticky',top:0,background:'var(--surface,#f8f6f0)'}}><tr>{headers.map((h,i)=><th key={i} style={{padding:8,textAlign:'left',whiteSpace:'nowrap',borderBottom:'1px solid #d5d0c8'}}>{h}</th>)}</tr></thead>
 <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} style={{padding:8,borderBottom:'1px solid #e3ded5',whiteSpace:j===0?'nowrap':'normal'}}>{valueLabel(v)}</td>)}</tr>)}</tbody></table>
 {!rows.length&&<p style={{padding:12}}>{empty}</p>}</div>;
}
export default function ClassObserverPanel({currentUser,kind,language='vi'}){
 const vi=language!=='en';
 const tr=(a,b)=>vi?a:b;
 const empty=tr('Chưa có dữ liệu đã lưu.','No saved data.');
 const eligible=currentUser?.provider==='supabase'&&String(currentUser?.email||'').toLowerCase()==='vanthanhpek@accounts.brianenglish.studio';
 const [catalog,setCatalog]=useState(null),[selected,setSelected]=useState(''),[detail,setDetail]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[semester,setSemester]=useState('semester1');
 useEffect(()=>{
  if(!eligible)return;let active=true;
  setCatalog(null);setDetail(null);setSelected('');setError('');
  supabase.rpc('av_class_observation',{p_kind:kind,p_class:null}).then(({data,error})=>{if(!active)return;if(error)setError(tr('Không tải được danh sách quan sát.','Could not load observed classes.'));else setCatalog(data);}).catch(()=>{if(active)setError(tr('Không tải được danh sách quan sát.','Could not load observed classes.'));});
  return()=>{active=false};
 },[eligible,kind,currentUser?.id,refresh,language]);
 useEffect(()=>{
  if(!eligible||!catalog?.allowed||!selected)return;
  let active=true;setBusy(true);setDetail(null);setError('');
  supabase.rpc('av_class_observation',{p_kind:kind,p_class:selected}).then(({data,error})=>{if(!active)return;if(error)setError(tr('Không thể đọc dữ liệu lớp hoặc lớp không còn được phân công.','Class unavailable or no longer assigned.'));else setDetail(data);}).catch(()=>{if(active)setError(tr('Không thể tải dữ liệu lớp.','Could not load class data.'));}).finally(()=>{if(active)setBusy(false)});
  return()=>{active=false};
 },[eligible,catalog,selected,kind,language]);
 if(!eligible||catalog?.allowed===false)return null;
 const students=detail?.students||[],names=Object.fromEntries(students.map(s=>[s.id,s.name]));
 const grades=Object.entries(detail?.grades||{});
 const rotationRequired=catalog?.rotationRequired||detail?.rotationRequired;
 return <section aria-label={tr('Lớp của Admin — chỉ xem','Admin classes — read only')} style={{margin:'10px 0',padding:16,border:'1px solid #bcb3a2',borderRadius:12,background:'var(--surface,#faf8f3)',color:'var(--text,#203341)',display:'grid',gap:10}}>
 <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}><Eye size={18}/><strong>{kind==='homeroom'?tr('Lớp chủ nhiệm của Admin','Admin homeroom classes'):tr('Lớp bộ môn của Admin','Admin subject classes')}</strong><span style={{display:'inline-flex',alignItems:'center',gap:4,fontSize:12,marginLeft:'auto'}}><LockKeyhole size={14}/> {tr('Chỉ xem','Read only')}</span><button type="button" onClick={()=>setRefresh(n=>n+1)} title={tr('Tải lại danh sách','Refresh class list')} aria-label={tr('Tải lại danh sách','Refresh class list')}><RefreshCcw size={16}/></button></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{(catalog?.classes||[]).map(name=><button type="button" key={name} aria-pressed={selected===name} onClick={()=>setSelected(old=>old===name?'':name)} style={{padding:'8px 14px',border:'1px solid #c5b8a9',borderRadius:7,background:selected===name?'#9d2831':'transparent',color:selected===name?'white':'inherit',cursor:'pointer'}}>{tr('Lớp','Class')} {name}</button>)}</div>
 {rotationRequired&&<p style={{fontSize:13,margin:0}}>{tr('Hãy đổi mật khẩu tạm để xem dữ liệu học sinh. Bạn có thể tiếp tục sử dụng các chức năng khác theo quyền hiện tại.','Change your temporary password to view student data. Other currently authorized features remain available.')}</p>}
 {!catalog&&!error&&<small>{tr('Đang tải lớp được phân công…','Loading assigned classes…')}</small>}
 {catalog?.allowed&&!catalog.classes?.length&&<small>{tr('Admin chưa có lớp được phân công.','No assigned classes.')}</small>}
 {error&&<p role="alert">{error}</p>}
 {selected&&busy&&<small role="status">{tr('Đang tải dữ liệu lớp','Loading class')} {selected}…</small>}
 {detail?.missing&&<small>{tr('Chưa có workspace đã lưu cho lớp này.','No saved workspace for this class.')}</small>}
 {detail?.className&&!rotationRequired&&<><div><strong>{tr('Lớp','Class')} {detail.className} · {students.length} {tr('học sinh','students')}</strong><small style={{display:'block'}}>{tr('Dữ liệu trực tiếp · chỉ đọc','Live data · read only')}</small></div>
 {kind==='homeroom'?<>
 <ReadTable empty={empty} headers={['#',tr('Họ và tên','Full name')]} rows={students.map((s,i)=>[i+1,s.name])}/>
 <details><summary>{tr('Điểm danh đã lưu','Saved attendance')}</summary><ReadTable empty={empty} headers={[tr('Học sinh','Student'),tr('Ngày','Date'),tr('Buổi','Session'),tr('Trạng thái','Status')]} rows={(detail.attendance||[]).map(a=>[names[a.studentId]||tr('Học sinh','Student'),a.date,a.session,a.status])}/></details>
 <details><summary>{tr('Rèn luyện đã lưu','Saved conduct records')}</summary><ReadTable empty={empty} headers={[tr('Học sinh','Student'),tr('Ngày','Date'),tr('Nội dung','Record'),tr('Điểm trừ','Deduction'),tr('Điểm cộng','Bonus')]} rows={(detail.conduct||[]).map(a=>[names[a.studentId]||tr('Học sinh','Student'),a.date,a.title,a.deduction,a.bonus])}/></details>
 </>:<>
 <label>{tr('Học kỳ','Semester')} <select value={semester} onChange={e=>setSemester(e.target.value)}><option value="semester1">I</option><option value="semester2">II</option></select></label>
 {!grades.length&&<p>{tr('Chưa có bảng điểm đã lưu.','No saved gradebook.')}</p>}
 {grades.map(([id,subject])=>{const sem=subject.semesters?.[semester]||{},regular=Array.isArray(sem.regular)?sem.regular:[];return <details key={id} open><summary>{subject.name||id}</summary><ReadTable empty={empty} headers={[tr('Học sinh','Student'),...regular.map((_,i)=>tr('TX','Regular')+' '+(i+1)),tr('Giữa kỳ','Midterm'),tr('Cuối kỳ','Final')]} rows={students.map(s=>[s.name,...regular.map(r=>r.scores?.[s.id]),sem.midterm?.scores?.[s.id],sem.final?.scores?.[s.id]])}/></details>})}
 </>}
 </>}
 </section>;
}
