import React,{useEffect,useRef,useState} from 'react';
import {supabase} from '../utils/supabase.js';
import {SANDBOX_ORIGIN,READY_EVENT,SEED_EVENT,validateSeed,PARENT_ORIGINS} from './isolation.mjs';

export default function SandboxHost({currentUser,language='vi',onExit}){
  const vi=language!=='en';
  const eligible=currentUser?.provider==='supabase'&&String(currentUser.email||'').toLowerCase()==='vanthanhpek@accounts.brianenglish.studio'&&PARENT_ORIGINS.includes(location.origin);
  const frame=useRef(null),seed=useRef(null);
  const [revision,setRevision]=useState(0),[status,setStatus]=useState('idle'),[error,setError]=useState('');
  useEffect(()=>{
    if(!eligible)return;
    let mounted=true;
    function ready(e){
      if(e.origin!==SANDBOX_ORIGIN||e.source!==frame.current?.contentWindow||e.data?.type!==READY_EVENT||!seed.current)return;
      e.source.postMessage({type:SEED_EVENT,seed:seed.current},SANDBOX_ORIGIN);
    }
    window.addEventListener('message',ready);
    return()=>{mounted=false;seed.current=null;window.removeEventListener('message',ready)};
  },[eligible,currentUser?.id]);
  async function sync(){
    if(!eligible||status==='loading')return;
    setStatus('loading');setError('');
    try{
      const {data,error}=await supabase.rpc('av_admin_sandbox_seed');
      if(error)throw error;
      seed.current=validateSeed(data);
      setRevision(n=>n+1);setStatus('ready');
    }catch(e){
      seed.current=null;setStatus('error');setError(vi?'Không thể lấy bản sao được cấp quyền.':'Authorized snapshot unavailable.');
    }
  }
  useEffect(()=>{if(eligible)sync()},[eligible,currentUser?.id]);
  if(!eligible)return null;
  return <div style={{height:'100dvh',display:'flex',flexDirection:'column',background:'#f8f4ec'}}>
    <div style={{display:'flex',alignItems:'center',gap:12,padding:'8px 16px',flexWrap:'wrap'}}>
      <strong>{vi?'Mô phỏng Admin':'Admin simulation'}</strong>
      <button disabled={status==='loading'||!seed.current} onClick={()=>{if(window.confirm(vi?'Khôi phục bản sao ban đầu?':'Reset to the original snapshot?'))setRevision(n=>n+1)}}>{vi?'Khôi phục':'Reset'}</button>
      <button disabled={status==='loading'} onClick={()=>{if(window.confirm(vi?'Thay bản sao bằng dữ liệu mới nhất?':'Replace with the latest snapshot?'))sync()}}>{vi?'Đồng bộ lại':'Resync'}</button>
      <button onClick={onExit}>{vi?'Thoát mô phỏng':'Exit simulation'}</button>
      {status==='loading'&&<span>{vi?'Đang tải bản sao…':'Loading snapshot…'}</span>}
      {error&&<span role="alert">{error}</span>}
    </div>
    {status==='ready'&&<iframe key={revision} ref={frame} src={SANDBOX_ORIGIN+'/'} title={vi?'Không gian mô phỏng Admin':'Admin sandbox'} sandbox="allow-scripts allow-same-origin allow-downloads" referrerPolicy="no-referrer" style={{width:'100%',flex:1,border:0,minHeight:0}}/>}
  </div>;
}
