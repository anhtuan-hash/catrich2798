// All positions are normalized pond coordinates; decor is a private local draft
// until explicitly saved. No network or account-data changes.
export const ASSETS=[
 {id:'lotus',en:'Lotus',vi:'Sen',size:.17,water:true},
 {id:'stone',en:'Stone',vi:'Đá',size:.15,water:false},
 {id:'lantern',en:'Lantern',vi:'Đèn đá',size:.20,water:false},
 {id:'bamboo',en:'Bamboo',vi:'Tre',size:.25,water:false},
];
export const VIEWS=['surface','underwater','companion','builder'];
export const MAX_DECOR=20;
const bound=(x,a,b)=>Math.min(b,Math.max(a,x));
const finite=(x,f)=>Number.isFinite(x)?x:f;
export function safeDecor(value){
 if(!Array.isArray(value))return [];
 const ids=new Set(),out=[];
 for(const d of value){
  if(!d||typeof d.id!=='string'||d.id.length>80||ids.has(d.id)||!ASSETS.some(a=>a.id===d.kind))continue;
  ids.add(d.id);out.push({id:d.id,kind:d.kind,x:bound(finite(d.x,.5),.06,.94),y:bound(finite(d.y,.5),.08,.92),rotation:((finite(d.rotation,0)%360)+360)%360,scale:bound(finite(d.scale,1),.55,1.8)});
  if(out.length===MAX_DECOR)break;
 }
 return out;
}
export function newDecor(kind,x,y,id){return safeDecor([{id,kind,x,y,rotation:0,scale:1}])[0]||null;}
export function editDecor(items,id,patch){return safeDecor(items.map(d=>d.id===id?{...d,...patch,id:d.id,kind:d.kind}:d));}
export function decorPoint(kind,x,y){
 const a=ASSETS.find(a=>a.id===kind);if(!a)return null;
 x=bound(x,.06,.94);y=bound(y,.08,.92);
 // Stone, lantern, bamboo belong on the bank, not floating in open water.
 if(!a.water&&x>.28&&x<.72&&y>.24&&y<.76){
  const distances=[x-.28,.72-x,y-.24,.76-y],i=distances.indexOf(Math.min(...distances));
  if(i===0)x=.26;if(i===1)x=.74;if(i===2)y=.22;if(i===3)y=.78;
 }
 return{x,y};
}
export function makeBuilder(saved){
 let items=safeDecor(saved),history=[];const initial=JSON.stringify(items);
 const push=()=>{history.push(items.map(d=>({...d})));if(history.length>35)history.shift();};
 return {
  get items(){return items},get canUndo(){return history.length>0},get dirty(){return JSON.stringify(items)!==initial},
  place(kind,x,y,id){if(items.length>=MAX_DECOR)return null;const p=decorPoint(kind,x,y);if(!p)return null;const d=newDecor(kind,p.x,p.y,id);if(!d||items.some(v=>v.id===id))return null;push();items=[...items,d];return d;},
  change(id,patch,{record=true}={}){const d=items.find(d=>d.id===id);if(!d)return false;if(record)push();if(patch.x!==undefined||patch.y!==undefined){const p=decorPoint(d.kind,finite(patch.x,d.x),finite(patch.y,d.y));patch={...patch,...p};}items=editDecor(items,id,patch);return true;},
  checkpoint(){push();},
  remove(id){if(!items.some(d=>d.id===id))return false;push();items=items.filter(d=>d.id!==id);return true;},
  undo(){if(!history.length)return false;items=history.pop();return true;},
  snapshot(){return safeDecor(items);}
 };
}
// 3D-like camera projection from shared simulation x/z/depth. Scene is drawn
// with layered texture meshes rather than a heavy full 3D engine.
export function surfaceProjection(f,s){
 const x=(f.x-s.camera.x)*s.zoom+.5,y=(f.y-s.camera.y)*s.zoom+.5;
 return{x:x*s.w,y:(.14+.82*y)*s.h};
}
// y represents range through the pond; depth represents vertical immersion.
export const underwaterNear=f=>bound(((f.y??.55)-.225)/.65,0,1);
export function underwaterProjection(f,s){
 const near=underwaterNear(f),depth=bound(f.depth??.5,0,1),camDepth=bound(s.cameraDepth??.43,.12,.9);
 const k=.94+near*.27;
 const vertical=.18+depth*.64+near*.16-(camDepth-.43)*.25;
 return{x:((f.x-s.camera.x)*s.zoom*k+.5)*s.w,y:vertical*s.h};
}
// Foreshorten near head-on; blend the two horizontal orientations rather
// than rotating a flat fish image through 180 degrees.
export function sidePose(f){
 const direction=bound(f.sideDirection??Math.sin(f.angle??0),-1,1),blend=bound((direction+.24)/.48,0,1),mix=blend*blend*(3-2*blend);
 return{mix,longitudinal:.38+.62*Math.pow(Math.abs(direction),.58),pitch:bound(((f.targetDepth??.43)-(f.depth??.43))*.26,-.12,.12)};
}
export function projection(f,s){
 const a=surfaceProjection(f,s),b=underwaterProjection(f,s),m=bound(s.viewMix??0,0,1);
 return{x:a.x+(b.x-a.x)*m,y:a.y+(b.y-a.y)*m};
}
export function surfaceUnproject(px,py,s){
 return{x:bound((px/s.w-.5)/s.zoom+s.camera.x,.06,.94),y:bound(((py/s.h-.14)/.82-.5)/s.zoom+s.camera.y,.08,.92)};
}
export function viewUnproject(px,py,s){
 const a=surfaceUnproject(px,py,s);if((s.viewMix??0)<.5)return a;
 // Horizontal view selects a swim destination in the shared pond.
 const near=.54,k=.94+near*.27;return{x:bound((px/s.w-.5)/(s.zoom*k)+s.camera.x,.06,.94),y:.225+.65*near,depth:bound((py/s.h-.18-near*.16+((s.cameraDepth??.43)-.43)*.25)/.64,.06,.96)};
}
export function calendarMood(now=new Date()){
 const hour=Number(new Intl.DateTimeFormat('en-GB',{timeZone:'Asia/Ho_Chi_Minh',hour:'2-digit',hourCycle:'h23'}).format(now));
 return hour<5||hour>=20?'moon':hour<9?'morning':hour<16?'lotus':hour<19?'sunset':'zen';
}
