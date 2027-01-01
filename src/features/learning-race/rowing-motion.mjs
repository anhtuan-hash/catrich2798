// Periodic pose curve in the 720 × 180 design space. One cycle = catch,
// drive, extraction and recovery. Angles and positions are screen projections.
export const WATER_Y=154;
export const FRAME_COUNT=48;
export const STROKE_KEYS=[
 {t:0,lean:.30,gripX:22,gripY:63,bladeX:48,bladeY:158},
 {t:.12,lean:.24,gripX:22,gripY:70,bladeX:42,bladeY:172},
 {t:.28,lean:.02,gripX:13,gripY:69,bladeX:7,bladeY:173},
 {t:.46,lean:-.20,gripX:4,gripY:66,bladeX:-32,bladeY:168},
 {t:.60,lean:-.17,gripX:5,gripY:49,bladeX:-37,bladeY:141},
 {t:.79,lean:.05,gripX:16,gripY:47,bladeX:12,bladeY:135}
];
const KEYS=['lean','gripX','gripY','bladeX','bladeY'];
const clamp=(x,lo,hi)=>Math.max(lo,Math.min(hi,x));
const wrap=p=>((p%1)+1)%1;
// Monotone Hermite tangents preserve velocity through waypoints without
// overshooting the intended pose, including the wrap at phase 1.
function tangent(i,k){
 const n=STROKE_KEYS.length,a=STROKE_KEYS[(i+n-1)%n],b=STROKE_KEYS[i],c=STROKE_KEYS[(i+1)%n];
 const h0=b.t-a.t+(i===0?1:0),h1=c.t-b.t+(i===n-1?1:0);
 const d0=(b[k]-a[k])/h0,d1=(c[k]-b[k])/h1;
 if(d0*d1<=0)return 0;
 const w0=2*h1+h0,w1=h1+2*h0;
 return (w0+w1)/(w0/d0+w1/d1);
}
const slopes=STROKE_KEYS.map((_,i)=>Object.fromEntries(KEYS.map(k=>[k,tangent(i,k)])));
export function strokePose(phase){
 const p=wrap(phase),n=STROKE_KEYS.length;
 let i=n-1;for(let j=0;j<n-1;j++)if(p<STROKE_KEYS[j+1].t){i=j;break;}
 const a=STROKE_KEYS[i],b=STROKE_KEYS[(i+1)%n],h=(i===n-1?1:b.t)-a.t,u=(p-a.t)/h,u2=u*u,u3=u2*u;
 const o={phase:p};
 for(const k of KEYS)o[k]=(2*u3-3*u2+1)*a[k]+(u3-2*u2+u)*h*slopes[i][k]+(-2*u3+3*u2)*b[k]+(u3-u2)*h*slopes[(i+1)%n][k];
 // A rigid paddle in projection: modest foreshortening on recovery, no
 // telescoping shaft. Both grips follow the same shaft.
 let dx=o.bladeX-o.gripX,dy=o.bladeY-o.gripY;
 const projected=Math.hypot(dx,dy),length=clamp(projected,88,108);
 o.bladeX=o.gripX+dx*length/projected;o.bladeY=o.gripY+dy*length/projected;
 dx=o.bladeX-o.gripX;dy=o.bladeY-o.gripY;
 o.contact=clamp((o.bladeY-WATER_Y)/11,0,1);
 o.fraction=clamp((WATER_Y-o.gripY)/dy,0,1);
 o.waterX=o.gripX+dx*o.fraction;
 o.lowerX=o.gripX+dx*.36;o.lowerY=o.gripY+dy*.36;
 return o;
}
// Two-link 2D inverse kinematics: keep shoulder-elbow-wrist articulation
// coherent. If a target exceeds projected reach, allow straight extension.
export function elbowPoint(sx,sy,hx,hy,upper,lower,bend=1){
 const dx=hx-sx,dy=hy-sy,d=Math.hypot(dx,dy);
 if(d<1e-6)return {x:sx,y:sy+upper*bend};
 if(d>=upper+lower)return {x:sx+dx*upper/d,y:sy+dy*upper/d};
 const a=clamp((upper*upper-lower*lower+d*d)/(2*d),-upper,upper);
 const h=Math.sqrt(Math.max(0,upper*upper-a*a))*bend;
 return {x:sx+dx*a/d-dy*h/d,y:sy+dy*a/d+dx*h/d};
}
// The disturbance persists at historical contact points, expanding and
// fading through recovery instead of disappearing when the blade exits.
export function wakeSamples(phase){
 return [.035,.09,.16,.245,.34,.44].flatMap(age=>{
  const p=strokePose(phase-age);
  if(p.contact<=.01)return [];
  return [{x:p.waterX-age*24,age,alpha:p.contact*(1-age/.47)**1.9}];
 });
}
export const CREW_OFFSETS=[-.023,.005,-.009,.017,.004,.029,.015,.041];
export function strokeSpeed(phase,moving,visible,reduced=false){
 if(!visible||reduced||phase==='paused'||phase==='finished')return 0;
 if(moving)return .85;
 return phase==='active'?.48:0;
}
export function advancePhase(phase,speed,seconds){
 return wrap(phase+speed*clamp(seconds,0,.1));
}
