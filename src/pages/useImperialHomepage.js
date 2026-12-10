import {useEffect} from 'react';

const clock = new Intl.DateTimeFormat('en-GB', {
  timeZone:'Asia/Ho_Chi_Minh', month:'numeric', day:'numeric', hour:'numeric', minute:'numeric', hourCycle:'h23'
});
export function imperialPalette(date = new Date()) {
  const p = Object.fromEntries(clock.formatToParts(date).map(({type,value})=>[type,Number(value)]));
  const h=p.hour+p.minute/60, m=p.month;
  return {
    phase:h>=5&&h<10?'dawn':h>=10&&h<16?'day':h>=16&&h<18.5?'dusk':'night',
    season:m<=3?'spring':m<=6?'summer':m<=9?'autumn':'winter',
    august:m===8,
    occasion:m===9&&p.day===2?'national':m===11&&p.day===20?'teachers':''
  };
}
export function useImperialHomepage(stage) {
  useEffect(()=>{
    const root=stage.current;
    if(!root)return;
    const reduced=window.matchMedia('(prefers-reduced-motion: reduce)');
    const fine=window.matchMedia('(hover: hover) and (pointer: fine)');
    let active=null,frame=0,point=null,interval=0,depthFrame=0,depthPoint=null;
    const clearDepth=()=>{if(depthFrame)cancelAnimationFrame(depthFrame);depthFrame=0;depthPoint=null;root.style.removeProperty('--imperial-depth-x');root.style.removeProperty('--imperial-depth-y');};
    const refresh=()=>{
      const p=imperialPalette();
      root.dataset.imperialPhase=p.phase;
      root.dataset.imperialSeason=p.season;
      root.dataset.imperialAugust=String(p.august);
      root.dataset.imperialOccasion=p.occasion;
    };
    const reset=()=>{
      if(frame)cancelAnimationFrame(frame);
      frame=0;point=null;
      if(active){active.removeAttribute('data-imperial-hover');active.style.removeProperty('--imperial-tilt');active.style.removeProperty('--imperial-tassel');active=null;}
    };
    const depth=e=>{
      const hero=e.target.closest?.('.av-scene-hero');
      if(!hero||!root.contains(hero)||reduced.matches||!fine.matches||document.hidden||root.dataset.livingPaused==='true'||document.documentElement.dataset.avMusicPlaying!=='true'||document.documentElement.dataset.motionEnabled==='false'){clearDepth();return;}
      depthPoint=[e.clientX,e.clientY,hero];
      if(!depthFrame)depthFrame=requestAnimationFrame(()=>{
        depthFrame=0;if(!depthPoint)return;
        const [x,y,node]=depthPoint,b=node.getBoundingClientRect();
        root.style.setProperty('--imperial-depth-x',(Math.max(-1,Math.min(1,(x-b.left)/Math.max(1,b.width)*2-1))*7).toFixed(2)+'px');
        root.style.setProperty('--imperial-depth-y',(Math.max(-1,Math.min(1,(y-b.top)/Math.max(1,b.height)*2-1))*4).toFixed(2)+'px');
      });
    };
    const resetAll=()=>{reset();clearDepth();};
    const move=e=>{
      depth(e);
      if(reduced.matches||!fine.matches||document.hidden||root.dataset.livingPaused==='true'||document.documentElement.dataset.motionEnabled==='false'){reset();return;}
      const fan=e.target.closest?.('.av-fan-hit')?.closest('.av-fan-gate');
      if(!fan||!root.contains(fan)){reset();return;}
      if(active!==fan){reset();active=fan;}
      point=e.clientX;
      if(!frame)frame=requestAnimationFrame(()=>{
        frame=0;if(!active||point===null)return;
        const bounds=active.getBoundingClientRect();
        const x=Math.max(-1,Math.min(1,(point-bounds.left)/Math.max(1,bounds.width)*2-1));
        active.dataset.imperialHover='true';
        active.style.setProperty('--imperial-tilt',(x*2.4).toFixed(2)+'deg');
        active.style.setProperty('--imperial-tassel',(-x*4).toFixed(2)+'deg');
      });
    };
    const visibility=()=>{
      clearInterval(interval);interval=0;resetAll();
      if(!document.hidden){refresh();interval=window.setInterval(refresh,30000);}
    };
    root.addEventListener('pointermove',move,{passive:true});
    root.addEventListener('pointerleave',resetAll);
    root.addEventListener('pointerdown',resetAll);
    document.addEventListener('visibilitychange',visibility);
    reduced.addEventListener?.('change',resetAll);fine.addEventListener?.('change',resetAll);
    visibility();
    return()=>{
      clearInterval(interval);resetAll();
      root.removeEventListener('pointermove',move);root.removeEventListener('pointerleave',resetAll);root.removeEventListener('pointerdown',resetAll);
      document.removeEventListener('visibilitychange',visibility);
      reduced.removeEventListener?.('change',resetAll);fine.removeEventListener?.('change',resetAll);
    };
  },[stage]);
}
