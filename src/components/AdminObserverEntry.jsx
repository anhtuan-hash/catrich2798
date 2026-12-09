import React, {useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
const DEMO_EMAIL='demo@accounts.brianenglish.studio';
const OWNER='anhtuan@pek.edu.vn';
const request=async(module,workspace)=>{
  const {data,error}=await supabase.rpc('av_admin_observer_read',{
    p_module:module,p_workspace_id:workspace?.workspace_id??null,p_class_name:workspace?.class_name??null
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
export default function AdminObserverEntry({currentUser}){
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
  function close(){
    generation.current++;setOpen(false);setBusy(false);setClasses(null);setDetail(null);setSelected(null);setError('');
  }
  async function start(){
    const run=++generation.current;
    setOpen(true);setBusy(true);setClasses(null);setDetail(null);setSelected(null);setError('');
    try{
      const data=await request('classes');
      if(generation.current===run)setClasses(data);
    }catch{if(generation.current===run)setError('Không thể xác minh quyền hoặc tải dữ liệu.');}
    finally{if(generation.current===run)setBusy(false)}
  }
  async function select(module,workspace){
    const run=++generation.current;
    setSelected({module,workspace});setDetail(null);setBusy(true);setError('');
    try{
      const data=await request(module,workspace);
      if(generation.current===run)setDetail(data);
    }catch{if(generation.current===run){setClasses(null);setSelected(null);setError('Quyền đọc hoặc dữ liệu không còn khả dụng.');}}
    finally{if(generation.current===run)setBusy(false)}
  }
  if(!eligible||!allowed)return null;
  return <>
    <button type="button" onClick={start} style={{margin:'4px 12px'}}>Quan sát quản trị</button>
    {open&&<dialog ref={dialog} onCancel={e=>{e.preventDefault();close()}} onClose={close}
      aria-label="Quan sát quản trị — chỉ đọc" style={{width:'min(1120px,95vw)',maxHeight:'90dvh',border:'1px solid #ded5c8',borderRadius:12,padding:20,background:'#faf8f4',color:'#202020',overflow:'auto'}}>
      <header style={{display:'flex',justifyContent:'space-between',gap:16,alignItems:'center',borderBottom:'1px solid #d9d0c2',paddingBottom:12}}>
        <div><strong>Quan sát quản trị · CHỈ ĐỌC</strong><div>{OWNER}</div><small>Bản thử nghiệm: Sổ điểm và Chủ nhiệm</small></div>
        <button type="button" onClick={close}>Về chế độ cá nhân</button>
      </header>
      {busy&&<p role="status">Đang tải dữ liệu…</p>}
      {error&&<p role="alert">{error}</p>}
      {classes&&<div style={{display:'grid',gridTemplateColumns:'minmax(160px,1fr) minmax(0,3fr)',gap:16,paddingTop:12}}>
        <nav aria-label="Lớp được quan sát">{['gradebook','homeroom'].map(module=><section key={module}>
          <h3>{module==='gradebook'?'Sổ điểm':'Chủ nhiệm'}</h3>
          {(classes[module]||[]).map((w,i)=><button type="button" key={module+'-'+i} onClick={()=>select(module,w)}
            style={{display:'block',width:'100%',marginBottom:6,textAlign:'left'}}>{w.class_name} · {w.school_year}</button>)}
        </section>)}</nav>
        <main aria-busy={busy}>
          {selected&&<h2>{selected.workspace.class_name} · {selected.workspace.school_year}</h2>}
          {detail&&<>
            <p>{detail.students?.length??0} học sinh</p>
            <table style={{width:'100%',textAlign:'left'}}><thead><tr><th>STT</th><th>Họ tên</th><th>Trạng thái</th></tr></thead>
            <tbody>{(detail.students||[]).map((s,i)=><tr key={s.id??i}><td>{i+1}</td><td>{s.fullName}</td><td>{s.active===false?'Không hoạt động':'Đang học'}</td></tr>)}</tbody></table>
            {['learningGradebook','attendance','conductRecords'].map((field,i)=><details key={field} style={{padding:12,borderBottom:'1px solid #ddd'}}>
              <summary>{['Kết quả học tập','Điểm danh','Rèn luyện'][i]}</summary><Value value={detail[field]}/>
            </details>)}
          </>}
        </main>
      </div>}
    </dialog>}
  </>;
}
