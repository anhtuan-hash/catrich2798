import {strokePose,FRAME_COUNT,WATER_Y} from './rowing-motion.mjs';
export const WIDTH=600,HEIGHT=150;
const DESIGN_W=720,DESIGN_H=180;
let framesPromise;
const image=(src)=>new Promise((resolve,reject)=>{const img=new Image();img.onload=()=>resolve(img);img.onerror=reject;img.src=src;});
const rgba=(r,g,b,a)=>'rgba('+r+','+g+','+b+','+a+')';
function line(ctx,points,width,style){ctx.beginPath();ctx.moveTo(...points[0]);for(const p of points.slice(1))ctx.lineTo(...p);ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.strokeStyle=style;ctx.stroke()}
function ellipse(ctx,x,y,rx,ry,color){ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2);ctx.fillStyle=color;ctx.fill()}
function paddle(ctx,x,p){
 const dx=p.bladeX-p.gripX,dy=p.bladeY-p.gripY,len=Math.hypot(dx,dy),angle=Math.atan2(dy,dx);
 ctx.save();ctx.translate(x+p.gripX,p.gripY);ctx.rotate(angle);
 // Grain-like tonal edges on the shaft and a carved, tapered blade.
 const shaft=ctx.createLinearGradient(0,-2,0,2);shaft.addColorStop(0,'#e1b98a');shaft.addColorStop(.45,'#a16d38');shaft.addColorStop(1,'#634122');
 line(ctx,[[0,0],[len-14,0]],3.6,shaft);
 const blade=ctx.createLinearGradient(0,-6,0,6);blade.addColorStop(0,'#9a6033');blade.addColorStop(.44,'#d09d61');blade.addColorStop(1,'#714521');
 ctx.beginPath();ctx.moveTo(len-23,-1.9);ctx.quadraticCurveTo(len-16,-5.5,len-5,-5.5);ctx.quadraticCurveTo(len+3,-5.4,len+3,0);ctx.quadraticCurveTo(len+3,5.4,len-5,5.5);ctx.quadraticCurveTo(len-16,5.5,len-23,1.9);ctx.closePath();ctx.fillStyle=blade;ctx.fill();
 ctx.restore();
}
function body(ctx,img,x,p,variation){
 // The photographic torso tilts around the seated hip. Hull masks the thighs.
 ctx.save();ctx.translate(x,113);ctx.rotate(p.lean);
 // Retain the photographic head, shirt and hip; mask the original seated arms.
 ctx.beginPath();ctx.moveTo(-24,-83);ctx.lineTo(32,-83);ctx.lineTo(32,-24);ctx.lineTo(0,-24);ctx.lineTo(0,12);ctx.lineTo(-24,12);ctx.closePath();ctx.clip();
 ctx.drawImage(img,-20,-78,49,77);ctx.restore();
 // Calculate near-side shoulder by rotating its offset around the same joint.
 const shoulderX=x+Math.sin(p.lean)*36+3,shoulderY=113-Math.cos(p.lean)*36;
 const handX=x+p.lowerX,handY=p.lowerY;
 const elbowX=(shoulderX+handX)*.5-4,elbowY=(shoulderY+handY)*.5+9;
 // Short cream sleeve, shaded forearm, fingers close around the actual shaft.
 line(ctx,[[shoulderX,shoulderY],[elbowX,elbowY]],8.8,'#8f897b');
 line(ctx,[[shoulderX-1,shoulderY-1],[elbowX,elbowY]],7.3,'#e5ddd0');
 line(ctx,[[elbowX,elbowY],[handX,handY]],4.9,'#8d5a39');
 line(ctx,[[elbowX,elbowY-1],[handX,handY-1]],3.3,'#c89a73');
 // Far arm joins the top grip; drawn behind the shaft's visible hand.
 const topX=x+p.gripX,topY=p.gripY;
 line(ctx,[[shoulderX-3,shoulderY+2],[shoulderX+6,shoulderY-7],[topX,topY]],3.8,'#b88a64');
}
function hands(ctx,x,p){ellipse(ctx,x+p.gripX,p.gripY,3.1,2.4,'#c99b76');ellipse(ctx,x+p.lowerX,p.lowerY,3.0,2.3,'#d2a582')}
function splash(ctx,x,p){
 if(p.contact<=.001)return;
 const at=x+p.waterX,intensity=p.contact,ph=p.phase;
 // Water is clipped at the blade's actual intersection with the surface.
 for(let j=0;j<3;j++){const r=7+j*7;ctx.beginPath();ctx.ellipse(at-j*3,WATER_Y+j*.8,r,1.6+j*.5,0,Math.PI*.13,Math.PI*1.93);ctx.lineWidth=.8;ctx.strokeStyle=rgba(227,250,246,intensity*(.48-j*.11));ctx.stroke()}
 const burst=Math.max(0,1-Math.abs(ph-.12)*5)+Math.max(0,1-Math.abs(ph-.49)*9)*.65;
 for(let i=0;i<5;i++){const s=i*1.9;const px=at-3+i*2.2,py=WATER_Y-2-Math.abs(Math.sin(s+ph*18))*9*burst;ellipse(ctx,px,py,.8,.9,rgba(248,255,245,intensity*burst*.8));}
}
function makeFrame(hull,rower,phase){
 const c=document.createElement('canvas');c.width=WIDTH;c.height=HEIGHT;const ctx=c.getContext('2d');ctx.scale(WIDTH/DESIGN_W,HEIGHT/DESIGN_H);
 const crew=Array.from({length:8},(_,i)=>({x:115+i*65,p:strokePose(phase+i*.009)}));
 // Thin projected water shadow beneath the hull.
 ellipse(ctx,360,153,292,5,'rgba(17,53,50,.18)');
 for(let i=0;i<crew.length;i++)body(ctx,rower,crew[i].x,crew[i].p,i);
 ctx.drawImage(hull,0,68,720,88);
 for(const {x,p} of crew){paddle(ctx,x,p);hands(ctx,x,p);splash(ctx,x,p)}
 return c;
}
export function loadCrewFrames(){
 if(!framesPromise){framesPromise=Promise.all([image('/learning-race/dragon-hull-v2.webp'),image('/learning-race/rower-v2.webp')]).then(async([hull,rower])=>{
 const frames=[];for(let i=0;i<FRAME_COUNT;i++){frames.push(makeFrame(hull,rower,i/FRAME_COUNT));if(i%5===4)await new Promise(r=>setTimeout(r,0));}return frames;
 }).catch(e=>{framesPromise=null;throw e})}
 return framesPromise;
}
