import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { ArrowRight, CalendarDays, Compass, Search, X, BarChart3, Settings2 } from 'lucide-react';

const GRADES=[10,11,12];
// Living World V2: own paint clock, independent of legacy CSS animation rules.
const PETALS=Array.from({length:13},(_,i)=>({
  x:.66+(i* .173)% .32,y:.025+(i*.071)% .20,
  duration:10+(i*3.17)%10,offset:(i*.618)%1,size:5+(i*2.7)%6
}));
const SHINES=Array.from({length:15},(_,i)=>({x:.04+(i*.193)% .92,y:.70+(i*.073)% .25,phase:i*.71,width:.035+(i*.019)% .075}));
const cap=(n,a,b)=>Math.max(a,Math.min(b,n));
function LivingScene({paused}){
  const canvas=useRef(null);
  useEffect(()=>{
    const el=canvas.current,stage=el?.parentElement,ctx=el?.getContext('2d');
    if(!el||!stage||!ctx)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame=0,last=0,elapsed=0,w=0,h=0,scale=1,hover=null,hoverAlpha=0,hoverBox=null;
    let disposed=false;
    const clear=()=>ctx.clearRect(0,0,w,h);
    const enabled=()=>!paused&&!document.hidden&&!reduced.matches&&document.documentElement.dataset.motionEnabled!=='false'&&Boolean(stage.querySelector('.av-cinematic-master-hero'));
    const resize=()=>{
      const r=stage.getBoundingClientRect();w=r.width;h=r.height;
      scale=Math.min(window.devicePixelRatio||1,1.5);
      el.width=Math.max(1,Math.round(w*scale));el.height=Math.max(1,Math.round(h*scale));
      ctx.setTransform(scale,0,0,scale,0,0);
    };
    const getGate=node=>node?.closest?.('.av-grade-portal');
    const onOver=e=>{const gate=getGate(e.target);if(gate&&stage.contains(gate))hover=gate;};
    const onOut=e=>{const gate=getGate(e.target);if(gate&&getGate(e.relatedTarget)!==gate&&hover===gate)hover=null;};
    const draw=now=>{
      frame=0;if(disposed)return;
      if(!enabled()){clear();last=0;return;}
      if(last&&now-last<32){frame=requestAnimationFrame(draw);return;}
      const dt=last?Math.min(.08,(now-last)/1000):0;last=now;elapsed+=dt;clear();
      // Follow the actual art plane, including very wide windows.
      const art=stage.querySelector('.av-master-scene-image');
      const sr=stage.getBoundingClientRect(),ar=art?.getBoundingClientRect();
      const aw=ar?.width||w,ah=ar?.height||h,ax=ar?ar.left-sr.left:0,ay=ar?ar.top-sr.top:0;
      // Distinct falling red blossom petals: curved vector silhouette, no image fetch.
      for(const [i,p] of PETALS.entries()){
        const t=(elapsed/p.duration+p.offset)%1;
        const fade=Math.min(1,t*12,(1-t)*9);
        const x=ax+aw*(p.x-.16*t+.018*Math.sin(t*9+i));
        const y=ay+ah*(p.y+t*.58);
        const size=p.size*cap(aw/1100,.7,1.25),turn=t*7+i*1.17;
        ctx.save();ctx.translate(x,y);ctx.rotate(turn);ctx.scale(.68+.32*Math.abs(Math.cos(turn)),1);
        ctx.globalAlpha=.80*fade;
        ctx.fillStyle=i%3===0?'#e65e4b':i%3===1?'#bd292b':'#da3b36';
        ctx.beginPath();ctx.moveTo(-size*.8,0);ctx.bezierCurveTo(-size*.35,-size*.8,size*.45,-size*.75,size*.8,-size*.2);ctx.bezierCurveTo(size*.48,size*.55,-size*.28,size*.72,-size*.8,0);ctx.fill();
        ctx.restore();
      }
      // Water reflection bands slide and breathe, confined to the river.
      for(const [i,p] of SHINES.entries()){
        const a=.18+.23*(.5+.5*Math.sin(elapsed*.85+p.phase));
        const x=ax+aw*(p.x+.014*Math.sin(elapsed*.4+p.phase));
        const y=ay+ah*(p.y+.004*Math.sin(elapsed*.63+p.phase));
        const half=aw*p.width*(.76+.24*Math.sin(elapsed*.63+p.phase));
        const gradient=ctx.createLinearGradient(x-half,y,x+half,y);
        gradient.addColorStop(0,'#fff3cb00');gradient.addColorStop(.5,i%3===0?'#fff3cf':'#fffdf1');gradient.addColorStop(1,'#fff3cb00');
        ctx.save();ctx.globalAlpha=a;ctx.strokeStyle=gradient;ctx.lineWidth=1.2+(i%3)*.45;ctx.beginPath();ctx.moveTo(x-half,y);ctx.quadraticCurveTo(x,y+1.9*Math.sin(elapsed+i),x+half,y);ctx.stroke();ctx.restore();
      }
      if(hover?.isConnected){const r=hover.getBoundingClientRect();hoverBox={x:r.left-sr.left+r.width/2,y:r.bottom-sr.top-1,width:r.width};}
      hoverAlpha=cap(hoverAlpha+(hover?1:-1)*dt*3,0,1);
      if(hoverBox&&hoverAlpha>0){
        for(let i=0;i<3;i++){
          const t=(elapsed*.64+i/3)%1;
          ctx.save();ctx.globalAlpha=hoverAlpha*Math.sin(t*Math.PI)*.85;ctx.strokeStyle='#fff3c6';ctx.lineWidth=2;
          ctx.beginPath();ctx.ellipse(hoverBox.x,hoverBox.y+6,hoverBox.width*(.24+.46*t),5+13*t,0,0,Math.PI*2);ctx.stroke();ctx.restore();
        }
      }
      frame=requestAnimationFrame(draw);
    };
    const sync=()=>{if(enabled()&&!frame){last=0;frame=requestAnimationFrame(draw);}else if(!enabled()){cancelAnimationFrame(frame);frame=0;last=0;clear();}};
    const ro=typeof ResizeObserver==='function'?new ResizeObserver(resize):null;
    ro?.observe(stage);resize();
    stage.addEventListener('pointerover',onOver);stage.addEventListener('pointerout',onOut);
    stage.addEventListener('focusin',onOver);stage.addEventListener('focusout',onOut);
    document.addEventListener('visibilitychange',sync);reduced.addEventListener?.('change',sync);
    const motionObserver=new MutationObserver(sync);motionObserver.observe(document.documentElement,{attributes:true,attributeFilter:['data-motion-enabled']});
    sync();
    return()=>{disposed=true;cancelAnimationFrame(frame);ro?.disconnect();motionObserver.disconnect();document.removeEventListener('visibilitychange',sync);reduced.removeEventListener?.('change',sync);stage.removeEventListener('pointerover',onOver);stage.removeEventListener('pointerout',onOut);stage.removeEventListener('focusin',onOver);stage.removeEventListener('focusout',onOut);clear();};
  },[paused]);
  return <canvas ref={canvas} className="av-living-canvas" aria-hidden="true" style={{position:'absolute',inset:0,width:'100%',height:'100%',zIndex:4,pointerEvents:'none',display:'block'}}/>;
}
function lockPortalNumber(node) {
  if (!node) return;
  node.style.setProperty('font-family', '"Times New Roman", Georgia, serif', 'important');
  node.style.setProperty('font-weight', '600', 'important');
  node.style.setProperty('font-style', 'normal', 'important');
}

