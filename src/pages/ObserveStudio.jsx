import React, { useEffect, useRef, useState } from 'react';

export default function ObserveStudio({ currentUser }) {
  const frame = useRef(null);
  const [height,setHeight] = useState(850);
  useEffect(() => {
    const resize = event => {
      if (event.origin !== window.location.origin || event.source !== frame.current?.contentWindow || event.data?.type !== 'brian-observe-height') return;
      const value=Number(event.data.height);
      if(Number.isFinite(value))setHeight(Math.max(600,Math.min(25000,Math.ceil(value)+12)));
    };
    window.addEventListener('message',resize);
    return () => window.removeEventListener('message',resize);
  },[]);
  if(window.location.hostname !== 'catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app')return null;
  const scope=encodeURIComponent(String(currentUser?.id || 'demo'));
  return <div className="page" style={{maxWidth:1440,margin:'0 auto',padding:'16px'}}>
    <iframe key={scope} ref={frame} title="Brian Observe Studio Preview" src={'/observe-preview/index.html#scope='+scope} style={{display:'block',border:0,width:'100%',height}} scrolling="auto" />
  </div>;
}
