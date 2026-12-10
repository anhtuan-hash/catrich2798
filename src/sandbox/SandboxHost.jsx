import React,{useEffect,useLayoutEffect,useRef,useState} from 'react';
import SandboxMusicBridge from './SandboxMusicBridge.jsx';
import {supabase} from '../utils/supabase.js';
import {SANDBOX_ORIGIN,READY_EVENT,LOADED_EVENT,CLOSED_EVENT,SEED_EVENT,PROTOCOL_VERSION,validateSeed,PARENT_ORIGINS,trustedChildEvent} from './isolation.mjs';

export default function SandboxHost({currentUser,language='vi',onExit}){
  const vi=language!=='en';
  const eligible=currentUser?.provider==='supabase'&&String(currentUser.email||'').toLowerCase()==='vanthanhpek@accounts.brianenglish.studio'&&PARENT_ORIGINS.includes(location.origin);
  const frame=useRef(null),seed=useRef(null),generation=useRef(0);
  const [nonce,setNonce]=useState(''),[status,setStatus]=useState('idle'),[error,setError]=useState('');
  const identity=currentUser?.id;
  const [sourceVersion,setSourceVersion]=useState('');
  function begin(reset=false){
    if(!eligible)return;
    generation.current+=1;
    if(!reset)seed.current=null;
    setError('');setSourceVersion('');setStatus('connecting');setNonce(crypto.randomUUID());
  }
  useEffect(()=>{
    if(!eligible)return;
    begin();
    return()=>{generation.current+=1;seed.current=null;};
  },[eligible,identity]);
  useLayoutEffect(()=>{
    if(!eligible||!nonce)return;
    const run=generation.current;
    let active=true,sent=false;
    const valid=()=>active&&generation.current===run;
    const fail=(message)=>{
      if(!valid())return;
      generation.current+=1;
      seed.current=null;
      setStatus('error');setError(message||(vi?'Không thể xác minh môi trường mô phỏng. Không chuyển dữ liệu.':'Could not verify the sandbox. No snapshot transfer.'));
    };
    const deadline=setTimeout(()=>fail(),45000);
    async function onMessage(e){
      const child=frame.current?.contentWindow;
      if(!valid())return;
      if(trustedChildEvent(e,child,nonce,CLOSED_EVENT)){
        clearTimeout(deadline);fail();return;
      }
      if(trustedChildEvent(e,child,nonce,LOADED_EVENT)&&sent){
        clearTimeout(deadline);setStatus('ready');return;
      }
      if(sent||!trustedChildEvent(e,child,nonce,READY_EVENT))return;
      sent=true;
      try{
        setStatus('loading');
        // Always compare against the currently served production release, not
        // this browser's bundled commit or the latest GitHub branch.
        const releaseResponse=await fetch('/av-live-release.json?check='+encodeURIComponent(nonce),{cache:'no-store',credentials:'omit',redirect:'error'});
        if(!releaseResponse.ok)throw Error('Release manifest unavailable');
        const release=await releaseResponse.json();
        if(!valid())return;
        if(release.sandboxReady!==true||release.protocol!==PROTOCOL_VERSION||!(/^[a-f0-9]{40}$/).test(release.sourceCommit)||e.data.sourceCommit!==release.sourceCommit){
          clearTimeout(deadline);
          fail(vi?'Phiên bản mô phỏng chưa khớp Production. Không nạp bản cũ; hãy nhấn Đồng bộ lại.':'Simulation is not on the live production release. No stale snapshot loaded; resync again.');
          return;
        }
        setSourceVersion(release.sourceCommit.slice(0,7));
        // Do not request student data until the isolated child is available.
        if(!seed.current){
          const {data,error}=await supabase.rpc(e.data.snapshotV2===true?'av_admin_sandbox_seed_v2':'av_admin_sandbox_seed');
          if(error)throw error;
          if(!valid())return;
          seed.current=validateSeed(data);
        }
        if(!valid()||frame.current?.contentWindow!==child)return;
        child.postMessage({type:SEED_EVENT,protocol:PROTOCOL_VERSION,nonce,seed:seed.current},SANDBOX_ORIGIN);
      }catch(e){clearTimeout(deadline);fail();}
    }
    window.addEventListener('message',onMessage);
    return()=>{active=false;clearTimeout(deadline);window.removeEventListener('message',onMessage)};
  },[eligible,identity,nonce,vi]);
  if(!eligible)return null;
  return <div style={{height:'100dvh',display:'flex',flexDirection:'column',background:'#f8f4ec'}}>
    <div style={{display:'flex',alignItems:'center',gap:12,padding:'8px 16px',flexWrap:'wrap'}}>
      <strong>{vi?'Mô phỏng Admin':'Admin simulation'}</strong>
      <small>{vi?'Bản sao thực hành · Mọi thay đổi chỉ thuộc phiên mô phỏng; dịch vụ trực tuyến không ghi dữ liệu thật.':'Practice snapshot · Changes remain in this simulation; online services cannot write live data.'}</small>
      <button disabled={status!=='ready'||!seed.current} onClick={()=>{if(window.confirm(vi?'Khôi phục bản sao ban đầu?':'Reset to the original snapshot?'))begin(true)}}>{vi?'Khôi phục':'Reset'}</button>
      <button disabled={status==='loading'||status==='connecting'} onClick={()=>{if(window.confirm(vi?'Thay bản sao bằng dữ liệu mới nhất?':'Replace with the latest snapshot?'))begin()}}>{vi?'Đồng bộ lại':'Resync'}</button>
      <button onClick={()=>{generation.current+=1;seed.current=null;onExit?.()}}>{vi?'Thoát mô phỏng':'Exit simulation'}</button>
      {(status==='connecting'||status==='loading')&&<span>{vi?'Đang kiểm tra môi trường mô phỏng…':'Checking simulation environment…'}</span>}
      {status==='ready'&&<SandboxMusicBridge key={nonce} frame={frame} nonce={nonce} currentUser={currentUser}/>}
      {status==='ready'&&sourceVersion&&<small title={vi?'Phiên bản Production đã xác minh':'Verified production version'}>Production · {sourceVersion}</small>}
      {error&&<span role="alert">{error}</span>}
    </div>
    {nonce&&status!=='error'&&<iframe key={nonce} ref={frame} src={SANDBOX_ORIGIN+'/?session='+encodeURIComponent(nonce)} title={vi?'Không gian mô phỏng Admin':'Admin sandbox'} sandbox="allow-scripts allow-same-origin allow-downloads allow-modals allow-forms" allow="fullscreen; autoplay" allowFullScreen referrerPolicy="no-referrer" style={{width:'100%',flex:1,border:0,minHeight:0}}/>}
  </div>;
}
