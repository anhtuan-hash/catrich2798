import React, {useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
const DEMO_EMAIL='demo@accounts.brianenglish.studio';
const OWNER='anhtuan@pek.edu.vn';
const MODULES=[
  ['ttcm','Tổ chuyên môn','Department'],['reports','Báo cáo tháng','Monthly reports'],['learning-reports','Báo cáo học tập','Learning reports'],
  ['lesson-check','Kiểm tra, đánh giá','Assessment activities'],['question-bank','Ngân hàng câu hỏi','Question bank'],['tests','Đề kiểm tra','Tests'],
  ['work-hub','Kênh công việc','Work hub'],['resources','Kho học liệu','Resources']
];
const request=async(module,workspace,offset=0)=>{
  const {data,error}=await supabase.rpc('av_admin_observer_read',{
    p_module:module,p_workspace_id:workspace?.workspace_id??null,p_class_name:workspace?.class_name??null,
    p_school_year:workspace?.school_year??null,p_offset:offset
  });
  if(error)throw error;
  return data;
};
function Value({value}){
  if(value===null||value===undefined)return <span>—</span>;
  if(typeof value!=='object')return <span style={{overflowWrap:'anywhere'}}>{String(value)}</span>;
  if(Array.isArray(value))return value.length?<ol>{value.map((v,i)=><li key={i}><Value value={v}/></li>)}</ol>:<span>—</span>;
  return <dl style={{margin:0}}>{Object.entries(value).map(([k,v])=><React.Fragment key={k}><dt style={{fontWeight:600,marginTop:8}}>{k}</dt><dd style={{marginLeft:16}}><Value value={v}/></dd></React.Fragment>)}</dl>;
}
// Pilot viewer. Only the explicitly authorized projection is loaded; the real
// auth identity, global user context, and existing app permissions never change.
export default function AdminObserverEntry({currentUser,language='vi'}){
  const vi=language!=='en';
  const tr=(a,b)=>vi?a:b;
  const eligible=currentUser?.provider==='supabase'&&currentUser?.role==='teacher'&&String(currentUser?.email||'').toLowerCase()===DEMO_EMAIL;
  const [allowed,setAllowed]=useState(false),[open,setOpen]=useState(false);
  const [classes,setClasses]=useState(null),[detail,setDetail]=useState(null),[selected,setSelected]=useState(null);
  const [error,setError]=useState(''),[busy,setBusy]=useState(false);
  const generation=useRef(0),dialog=useRef(null);
  useEffect(()=>{
    let mounted=true;setAllowed(false);setOpen(false);setClasses(null);setDetail(null);setSelected(null);
    if(eligible)request('access').then(d=>{if(mounted)setAllowed(d?.allowed===true)}).catch(()=>{});
    return()=>{mounted=false;generation.current++};
  },[eligible,currentUser?.id]);
  useEffect(()=>{
    if(open&&dialog.current&&!dialog.current.open)dialog.current.showModal();
  },[open]);
  useEffect(()=>{
    if(!eligible)return;
    const onOpen=()=>start();
    window.addEventListener('av-demo-observer-open',onOpen);
    return()=>window.removeEventListener('av-demo-observer-open',onOpen);
  },[eligible,currentUser?.id]);
  useEffect(()=>{
    if(!open)return;
    const verify=async()=>{
      const run=generation.current;
      try{
        const access=await request('access');
        if(generation.current===run&&access?.allowed!==true){
          generation.current++;setAllowed(false);setClasses(null);setDetail(null);setSelected(null);
          setBusy(false);setError(tr("Quyền quan sát đã hết hiệu lực.","Observer access has expired."));
        }
      }catch{
        if(generation.current===run){
          generation.current++;setClasses(null);setDetail(null);setSelected(null);setBusy(false);
          setError(tr("Không thể xác minh quyền quan sát.","Could not verify observer access."));
        }
      }
    };
    const timer=window.setInterval(verify,60000);
    return()=>window.clearInterval(timer);
  },[open,currentUser?.id]);
  function close(){
    generation.current++;setOpen(false);setBusy(false);setClasses(null);setDetail(null);setSelected(null);setError('');
  }
  async function start(){
    const run=++generation.current;
    setOpen(true);setBusy(true);setClasses(null);setDetail(null);setSelected(null);setError('');
    try{
      const access=await request('access');
      if(generation.current!==run)return;
      if(access?.allowed!==true){setAllowed(false);throw Error('Not authorized');}
      setAllowed(true);
      const data=await request('classes');
      if(generation.current===run)setClasses(data);
    }catch{if(generation.current===run)setError(tr("Không thể xác minh quyền hoặc tải dữ liệu.","Could not verify access or load data."));}
    finally{if(generation.current===run)setBusy(false)}
  }
  async function select(module,workspace=null,offset=0){
    const run=++generation.current;
    setSelected({module,workspace,offset});setDetail(null);setBusy(true);setError('');
    try{
      const data=await request(module,workspace,offset);
      if(generation.current===run)setDetail(data);
    }catch{if(generation.current===run){setClasses(null);setSelected(null);setError(tr("Quyền đọc hoặc dữ liệu không còn khả dụng.","Read access or data is no longer available."));}}
    finally{if(generation.current===run)setBusy(false)}
  }
  if(!eligible)return null;
  return <>
    <button type="button" onClick={start} style={{margin:'4px 12px'}} aria-label={tr("Chuyển sang chế độ quan sát quản trị","Switch to admin observer mode")}>{tr("Quan sát quản trị","Admin observer")}</button>
    {open&&<dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} onClose={close}
      aria-label={tr("Quan sát quản trị — chỉ đọc","Admin observer — read only")} style={{width:'min(1120px,95vw)',maxHeight:'90dvh',border:'1px solid #ded5c8',borderRadius:12,padding:20,background:'#faf8f4',color:'#202020',overflow:'auto'}}>
      <header style={{display:'flex',justifyContent:'space-between',gap:16,alignItems:'center',borderBottom:'1px solid #d9d0c2',paddingBottom:12}}>
        <div><strong>{tr("Quan sát quản trị · CHỈ ĐỌC","Admin observer · READ ONLY")}</strong><div>{OWNER}</div><small>{tr("Không gian quan sát dữ liệu được cấp quyền · Không chỉnh sửa","Authorized data view · No editing")}</small></div>
        <button type="button" onClick={close}>{tr("Về chế độ cá nhân","Return to personal mode")}</button>
      </header>
      {busy&&<p role="status">{tr("Đang tải dữ liệu…","Loading data…")}</p>}
      {error&&<div role="alert"><p>{error}</p><button type="button" onClick={start}>{tr("Thử lại","Retry")}</button></div>}
      {classes&&<div style={{display:'grid',gridTemplateColumns:'minmax(160px,1fr) minmax(0,3fr)',gap:16,paddingTop:12}}>
        <nav aria-label={tr("Lớp được quan sát","Observed classes")}>{['gradebook','homeroom'].map(module=><section key={module}>
          <h3>{module==='gradebook'?tr('Sổ điểm','Gradebook'):tr('Chủ nhiệm','Homeroom')}</h3>
          {(classes[module]||[]).map((w,i)=><button type="button" key={module+'-'+i} onClick={()=>select(module,w)}
            style={{display:'block',width:'100%',marginBottom:6,textAlign:'left'}}>{w.class_name} · {w.school_year}</button>)}
        </section>)}<section><h3>{tr("Quản lý chuyên môn","Academic management")}</h3>{MODULES.map(([id,label,en])=><button type="button" key={id} onClick={()=>select(id)} style={{display:'block',width:'100%',marginBottom:6,textAlign:'left'}}>{tr(label,en)}</button>)}</section></nav>
        <main aria-busy={busy}>
          {selected&&<h2>{selected.workspace ? selected.workspace.class_name+' · '+selected.workspace.school_year : MODULES.find(([id])=>id===selected.module)?.[vi?1:2]}</h2>}
          {detail&&selected?.workspace&&<>
            <p>{detail.students?.length??0} {tr('học sinh','students')}</p>
            <table style={{width:'100%',textAlign:'left'}}><thead><tr><th>{tr("STT","No.")}</th><th>{tr("Họ tên","Full name")}</th><th>{tr("Trạng thái","Status")}</th></tr></thead>
            <tbody>{(detail.students||[]).map((s,i)=><tr key={s.id??i}><td>{i+1}</td><td>{s.fullName}</td><td>{s.active===false?tr('Không hoạt động','Inactive'):tr('Đang học','Active')}</td></tr>)}</tbody></table>
            {['learningGradebook','attendance','conductRecords'].map((field,i)=><details key={field} style={{padding:12,borderBottom:'1px solid #ddd'}}>
              <summary>{(vi?['Kết quả học tập','Điểm danh','Rèn luyện']:['Learning results','Attendance','Conduct'])[i]}</summary><Value value={detail[field]}/>
            </details>)}
          </>}
          {detail&&selected&&!selected.workspace&&Array.isArray(detail.rows)&&<>
            <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
              <span>{detail.total} {tr('bản ghi · Trang','records · Page')} {Math.floor(selected.offset/50)+1}</span>
              <button type="button" disabled={busy||selected.offset===0} onClick={()=>select(selected.module,null,Math.max(0,selected.offset-50))}>{tr("Trang trước","Previous")}</button>
              <button type="button" disabled={busy||selected.offset+50>=detail.total} onClick={()=>select(selected.module,null,selected.offset+50)}>{tr("Trang sau","Next")}</button>
              <button type="button" disabled={busy} onClick={()=>select(selected.module,null,selected.offset)}>{tr("Làm mới","Refresh")}</button>
            </div>
            {detail.rows.map((item,i)=><details key={item.id??i} style={{padding:12,borderBottom:'1px solid #ddd'}}>
              <summary>{item.title||item.stem||item.department_name||item.report_month||item.period||(tr('Bản ghi ','Record ')+(selected.offset+i+1))}</summary>
              <Value value={item}/>
            </details>)}
          </>}
        </main>
      </div>}
    </dialog>}
  </>;
}
