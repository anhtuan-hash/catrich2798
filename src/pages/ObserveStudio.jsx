import React, { useEffect, useRef, useState } from 'react';
import ObserveCloud from './ObserveCloud.jsx';

export default function ObserveStudio({ currentUser, language='vi' }) {
  const frame = useRef(null);
  const [height,setHeight] = useState(650);
  const [headerOffset,setHeaderOffset] = useState(110);
  const workspace = useRef(null);
  const [identity,setIdentity] = useState(null);
  useEffect(() => {
    const fit = () => {
      const viewport=window.visualViewport?.height || window.innerHeight;
      const rect=workspace.current?.getBoundingClientRect();
      const sample=Math.max(64,Math.min(168,rect?.top || 110));
      setHeaderOffset(sample);
      setHeight(Math.max(300,Math.floor(viewport-sample-22)));
    };
    fit(); window.addEventListener('resize',fit);window.visualViewport?.addEventListener('resize',fit);
    return () => {window.removeEventListener('resize',fit);window.visualViewport?.removeEventListener('resize',fit);};
  },[]);
  if(window.location.hostname !== 'catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app')return null;
  const previewRole=identity&&currentUser?.id&&identity.id===currentUser.id?(identity.role==='leader'?'ttcm':'teacher'):'viewer';
  const scope=encodeURIComponent(String(currentUser?.id || 'demo'));
  return <div className="page" style={{maxWidth:1440,margin:'0 auto',padding:'16px'}}>
    <ObserveCloud key={scope} frame={frame} language={language} currentUser={currentUser} onIdentity={setIdentity} />
    <div style={{display:"flex",flexWrap:"wrap",gap:8,marginBottom:8}}><button type="button" style={{minHeight:44}} onClick={()=>workspace.current?.scrollIntoView({block:"start"})}>{language==='en'?'Open workspace ↓':'Mở khu vực làm việc ↓'}</button></div>
    <div ref={workspace} style={{scrollMarginTop:headerOffset+8,minWidth:0}}><iframe key={scope+':'+previewRole} ref={frame} title="Brian Observe Studio Preview" src={'/observe-preview/index.html#scope='+scope+'&role='+previewRole} style={{display:'block',border:0,width:'100%',height,scrollMarginTop:headerOffset+8}} scrolling="auto" /><button type="button" style={{marginTop:8,minHeight:44}} onClick={()=>workspace.current?.scrollIntoView({block:"start",behavior:"auto"})}>{language==='en'?'Back to Observe workspace':'Về đầu khu vực Brian Observe'}</button></div>
  </div>;
}

