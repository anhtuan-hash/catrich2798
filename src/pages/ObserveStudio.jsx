import React, { useEffect, useRef, useState } from 'react';
import ObserveCloud from './ObserveCloud.jsx';

const previewHost='catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app';
export default function ObserveStudio({ currentUser, language='vi' }) {
  const frame=useRef(null), workspace=useRef(null), stopFit=useRef(()=>{});
  const [height,setHeight]=useState(650);
  const [identity,setIdentity]=useState(null);
  const previewRole=identity&&currentUser?.id&&identity.id===currentUser.id?(identity.role==='leader'?'ttcm':identity.role==='teacher'?'teacher':'viewer'):'viewer';
  const scope=encodeURIComponent(String(currentUser?.id||'demo'));
  const fitFrame=()=>{
    stopFit.current();
    const iframe=frame.current, doc=iframe?.contentDocument, root=doc?.getElementById('app');
    if(!iframe||!root)return;
    let alive=true, pending=0;
    const measure=()=>{
      cancelAnimationFrame(pending);
      pending=requestAnimationFrame(()=>{
        if(!alive||frame.current!==iframe)return;
        const rect=root.getBoundingClientRect();
        const next=Math.max(300,Math.ceil(Math.max(rect.height,root.scrollHeight))+2);
        setHeight(h=>h===next?h:next);
      });
    };
    const observer=new ResizeObserver(measure);
    observer.observe(root);
    iframe.contentWindow?.addEventListener('resize',measure);
    doc.fonts?.ready.then(()=>{if(alive)measure();});
    measure();
    stopFit.current=()=>{alive=false;cancelAnimationFrame(pending);observer.disconnect();iframe.contentWindow?.removeEventListener('resize',measure);};
  };
  const scrollWorkspace=()=>workspace.current?.scrollIntoView({block:'start',behavior:'auto'});
  useEffect(()=>{
    const onMessage=e=>{
      if(e.origin===window.location.origin&&e.source===frame.current?.contentWindow&&e.data?.type==='observe-scroll-workspace')scrollWorkspace();
    };
    window.addEventListener('message',onMessage);
    return ()=>{window.removeEventListener('message',onMessage);stopFit.current();};
  },[]);
  if(window.location.hostname!==previewHost)return null;
  return <div className="page" style={{maxWidth:1440,margin:'0 auto',padding:'16px'}}>
    <ObserveCloud key={scope} frame={frame} language={language} currentUser={currentUser} onIdentity={setIdentity}/>
    <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:8}}>
      <button type="button" style={{minHeight:44}} onClick={scrollWorkspace}>{language==='en'?'Open workspace ↓':'Mở khu vực làm việc ↓'}</button>
    </div>
    <div ref={workspace} style={{scrollMarginTop:112,minWidth:0}}>
      <iframe key={scope+':'+previewRole} ref={frame} onLoad={fitFrame} title="Brian Observe Studio Preview" src={'/observe-preview/index.html#scope='+scope+'&role='+previewRole} style={{display:'block',border:0,width:'100%',height}} scrolling="no"/>
      <button type="button" style={{marginTop:8,minHeight:44}} onClick={scrollWorkspace}>{language==='en'?'Back to Observe workspace':'Về đầu khu vực Brian Observe'}</button>
    </div>
  </div>;
}
