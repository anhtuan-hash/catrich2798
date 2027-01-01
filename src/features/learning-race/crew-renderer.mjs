import {strokePose,FRAME_COUNT,WATER_Y,elbowPoint,wakeSamples,CREW_OFFSETS} from './rowing-motion.mjs';
export const WIDTH=600,HEIGHT=150;
const DESIGN_W=720,DESIGN_H=180;
let framesPromise;
const image=(src)=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});
const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
function line(ctx,points,width,style){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=style;ctx.stroke()}
function ellipse(ctx,x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}

function paddleShape(ctx,x,p,under=false){
 const dx=p.bladeX-p.gripX,dy=p.bladeY-p.gripY,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
 ctx.save();ctx.translate(x+p.gripX,p.gripY);ctx.rotate(angle);
 const shaft=ctx.createLinearGradient(0,-2,0,2);shaft.addColorStop(0,under?'#7b977d':'#e1b98a');shaft.addColorStop(.45,under?'#486960':'#a16d38');shaft.addColorStop(1,under?'#365b50':'#634122');
 line(ctx,[[0,0],[len-14,0]],3.6,shaft);
 const blade=ctx.createLinearGradient(0,-6,0,6);blade.addColorStop(0,under?'#54796a':'#9a6033');blade.addColorStop(.44,under?'#8a9f78':'#d09d61');blade.addColorStop(1,under?'#435f54':'#714521');
 // Feather the blade during recovery rather than spinning a rigid rectangle.
 const feather=.56+.32*Math.abs(Math.cos(p.phase*Math.PI*2));
 const width=5.4*(feather+(.92-feather)*p.contact);
 ctx.beginPath();ctx.moveTo(len-23,-1.9);ctx.quadraticCurveTo(len-16,-width,len-5,-width);ctx.quadraticCurveTo(len+3,-width,len+3,0);ctx.quadraticCurveTo(len+3,width,len-5,width);ctx.quadraticCurveTo(len-16,width,len-23,1.9);ctx.closePath();ctx.fillStyle=blade;ctx.fill();
 ctx.restore();
}
function paddle(ctx,x,p){
 // Mask the shaft at the waterline: the submerged portion is tinted and
 // slightly displaced by the surface, while the two grips remain above water.
 ctx.save();ctx.beginPath();ctx.rect(0,0,DESIGN_W,WATER_Y);ctx.clip();paddleShape(ctx,x,p);ctx.restore();
 if(p.contact>0){ctx.save();ctx.beginPath();ctx.rect(0,WATER_Y,DESIGN_W,DESIGN_H-WATER_Y);ctx.clip();ctx.globalAlpha=.64;paddleShape(ctx,x+.8,p,true);ctx.restore();}
}
function arm(ctx,sx,sy,hx,hy,bend,back=false){
 const e=elbowPoint(sx,sy,hx,hy,back?20:21,back?23:24,bend);
 line(ctx,[[sx,sy],[e.x,e.y]],back?5.5:8.3,back?'#a69d89':'#817b6d');
 line(ctx,[[sx-.6,sy-.5],[e.x,e.y]],back?4.2:6.7,back?'#c9c0ac':'#e7dfd2');
 line(ctx,[[e.x,e.y],[hx,hy]],back?3.6:5.0,back?'#876448':'#8d5a39');
 line(ctx,[[e.x,e.y-.6],[hx,hy-.5]],back?2.6:3.5,back?'#b68b64':'#c99c76');
}
function body(ctx,img,x,p,i){
 // The same photographic asset is anchored to the seated hip. Small
 // differences in height and phase keep a coordinated crew from looking cloned.
 const scale=[.98,1.03,.95,1.01,.97,1.04,.96,1][i],hipY=127,shoulder=43*scale;
 const sx=x+Math.sin(p.lean)*shoulder+3,sy=hipY-Math.cos(p.lean)*shoulder;
 const topX=x+p.gripX,topY=p.gripY,handX=x+p.lowerX,handY=p.lowerY;
 arm(ctx,sx-3,sy+1,topX,topY,-1,true);
 ctx.save();ctx.translate(x,hipY);ctx.rotate(p.lean);ctx.scale(scale,scale);
 ctx.beginPath();ctx.moveTo(-24,-83);ctx.lineTo(32,-83);ctx.lineTo(32,-24);ctx.lineTo(0,-24);ctx.lineTo(0,12);ctx.lineTo(-24,12);ctx.closePath();ctx.clip();
 ctx.drawImage(img,-20,-78,49,77);ctx.restore();
 arm(ctx,sx,sy,handX,handY,-1);
}
function hands(ctx,x,p){ellipse(ctx,x+p.gripX,p.gripY,3.1,2.4,'#c99b76');ellipse(ctx,x+p.lowerX,p.lowerY,3.0,2.3,'#d2a582')}
function trail(ctx,x,p){
 // Historical disturbance points are anchored to where the blade passed,
 // not to its current position. Rings spread out and decay after extraction.
 for(const s of wakeSamples(p.phase)){
  const at=x+s.x,rx=4+s.age*32,ry=1+s.age*7;
  ctx.beginPath();ctx.ellipse(at,WATER_Y+2+s.age*5,rx,ry,0,Math.PI*.12,Math.PI*1.85);
  ctx.lineWidth=.8;ctx.strokeStyle=rgba(217,246,237,s.alpha*.52);ctx.stroke();
 }
}
function splash(ctx,x,p){
 const intensity=p.contact,ph=p.phase,at=x+p.waterX;
 if(intensity>.001){
  for(let j=0;j<2;j++){ctx.beginPath();ctx.ellipse(at-j*4,WATER_Y+j*1.2,5+j*5,1.4+j*.8,0,Math.PI*.15,Math.PI*1.9);ctx.lineWidth=.9;ctx.strokeStyle=rgba(237,250,242,intensity*(.64-j*.19));ctx.stroke()}
 }
 // Short ballistic arcs emitted at catch and extraction. Sampling the
 // previous contact means extraction droplets still fall after the blade lifts.
 for(const t of [0,.49]){
  const age=(ph-t+1)%1;if(age>.17)continue;
  const past=strokePose(t+.012),strength=past.contact*(1-age/.17);
  for(let i=0;i<5;i++){
   const v=(i-2)*17,vy=46+i*6,px=x+past.waterX+v*age,py=WATER_Y-vy*age+380*age*age;
   if(py<=WATER_Y+1)ellipse(ctx,px,py,.8+i%2*.35,.65,rgba(245,255,248,strength*.76));
  }
 }
}
function makeFrame(hull,rower,phase,rest=false){
 const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;const ctx=c.getContext('2d');ctx.scale(WIDTH/DESIGN_W,HEIGHT/DESIGN_H);
 const crew=CREW_OFFSETS.map((offset,i)=>({x:115+i*65,p:strokePose(phase+offset)}));
 // Soft shadow and broken warm highlight mirrored just below the hull.
 ellipse(ctx,360,154,292,5,'rgba(17,53,50,.20)');
 for(let i=0;i<10;i++){const x=100+i*57+Math.sin(phase*2*Math.PI+i)*4;line(ctx,[[x,158+i%2],[x+14,158+i%2]],1.1,'rgba(214,170,93,.15)')}
 if(!rest)for(const {x,p} of crew)trail(ctx,x,p);
 for(let i=0;i<crew.length;i++)body(ctx,rower,crew[i].x,crew[i].p,i);
 ctx.drawImage(hull,0,68,720,88);
 for(const {x,p} of crew){paddle(ctx,x,p);hands(ctx,x,p);if(!rest)splash(ctx,x,p)}
 return c;
}
export function loadCrewFrames(){
 if(!framesPromise){framesPromise=Promise.all([image('/learning-race/dragon-hull-v2.webp'),image('/learning-race/rower-v2.webp')]).then(async([hull,rower])=>{
 const frames=[];for(let i=0;i<FRAME_COUNT;i++){frames.push(makeFrame(hull,rower,i/FRAME_COUNT));if(i%4===3)await new Promise(r=>setTimeout(r,0));}frames.push(makeFrame(hull,rower,.79,true));return frames;
 }).catch(e=>{framesPromise=null;throw e})}
 return framesPromise;
}
