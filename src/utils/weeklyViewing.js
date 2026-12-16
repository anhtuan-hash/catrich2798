export function normalizeViewed(input){return Array.from(new Set((Array.isArray(input)?input:[]).filter(n=>Number.isInteger(n)&&n>=1&&n<=10))).sort((a,b)=>a-b);}

export function mergeVisibleRanges(ranges,start,end,height){if(!Number.isFinite(height)||height<=0||!Number.isFinite(start)||!Number.isFinite(end))return ranges;start=Math.max(0,Math.min(height,start));end=Math.max(0,Math.min(height,end));if(end<=start)return ranges;const merged=[];for(const p of [...ranges,[start,end]].sort((a,b)=>a[0]-b[0])){const last=merged[merged.length-1];if(last&&p[0]<=last[1]+1)last[1]=Math.max(last[1],p[1]);else merged.push([...p]);}return merged;}

export function installViewingTracker(send,initial,merge,normalize){
 const completed=new Set(normalize(initial)),ranges=new Map();
 let lastActivity=null,lastHeight=0,lastWidth=0,covered=[],raf=0;
 const sample=()=>{
  raf=0;if(document.visibilityState!=='visible')return;
  const main=document.getElementById('main'),kicker=main?.querySelector('.activity-head .kicker');
  const match=kicker?.textContent.trim().match(/^ACTIVITY\s+(0[1-9]|10)\s*\/\s*10$/i);
  if(!main||!match)return;
  const n=Number(match[1]);if(completed.has(n))return;
  const rect=main.getBoundingClientRect(),internal=main.scrollHeight>main.clientHeight+2&&/auto|scroll/.test(getComputedStyle(main).overflowY);
  const height=internal?main.scrollHeight:rect.height,width=main.clientWidth;
  if(height<=0||width<=0)return;
  if(lastActivity!==n||Math.abs(lastHeight-height)>2||lastWidth!==width){
   const old=ranges.get(n);covered=old&&Math.abs(old.height-height)<=2&&old.width===width?old.covered:[];
   lastActivity=n;lastHeight=height;lastWidth=width;
  }
  const top=Math.max(0,rect.top),bottom=Math.min(innerHeight,rect.bottom);
  if(bottom<=top||rect.right<=0||rect.left>=innerWidth)return;
  const base=internal?main.scrollTop:0;
  covered=merge(covered,base+top-rect.top,base+bottom-rect.top,height);
  ranges.set(n,{height,width,covered});
  if(covered.length===1&&covered[0][0]<=1&&covered[0][1]>=height-2){
   completed.add(n);ranges.delete(n);send('viewing',{viewed:normalize([...completed])});
  }
 };
 const schedule=()=>{if(!raf)raf=requestAnimationFrame(sample);};
 window.addEventListener('load',schedule);window.addEventListener('resize',schedule);
 document.addEventListener('scroll',schedule,{capture:true,passive:true});
 document.addEventListener('visibilitychange',schedule);document.addEventListener('click',schedule,{capture:true});
 setInterval(schedule,350);
}