export default function HomeCinematic({ hero, language, practicesByGrade, practiceLoading, practiceError, onRetry, onOpenPractice, isOpen, canManagePractice, onManage, onStatistics, explorer, slideshow }) {
  const vi=language!=='en';
  const [panel,setPanel]=useState(null);
  const [query,setQuery]=useState('');
  const [sort,setSort]=useState('alpha');
  const [pageVisible,setPageVisible]=useState(()=>!document.hidden);
  useEffect(()=>{const sync=()=>setPageVisible(!document.hidden);document.addEventListener('visibilitychange',sync);return()=>document.removeEventListener('visibilitychange',sync);},[]);
  const stage=useRef(null), dialog=useRef(null), previousFocus=useRef(null);
  const close=()=>{dialog.current?.close();setPanel(null);requestAnimationFrame(()=>previousFocus.current?.focus({preventScroll:true}));};
  const show=(value,event)=>{previousFocus.current=event.currentTarget;setQuery('');setPanel(value);};
  useEffect(()=>{if(panel!==null&&!dialog.current?.open)dialog.current?.showModal();},[panel]);
  useLayoutEffect(()=>{
    const node=stage.current;
    if(!node)return;
    const footer=node.closest('.app-shell')?.querySelector('[data-app-shell-footer]');
    let frame=0;
    // One coordinate plane for the 2:1 master image, gates and waterline.
    // Constrain the panorama to a modest aspect-ratio range; never crop its river.
    const measure=()=>{
      frame=0;
      const rect=node.getBoundingClientRect();
      const footerHeight=footer?.getBoundingClientRect().height||0;
      const available=Math.max(300,Math.floor((window.visualViewport?.height||window.innerHeight)-rect.top-footerHeight-4));
      const width=Math.max(1,rect.width);
      const sceneHeight=width<=800?Math.max(600,rect.height):available;
      const artWidth=Math.min(width,sceneHeight*2.2);
      const artHeight=Math.min(sceneHeight,artWidth/1.8);
      node.style.setProperty('--av-scene-height',available+'px');
      node.style.setProperty('--av-art-width',artWidth+'px');
      node.style.setProperty('--av-art-height',artHeight+'px');
      node.dataset.avWide=String(width>800 && width/sceneHeight>2.2);
    };
    const schedule=()=>{if(!frame)frame=requestAnimationFrame(measure);};
    const observer=typeof ResizeObserver==='function'?new ResizeObserver(schedule):null;
    if(footer)observer?.observe(footer);
    observer?.observe(node);
    const chrome=node.closest('.app-shell')?.querySelector('.bes-top-chrome');if(chrome)observer?.observe(chrome);
    window.addEventListener('resize',schedule);window.visualViewport?.addEventListener('resize',schedule);document.fonts?.ready?.then(schedule);measure();
    return()=>{observer?.disconnect();window.removeEventListener('resize',schedule);window.visualViewport?.removeEventListener('resize',schedule);if(frame)cancelAnimationFrame(frame);};
  },[]);
  const selected=GRADES.includes(panel)?panel:null;
  const items=selected?[...(practicesByGrade[selected]||[])].filter(i=>String(i.title||'').toLowerCase().includes(query.toLowerCase())).sort((a,b)=>sort==='alpha'?String(a.title||'').localeCompare(String(b.title||''),vi?'vi':'en',{numeric:true}):new Date(b.opens_at||b.published_at||b.created_at||0)-new Date(a.opens_at||a.published_at||a.created_at||0)):[];
  return <div className="av-cinematic-home" data-living-paused={!pageVisible||panel!==null?'true':'false'} ref={stage} aria-label={vi?'Trang chủ AUGUSTVERSE':'AUGUSTVERSE home'}>
    <div className="av-scene-hero">{hero}</div>
    <LivingScene paused={!pageVisible||panel!==null}/>
    <div className="av-scene-waterlight" aria-hidden="true">
      <img src="/assets/home/cinematic-v2/05_light_platform.webp" alt="" decoding="async"/>
      <svg className="av-waterlight-ring" viewBox="0 0 1000 145" preserveAspectRatio="none" fill="none">
        <defs><linearGradient id="av-ring-gold" x1="0" y1="0" x2="1" y2="0"><stop stopColor="#fff3c4"/><stop offset=".47" stopColor="#fffdf3"/><stop offset="1" stopColor="#efb66b" stopOpacity=".6"/></linearGradient><filter id="av-ring-glow" x="-20%" y="-80%" width="140%" height="260%"><feGaussianBlur stdDeviation="3"/></filter></defs>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="#ffda91" strokeWidth="10" opacity=".75" filter="url(#av-ring-glow)"/>
        <ellipse cx="500" cy="62" rx="488" ry="43" transform="rotate(2 500 62)" stroke="url(#av-ring-gold)" strokeWidth="1.5" opacity=".87"/>
        <path d="M15 65 C145 123 790 135 985 91" stroke="url(#av-ring-gold)" strokeWidth="1.2" opacity=".64"/>
      </svg>
    </div>
    <section className="av-scene-portals" data-guest-allow="public-weekly-practice" aria-label={vi?'Bài tập tiếng Anh theo khối':'English practice by grade'}>
      {GRADES.map(grade=><button key={grade} type="button" className={'av-grade-portal grade-'+grade} onClick={e=>show(grade,e)} aria-label={(vi?'Mở bài tập Tiếng Anh ':'Open English practice grade ')+grade}>
        <img className="av-portal-art" src={'/assets/home/cinematic-v2/0'+(grade-8)+'_portal_grade'+grade+'.webp'} alt="" decoding="async"/>
        <strong className="av-portal-number" data-av-editorial-type="grade" ref={lockPortalNumber}>{grade}</strong>
        <span className="av-portal-arrow"><ArrowRight size={20}/></span>
        <span className="av-portal-reflection" aria-hidden="true"/>
        
      </button>)}
    </section>
    <div className="av-scene-tools" data-guest-allow="public-home-navigation"><button type="button" onClick={e=>show('explore',e)}><Compass size={16}/>{vi?'Khám phá':'Explore'}</button></div>
    {canManagePractice&&<div className="av-scene-admin"><button type="button" onClick={onStatistics}><BarChart3 size={15}/>{vi?'Thống kê TTCM':'Statistics'}</button><button type="button" onClick={onManage}><Settings2 size={15}/>{vi?'Quản lý bài tuần':'Manage lessons'}</button></div>}
    <dialog ref={dialog} className="av-scene-dialog" onCancel={e=>{e.preventDefault();close();}} onClick={e=>{if(e.target===dialog.current)close();}} aria-labelledby="av-scene-dialog-title" data-guest-allow={selected?"public-weekly-practice":"public-home-navigation"}>
      {panel!==null&&<div className="av-scene-dialog-inner"><header><div><small>AUGUSTVERSE / {selected?'WEEKLY ENGLISH PRACTICE':'DISCOVERY'}</small><h2 id="av-scene-dialog-title">{selected?(vi?'Tiếng Anh ':'English ')+selected:(vi?'Không gian khám phá':'Discovery')}</h2></div>{selected && !practiceLoading && !practiceError && <span className="av-dialog-lesson-total">{(practicesByGrade[selected]||[]).length}{vi?' bài luyện tập':' lessons'}</span>}<button type="button" className="av-scene-close" onClick={close} aria-label={vi?'Đóng':'Close'}><X size={21}/></button></header>
      {selected?<><div className="av-practice-search"><label><Search size={18}/><input value={query} onChange={e=>setQuery(e.target.value)} placeholder={vi?'Tìm bài tập…':'Search lessons…'}/></label><select value={sort} onChange={e=>setSort(e.target.value)} aria-label={vi?'Sắp xếp':'Sort'}><option value="alpha">ABC</option><option value="date">{vi?'Ngày công bố':'Publication date'}</option></select></div>
      <div className="av-practice-list">{practiceLoading?<p role="status">{vi?'Đang tải bài tập…':'Loading lessons…'}</p>:practiceError?<button type="button" onClick={onRetry}>{vi?'Không tải được. Thử lại':'Could not load. Retry'}</button>:items.length===0?<p>{vi?'Không tìm thấy bài tập.':'No lessons found.'}</p>:items.map(item=><button type="button" key={item.id} onClick={()=>{close();onOpenPractice(item);}}><span><b>{item.title}</b><small>{isOpen(item)?(vi?'Mở bài luyện tập':'Open practice'):(vi?'Xem lịch công bố':'Publication schedule')}</small></span>{isOpen(item)?<ArrowRight size={18}/>:<CalendarDays size={18}/>}</button>)}</div></>:<div className="av-scene-explorer">{slideshow}{explorer}</div>}</div>}
    </dialog>
  </div>;
}
