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
function ReadTable({headers,rows}){
 return <div style={{overflow:'auto',maxHeight:'340px'}}><table style={{width:'100%',borderCollapse:'collapse',fontSize:13}}>
 <thead style={{position:'sticky',top:0,background:'var(--surface,#f8f6f0)'}}><tr>{headers.map((h,i)=><th key={i} style={{padding:8,textAlign:'left',whiteSpace:'nowrap',borderBottom:'1px solid #d5d0c8'}}>{h}</th>)}</tr></thead>
 <tbody>{rows.map((row,i)=><tr key={i}>{row.map((v,j)=><td key={j} style={{padding:8,borderBottom:'1px solid #e3ded5',whiteSpace:j===0?'nowrap':'normal'}}>{valueLabel(v)}</td>)}</tr>)}</tbody></table>
 {!rows.length&&<p style={{padding:12}}>Chưa có dữ liệu đã lưu.</p>}</div>;
}
export default function ClassObserverPanel({currentUser,kind}){
 const eligible=currentUser?.provider==='supabase'&&String(currentUser?.email||'').toLowerCase()==='vanthanhpek@accounts.brianenglish.studio';
 const [catalog,setCatalog]=useState(null),[selected,setSelected]=useState(''),[detail,setDetail]=useState(null),[busy,setBusy]=useState(false),[error,setError]=useState(''),[refresh,setRefresh]=useState(0),[semester,setSemester]=useState('semester1');
 useEffect(()=>{
  if(!eligible)return;let active=true;
  setCatalog(null);setDetail(null);setSelected('');setError('');
  supabase.rpc('av_class_observation',{p_kind:kind,p_class:null}).then(({data,error})=>{if(!active)return;if(error)setError('Không tải được danh sách quan sát.');else setCatalog(data);}).catch(()=>{if(active)setError('Không tải được danh sách quan sát.');});
  return()=>{active=false};
 },[eligible,kind,currentUser?.id,refresh]);
 useEffect(()=>{
  if(!eligible||!catalog?.allowed||!selected)return;
  let active=true;setBusy(true);setDetail(null);setError('');
  supabase.rpc('av_class_observation',{p_kind:kind,p_class:selected}).then(({data,error})=>{if(!active)return;if(error)setError('Không thể đọc dữ liệu lớp hoặc lớp không còn được phân công.');else setDetail(data);}).catch(()=>{if(active)setError('Không thể tải dữ liệu lớp.');}).finally(()=>{if(active)setBusy(false)});
  return()=>{active=false};
 },[eligible,catalog,selected,kind]);
 if(!eligible||catalog?.allowed===false)return null;
 const students=detail?.students||[],names=Object.fromEntries(students.map(s=>[s.id,s.name]));
 const grades=Object.entries(detail?.grades||{});
 const rotationRequired=catalog?.rotationRequired||detail?.rotationRequired;
 return <section aria-label="Lớp của Admin — chỉ xem" style={{margin:'10px 0',padding:16,border:'1px solid #bcb3a2',borderRadius:12,background:'var(--surface,#faf8f3)',color:'var(--text,#203341)',display:'grid',gap:10}}>
 <div style={{display:'flex',alignItems:'center',gap:8,flexWrap:'wrap'}}><Eye size={18}/><strong>{kind==='homeroom'?'Lớp chủ nhiệm của Admin':'Lớp bộ môn của Admin'}</strong><span style={{display:'inline-flex',alignItems:'center',gap:4,fontSize:12,marginLeft:'auto'}}><LockKeyhole size={14}/> Chỉ xem</span><button type="button" onClick={()=>setRefresh(n=>n+1)} title="Tải lại danh sách" aria-label="Tải lại danh sách"><RefreshCcw size={16}/></button></div>
 <div style={{display:'flex',gap:8,flexWrap:'wrap'}}>{(catalog?.classes||[]).map(name=><button type="button" key={name} aria-pressed={selected===name} onClick={()=>setSelected(old=>old===name?'':name)} style={{padding:'8px 14px',border:'1px solid #c5b8a9',borderRadius:7,background:selected===name?'#9d2831':'transparent',color:selected===name?'white':'inherit',cursor:'pointer'}}>Lớp {name}</button>)}</div>
 {rotationRequired&&<p style={{fontSize:13,margin:0}}>Hãy đổi mật khẩu tạm để xem dữ liệu học sinh. Bạn có thể tiếp tục sử dụng các chức năng khác theo quyền hiện tại.</p>}
 {!catalog&&!error&&<small>Đang tải lớp được phân công…</small>}
 {catalog?.allowed&&!catalog.classes?.length&&<small>Admin chưa có lớp được phân công.</small>}
 {error&&<p role="alert">{error}</p>}
 {selected&&busy&&<small role="status">Đang tải dữ liệu lớp {selected}…</small>}
 {detail?.missing&&<small>Chưa có workspace đã lưu cho lớp này.</small>}
 {detail?.className&&!rotationRequired&&<><div><strong>Lớp {detail.className} · {students.length} học sinh</strong><small style={{display:'block'}}>Dữ liệu trực tiếp · chỉ đọc</small></div>
 {kind==='homeroom'?<>
 <ReadTable headers={['STT','Họ và tên']} rows={students.map((s,i)=>[i+1,s.name])}/>
 <details><summary>Điểm danh đã lưu</summary><ReadTable headers={['Học sinh','Ngày','Buổi','Trạng thái']} rows={(detail.attendance||[]).map(a=>[names[a.studentId]||'Học sinh',a.date,a.session,a.status])}/></details>
 <details><summary>Rèn luyện đã lưu</summary><ReadTable headers={['Học sinh','Ngày','Nội dung','Điểm trừ','Điểm cộng']} rows={(detail.conduct||[]).map(a=>[names[a.studentId]||'Học sinh',a.date,a.title,a.deduction,a.bonus])}/></details>
 </>:<>
 <label>Học kỳ <select value={semester} onChange={e=>setSemester(e.target.value)}><option value="semester1">I</option><option value="semester2">II</option></select></label>
 {!grades.length&&<p>Chưa có bảng điểm đã lưu.</p>}
 {grades.map(([id,subject])=>{const sem=subject.semesters?.[semester]||{},regular=Array.isArray(sem.regular)?sem.regular:[];return <details key={id} open><summary>{subject.name||id}</summary><ReadTable headers={['Học sinh',...regular.map((_,i)=>'TX '+(i+1)),'Giữa kỳ','Cuối kỳ']} rows={students.map(s=>[s.name,...regular.map(r=>r.scores?.[s.id]),sem.midterm?.scores?.[s.id],sem.final?.scores?.[s.id]])}/></details>})}
 </>}
 </>}
 </section>;
}
