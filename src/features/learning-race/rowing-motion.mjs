// One complete sculling cycle. All values are in the 720 × 180 design space.
// Body rotation is anchored at the seat; hand follows the shaft, not a separate animation.
export const WATER_Y=154;
export const FRAME_COUNT=40;
export const STROKE_KEYS=[
 {t:0,lean:.21,gripX:19,gripY:63,bladeX:43,bladeY:160},
 {t:.13,lean:.18,gripX:17,gripY:67,bladeX:36,bladeY:171},
 {t:.46,lean:-.10,gripX:9,gripY:68,bladeX:-25,bladeY:168},
 {t:.60,lean:-.14,gripX:4,gripY:58,bladeX:-37,bladeY:145},
 {t:.79,lean:.02,gripX:15,gripY:55,bladeX:3,bladeY:132},
 {t:1,lean:.21,gripX:19,gripY:63,bladeX:43,bladeY:160}
];
const smooth=x=>x*x*(3-2*x);
export function strokePose(phase){
 const p=((phase%1)+1)%1;
 const i=STROKE_KEYS.findIndex((k,i)=>i>0&&p<=k.t);
 const a=STROKE_KEYS[i-1],b=STROKE_KEYS[i],f=smooth((p-a.t)/(b.t-a.t));
 const o={phase:p};for(const k of ['lean','gripX','gripY','bladeX','bladeY'])o[k]=a[k]+(b[k]-a[k])*f;
 // Contact occurs in world space, and fades as the blade exits.
 o.contact=Math.max(0,Math.min(1,(o.bladeY-WATER_Y)/10));
 o.fraction=Math.max(0,Math.min(1,(WATER_Y-o.gripY)/(o.bladeY-o.gripY)));
 o.waterX=o.gripX+(o.bladeX-o.gripX)*o.fraction;
 // Grip positions are fixed relative to the same shaft.
 o.lowerX=o.gripX+(o.bladeX-o.gripX)*.36;
 o.lowerY=o.gripY+(o.bladeY-o.gripY)*.36;
 return o;
}
export function strokeSpeed(phase,moving,visible,reduced=false){
 if(!visible||reduced||phase==='paused'||phase==='finished')return 0;
 if(moving)return .85;
 return phase==='active'?.48:0;
}
export function advancePhase(phase,speed,seconds){
 return ((phase+speed*Math.max(0,Math.min(.1,seconds)))%1+1)%1;
}
