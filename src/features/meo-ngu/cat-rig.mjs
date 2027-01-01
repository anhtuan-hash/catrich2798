// A real three-dimensional articulated skeleton, bound to a photographic relief mesh.
// Coordinates are in the source atlas's 320px cell: x right, y down, z toward camera.
// All 3-D rotations are propagated through the hierarchy; the photo is the skin.
const N=320;
const rad=Math.PI/180,clamp=(v,a,b)=>Math.max(a,Math.min(b,v));
const names=['pelvis','lumbar','chest','neck','head','jaw','earL','earR',
 'shoulderL','elbowL','wristL','frontPawL','shoulderR','elbowR','wristR','frontPawR',
 'hipL','kneeL','hockL','rearPawL','hipR','kneeR','hockR','rearPawR',
 'tailBase','tail1','tail2','tail3','tail4'];
const parents=[-1,0,1,2,3,4,4,4,2,8,9,10,2,12,13,14,0,16,17,18,0,20,21,22,0,24,25,26,27];
export const JOINTS=Object.freeze(names.map((name,i)=>Object.freeze({name,parent:parents[i]})));
const SOURCE={
 stand:{pelvis:[225,155],chest:[102,143],neck:[77,117],head:[51,95],jaw:[39,113],ears:[[45,60],[64,68]],front:[[103,153],[91,190],[92,236],[78,269]],rear:[[226,164],[211,200],[249,233],[243,269]],tail:[[242,125],[268,103],[284,72],[283,42],[266,23]]},
 walk:{pelvis:[225,155],chest:[100,144],neck:[74,116],head:[42,98],jaw:[31,119],ears:[[43,65],[61,75]],front:[[103,153],[93,190],[91,238],[75,269]],rear:[[225,164],[210,200],[246,233],[245,269]],tail:[[243,124],[267,101],[284,71],[283,42],[266,25]]},
 sit:{pelvis:[194,221],chest:[133,163],neck:[115,119],head:[108,78],jaw:[94,103],ears:[[93,39],[126,45]],front:[[129,156],[126,195],[121,238],[118,271]],rear:[[198,216],[178,246],[214,258],[205,271]],tail:[[207,205],[232,163],[251,120],[257,67],[239,29]]},
 feed:{pelvis:[211,202],chest:[119,207],neck:[82,223],head:[55,231],jaw:[42,254],ears:[[49,195],[69,199]],front:[[116,207],[96,229],[87,257],[77,270]],rear:[[210,211],[190,240],[235,256],[232,270]],tail:[[228,199],[252,204],[255,229],[257,255],[239,267]]},
 play:{pelvis:[213,163],chest:[118,205],neck:[85,196],head:[62,185],jaw:[44,204],ears:[[59,149],[81,154]],front:[[115,205],[86,231],[59,255],[41,269]],rear:[[214,169],[198,205],[240,237],[235,269]],tail:[[235,133],[259,105],[278,75],[279,43],[259,26]]}
};
const at=(p,z=0)=>[p[0]/N,p[1]/N,z/N];
function points(key){
 const t=SOURCE[key==='pet'?'sit':key]||SOURCE.stand;
 const p=[at(t.pelvis),at([(t.pelvis[0]+t.chest[0])/2,(t.pelvis[1]+t.chest[1])/2]),at(t.chest),at(t.neck),at(t.head),at(t.jaw,3),at(t.ears[0],8),at(t.ears[1],-8)];
 for(const [arr,z,dx] of [[t.front,13,0],[t.front,-13,12],[t.rear,13,0],[t.rear,-13,-13]])for(const q of arr)p.push(at([q[0]+dx,q[1]],z));
 for(const q of t.tail)p.push(at(q,0));
 return p;
}
const identity=()=>[1,0,0,0,1,0,0,0,1];
function mul(a,b){return [a[0]*b[0]+a[1]*b[3]+a[2]*b[6],a[0]*b[1]+a[1]*b[4]+a[2]*b[7],a[0]*b[2]+a[1]*b[5]+a[2]*b[8],a[3]*b[0]+a[4]*b[3]+a[5]*b[6],a[3]*b[1]+a[4]*b[4]+a[5]*b[7],a[3]*b[2]+a[4]*b[5]+a[5]*b[8],a[6]*b[0]+a[7]*b[3]+a[8]*b[6],a[6]*b[1]+a[7]*b[4]+a[8]*b[7],a[6]*b[2]+a[7]*b[5]+a[8]*b[8]]}
function rotate(x,y,z){const a=Math.cos(x),b=Math.sin(x),c=Math.cos(y),d=Math.sin(y),e=Math.cos(z),f=Math.sin(z);return mul([e,-f,0,f,e,0,0,0,1],mul([c,0,d,0,1,0,-d,0,c],[1,0,0,0,a,-b,0,b,a]))}
const vec=(m,x,y,z)=>[m[0]*x+m[1]*y+m[2]*z,m[3]*x+m[4]*y+m[5]*z,m[6]*x+m[7]*y+m[8]*z];
export function makeRig(key){return {key,rest:points(key),angles:new Float32Array(names.length*3),matrices:[],world:[]}}
export function solveRig(rig,s,dt,gain=1,reduced=false){
 const a=rig.angles,k=1-Math.exp(-Math.max(0,dt)*12),g=reduced?0:gain;
 const cycle=s.gait*Math.PI*2,walk=s.pose==='walk'?1:0,play=s.pose==='play'?1:0,feed=s.pose==='feed'?1:0,pet=s.pose==='pet'?1:0;
 const breathe=Math.sin(s.tailPhase*1.8),look=s.attention>0?clamp((s.attendX-s.x)*(s.facing===1?-1:1)*2.2,-1,1):0;
 const tailRate=s.tailPhase*2.1,t=s.tailPower;
 function set(i,x=0,y=0,z=0){const j=i*3;a[j]+=(x*rad*g-a[j])*k;a[j+1]+=(y*rad*g-a[j+1])*k;a[j+2]+=(z*rad*g-a[j+2])*k}
 set(0,0,0,0);set(1,breathe*.75,0,walk*Math.sin(cycle*2)*.8);set(2,breathe*.9,walk*Math.sin(cycle)*.8,breathe*.65);
 set(3,pet*1.5,look*5,feed*Math.sin(s.phase*3)*2+walk*Math.sin(cycle*2)*1.6);
 set(4,pet*Math.sin(s.phase*2)*2,look*12+Math.sin(s.tailPhase*.65)*2,pet*1.6+look*1.8);
 set(5,0,0,feed*Math.sin(s.phase*5)*2.2);
 set(6,0,Math.sin(s.tailPhase*1.3)*2.4,Math.sin(s.tailPhase*3.4)*.9);
 set(7,0,Math.sin(s.tailPhase*1.1+.7)*2.4,Math.sin(s.tailPhase*2.9+.5)*.9);
 for(let leg=0;leg<4;leg++){
  const i=8+leg*4,ph=cycle+[0,Math.PI,Math.PI*.63,Math.PI*1.63][leg],swing=Math.sin(ph);
  // The atlas supplies the broad stride; secondary 3D joint flexion follows the
  // gait. Keep stance paws planted and exaggerate only the airborne part.
  const airborne=Math.max(0,swing),amp=walk*airborne,bat=leg===0?play*Math.max(0,Math.sin(s.phase*6)):0;
  set(i,amp*2.0,amp*1.4,amp*swing*4-bat*5);
  set(i+1,amp*1.7,0,-amp*5+bat*4);
  set(i+2,0,0,amp*3+bat*2);
  set(i+3,0,0,amp*1.1);
 }
 for(let i=24;i<29;i++){const u=i-24;set(i,Math.sin(tailRate-u*.62)*t*(2+u*.8),Math.cos(tailRate-u*.55)*t*(3+u*1.0),Math.sin(tailRate-u*.67)*t*(3.0+u*1.7))}
 const rest=rig.rest;
 for(let i=0;i<names.length;i++){
  const j=i*3,p=parents[i],local=rotate(a[j],a[j+1],a[j+2]);
  if(p<0){rig.world[i]=rest[i].slice();rig.matrices[i]=local;continue}
  const r=vec(rig.matrices[p],rest[i][0]-rest[p][0],rest[i][1]-rest[p][1],rest[i][2]-rest[p][2]);
  rig.world[i]=[rig.world[p][0]+r[0],rig.world[p][1]+r[1],rig.world[p][2]+r[2]];rig.matrices[i]=mul(rig.matrices[p],local);
 }
 return rig;
}
function segDist(x,y,z,a,b){const dx=b[0]-a[0],dy=b[1]-a[1],dz=b[2]-a[2],n=dx*dx+dy*dy+dz*dz;
 const t=n?clamp(((x-a[0])*dx+(y-a[1])*dy+(z-a[2])*dz)/n,0,1):0;
 return (x-a[0]-dx*t)**2+(y-a[1]-dy*t)**2+(z-a[2]-dz*t)**2
}
// Precompute skin indices/weights per authored silhouette. A slight relief bulge
// gives real depth to the profile, whilst leaving the approved photo texture intact.
export function bindSkin(rig,res=26){
 const count=(res+1)**2,rest=new Float32Array(count*3),ids=new Uint8Array(count*3),weights=new Float32Array(count*3),uv=new Float32Array(count*2),indices=new Uint16Array(res*res*6);
 let n=0;
 for(let iy=0;iy<=res;iy++)for(let ix=0;ix<=res;ix++){
  const x=ix/res,y=iy/res,z=.022*Math.max(0,1-((x-.5)/.48)**2-((y-.56)/.42)**2);rest.set([x,y,z],n*3);uv.set([x,y],n*2);
  const scores=rig.rest.map((j,i)=>({i,d:segDist(x,y,z,j,rig.rest[parents[i]<0?i:parents[i]])}));
  scores.sort((a,b)=>a.d-b.d);
  let sum=0;for(let j=0;j<3;j++){const q=scores[j];ids[n*3+j]=q.i;const v=1/(q.d+.0007)**1.6;weights[n*3+j]=v;sum+=v}
  for(let j=0;j<3;j++)weights[n*3+j]/=sum;n++
 }
 let q=0;for(let y=0;y<res;y++)for(let x=0;x<res;x++){const a=y*(res+1)+x,b=a+1,c=a+res+1,d=c+1;indices.set([a,b,c,b,d,c],q);q+=6}
 return {rest,ids,weights,uv,indices,positions:new Float32Array(count*2)};
}
export function deformSkin(rig,skin,mirror=false,gain=1){
 const {rest,ids,weights,positions}=skin;
 for(let i=0;i<positions.length/2;i++){
  const x=rest[i*3],y=rest[i*3+1],z=rest[i*3+2];let ox=0,oy=0,oz=0;
  for(let j=0;j<3;j++){const id=ids[i*3+j],w=weights[i*3+j],a=rig.rest[id],b=rig.world[id],m=rig.matrices[id];
   const dx=x-a[0],dy=y-a[1],dz=z-a[2];ox+=(b[0]+m[0]*dx+m[1]*dy+m[2]*dz)*w;oy+=(b[1]+m[3]*dx+m[4]*dy+m[5]*dz)*w;oz+=(b[2]+m[6]*dx+m[7]*dy+m[8]*dz)*w;
  }
  // Preserve the photographed paw line. Depth influences subtle parallax only.
  const pin=1-clamp((y-.79)/.08,0,1)*.87;
  const px=x+(ox-x+(ox-.5)*(oz-z)*.11)*gain*pin,py=y+(oy-y+(oy-.8625)*(oz-z)*.11)*gain*pin;
  positions[i*2]=2*(mirror?1-px:px)-1;positions[i*2+1]=1-2*py;
 }
 return positions;
}
