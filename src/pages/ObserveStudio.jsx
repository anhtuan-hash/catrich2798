import React, { useEffect, useRef, useState } from 'react';
import ObserveCloud from './ObserveCloud.jsx';

const previewHost='catrich2798-git-preview-observe-studi-94f3cf-totienganhpek-1590.vercel.app';
const sections=[['overview','Tổng quan','Overview'],['planner','Hồ sơ dự giờ','Records'],['registration','Đăng ký dự giờ','Registration'],['tasks','Việc cần làm','Tasks'],['team','Quản lý tổ','Team'],['observation','Thực hiện dự giờ','Observe'],['study','Nghiên cứu bài học','Lesson study'],['growth','Mục tiêu cải thiện','Improvement'],['analytics','Báo cáo','Reports'],['rubrics','Bộ tiêu chí','Rubrics'],['evidence','Minh chứng','Evidence'],['settings','Cài đặt','Settings']];
const validSection=s=>sections.some(x=>x[0]===s);
export default function ObserveStudio({ currentUser, language='vi' }) {
  const frame=useRef(null), workspace=useRef(null), stopFit=useRef(()=>{});
  const [height,setHeight]=useState(650);
  const [identity,setIdentity]=useState(null);
  const [section,setSection]=useState('overview'),[top,setTop]=useState(80),[ready,setReady]=useState(false);
  const previewRole=identity&&currentUser?.id&&identity.id===currentUser.id?(identity.role==='leader'?'ttcm':identity.role==='teacher'?'teacher':'viewer'):'viewer';
  const scope=encodeURIComponent(String(currentUser?.id||'demo'));
  const fitFrame=()=>{
    stopFit.current();
    const iframe=frame.current, doc=iframe?.contentDocument, root=doc?.getElementById('app');
    if(!iframe||!root)return;
    let alive=true,pending=null,lastHeight=0;
    const measure=()=>{
      if(!alive||pending!==null)return;
      pending=setTimeout(()=>{
        pending=null;
        if(!alive||frame.current!==iframe)return;
        const next=Math.max(300,Math.ceil(Math.max(root.getBoundingClientRect().height,root.scrollHeight))+2);
        if(next!==lastHeight){lastHeight=next;setHeight(next);}
        if(root.querySelector('main[data-view]'))setReady(true);
      },35);
    };
    // Watch content changes rather than viewport resizing the iframe itself.
    // This avoids the parent/child ResizeObserver feedback loop.
    const observer=new MutationObserver(measure);
    observer.observe(root,{subtree:true,childList:true,attributes:true,characterData:true});
    const events=['input','change','pointerup','keyup','toggle','load','transitionend'];
    events.forEach(name=>doc.addEventListener(name,measure,true));
    window.addEventListener('resize',measure);
    window.visualViewport?.addEventListener('resize',measure);
    doc.fonts?.ready.then(()=>{if(alive)measure();});
    measure();
    stopFit.current=()=>{alive=false;clearTimeout(pending);observer.disconnect();events.forEach(name=>doc.removeEventListener(name,measure,true));window.removeEventListener('resize',measure);window.visualViewport?.removeEventListener('resize',measure);};
  };
  const scrollWorkspace=()=>workspace.current?.scrollIntoView({block:'start',behavior:'auto'});
  const openSection=s=>{
    if(!validSection(s)||!ready)return;
    frame.current?.contentWindow?.postMessage({type:'observe-navigate',section:s},window.location.origin);
    scrollWorkspace();
  };
  useEffect(()=>{setReady(false);setSection('overview');},[scope,previewRole]);
  useEffect(()=>{
    const fitTop=()=>{
      const nav=document.querySelector('[aria-label="Điều hướng chính"]')||document.querySelector('header');
      const bottom=nav?.getBoundingClientRect().bottom||64;
      setTop(Math.max(64,Math.min(180,Math.ceil(bottom+8))));
    };
    fitTop();window.addEventListener('resize',fitTop);window.visualViewport?.addEventListener('resize',fitTop);
    const onMessage=e=>{
      if(e.origin!==window.location.origin||e.source!==frame.current?.contentWindow)return;
      if(e.data?.type==='observe-scroll-workspace')scrollWorkspace();
      if(e.data?.type==='observe-section'&&validSection(e.data.section)){setSection(e.data.section);setReady(true);}
    };
    window.addEventListener('message',onMessage);
    return ()=>{window.removeEventListener('message',onMessage);window.removeEventListener('resize',fitTop);window.visualViewport?.removeEventListener('resize',fitTop);stopFit.current();};
  },[]);
  if(window.location.hostname!==previewHost)return null;
  const name=x=>language==='en'?x[2]:x[1];
  return <div className="page" style={{maxWidth:1440,margin:'0 auto',padding:'16px'}}>
    <style>{`
      .observe-work-nav{position:sticky;z-index:12;background:#fffdf8;border:1px solid #ddd7ca;border-radius:8px;padding:6px;box-shadow:0 4px 12px #142f4011;margin-bottom:8px}
      .observe-work-tabs{display:grid;grid-template-columns:repeat(12,minmax(0,1fr));gap:3px}
      .observe-work-nav button{border:0;background:transparent;color:#142f40;font-weight:650;font-size:13px;min-height:44px;padding:6px 4px;border-radius:4px;line-height:1.25}
      .observe-work-nav button[aria-pressed="true"]{background:#f3dfd8;color:#a52323;box-shadow:inset 0 -3px #a52323}
      .observe-work-nav button:focus-visible,.observe-work-nav select:focus-visible{outline:2px solid #a52323;outline-offset:2px}
      .observe-work-small{display:none}
      @media(max-width:1050px){.observe-work-tabs{grid-template-columns:repeat(6,minmax(0,1fr))}}
      @media(max-width:720px){.observe-work-tabs{display:none}.observe-work-small{display:grid;gap:5px}.observe-work-select{display:grid;grid-template-columns:auto minmax(0,1fr);align-items:center;gap:8px;padding:4px}.observe-work-select label{font-size:13px;font-weight:650;color:#142f40}.observe-work-select select{width:100%;min-width:0;min-height:44px;color:#142f40;background:#fffdf8;border:1px solid #ddd7ca;border-radius:5px;font:inherit;padding:6px 9px}.observe-work-quick{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));gap:3px}.observe-work-quick button{font-size:12px}}
    `}</style>
    <ObserveCloud key={scope} frame={frame} language={language} currentUser={currentUser} onIdentity={setIdentity}/>
    <div style={{display:'flex',flexWrap:'wrap',gap:8,marginBottom:8}}>
      <button type="button" style={{minHeight:44}} onClick={scrollWorkspace}>{language==='en'?'Open workspace ↓':'Mở khu vực làm việc ↓'}</button>
    </div>
    <div ref={workspace} style={{scrollMarginTop:top+8,minWidth:0}}>
      <nav className="observe-work-nav" aria-label={language==='en'?'Brian Observe navigation':'Điều hướng Brian Observe'} style={{top}}>
        <div className="observe-work-tabs">{sections.map(x=><button key={x[0]} type="button" aria-pressed={section===x[0]} disabled={!ready} onClick={()=>openSection(x[0])}>{name(x)}</button>)}</div>
        <div className="observe-work-small">
          <div className="observe-work-select"><label htmlFor="observe-section-select">{language==='en'?'Function':'Chức năng'}</label><select id="observe-section-select" value={section} disabled={!ready} onChange={e=>openSection(e.target.value)}>{sections.map(x=><option key={x[0]} value={x[0]}>{name(x)}</option>)}</select></div>
          <div className="observe-work-quick">{[['overview','Tổng quan','Overview'],['registration','Đăng ký','Register'],['observation','Dự giờ','Observe'],['tasks','Nhắc việc','Tasks'],['analytics','Báo cáo','Reports']].map(x=><button key={x[0]} type="button" aria-pressed={section===x[0]} disabled={!ready} onClick={()=>openSection(x[0])}>{name(x)}</button>)}</div>
        </div>
      </nav>
      <iframe key={scope+':'+previewRole} ref={frame} onLoad={fitFrame} title="Brian Observe Studio Preview" src={'/observe-preview/index.html?layout=parent#scope='+scope+'&role='+previewRole} style={{display:'block',border:0,width:'100%',height}} scrolling="no"/>
      <button type="button" style={{marginTop:8,minHeight:44}} onClick={scrollWorkspace}>{language==='en'?'Back to Observe workspace':'Về đầu khu vực Brian Observe'}</button>
    </div>
  </div>;
}
