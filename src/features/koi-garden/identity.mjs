// One stable longitudinal skin map per fish. The approved dorsal artwork is
// the pigment source; lateral artwork supplies anatomy/alpha and eye detail,
// never independently painted body markings. All views share the same warp.
export const ID_COLS=4, ID_ROWS=4;
export const identitySlot=i=>({column:i%ID_COLS,row:Math.floor(i/ID_COLS)});
export function identitySpec(i,breed){
 const generation=Math.floor(i/5),seed=(i*7+3)%11;
 return {slot:i,breed,warp:generation===0?0:(generation%2?1:-1)*(.035+seed*.002),width:generation===0?1:.94+seed*.012,tone:breed===2?1+(seed-5)*.018:1};
}
export const identityY=(t,s)=>Math.max(0,Math.min(1,t+s.warp*Math.sin(Math.PI*t)*Math.sin(2*Math.PI*t+.65)));
const clamp=(x,a=0,b=1)=>Math.max(a,Math.min(b,x));
const mix=(a,b,t)=>a+(b-a)*t;
const smooth=(a,b,x)=>{const t=clamp((x-a)/(b-a));return t*t*(3-2*t);};
const dorsalWidth=[[0,.025],[.07,.10],[.17,.175],[.30,.19],[.43,.19],[.60,.14],[.73,.085],[.82,.045],[1,.03]];
const sideWidth=[[0,.015],[.07,.08],[.17,.16],[.30,.19],[.43,.20],[.60,.15],[.73,.095],[.82,.05],[1,.03]];
function curve(points,t){for(let k=1;k<points.length;k++){if(t<=points[k][0]){const [a,b]=points[k-1],[c,d]=points[k];return mix(b,d,clamp((t-a)/(c-a)));}}return points.at(-1)[1];}
function makeCanvas(w,h){const c=document.createElement('canvas');c.width=w;c.height=h;return c;}
function pixels(img){const c=makeCanvas(img.width,img.height),ctx=c.getContext('2d',{willReadFrequently:true});ctx.drawImage(img,0,0);return ctx.getImageData(0,0,c.width,c.height);}
function sample(data,breed,x,y,out){const cw=data.width/5,px=clamp(x)* (cw-1),py=clamp(y)*(data.height-1),ix=Math.floor(px),iy=Math.floor(py),fx=px-ix,fy=py-iy;const x2=Math.min(cw-1,ix+1),y2=Math.min(data.height-1,iy+1);let a=(iy*data.width+breed*cw+ix)*4,b=(iy*data.width+breed*cw+x2)*4,c=(y2*data.width+breed*cw+ix)*4,d=(y2*data.width+breed*cw+x2)*4;for(let j=0;j<4;j++)out[j]=mix(mix(data.data[a+j],data.data[b+j],fx),mix(data.data[c+j],data.data[d+j],fx),fy);return out;}
// Atlas views are generated once on load, not per frame. Each side shares
// the dorsal longitudinal coordinate, and exposes the corresponding flank.
export function buildIdentityAtlases(dorsal,lateral,specs){
 const top=pixels(dorsal),side=pixels(lateral),w=192,h=384;
 const build=flank=>{
  const atlas=makeCanvas(w*ID_COLS,h*ID_ROWS),ctx=atlas.getContext('2d'),out=ctx.createImageData(atlas.width,atlas.height);
  const src=[0,0,0,0],skin=[0,0,0,0],fin=[0,0,0,0],spine=[0,0,0,0];
  for(const spec of specs){const {column,row}=identitySlot(spec.slot);for(let y=0;y<h;y++){
   const t=y/(h-1),u=identityY(t,spec),dw=curve(dorsalWidth,u),sw=curve(sideWidth,u);sample(top,spec.breed,.5,u,spine);
   for(let x=0;x<w;x++){const p=(x/(w-1)-.5)/spec.width+.5;if(p<0||p>1)continue;
    const k=((row*h+y)*atlas.width+column*w+x)*4;
    if(flank===0){sample(top,spec.breed,p,u,src);for(let j=0;j<3;j++)out.data[k+j]=src[j]*spec.tone;out.data[k+3]=src[3];continue;}
    // Align the lateral template's nose and tail to the dorsal anatomy.
    const sy=.062+.89*u,center=.51-.025*u;
    sample(side,spec.breed,p,sy,src);if(src[3]<2)continue;
    const q=(p-center)/Math.max(.012,sw),body=(1-smooth(.80,1.40,Math.abs(q)))*(1-smooth(.74,.86,u));
    // From visible spine to flank, use the corresponding side of the SAME
    // dorsal skin map; toward the belly use a natural pale transition.
    const flankPos=clamp((q+1)*.5),sx=.5+flank*dw*Math.min(.68,flankPos*.91);
    sample(top,spec.breed,sx,u,skin);
    const shade=(.85+.17*Math.sin(Math.PI*flankPos))*(1-.15*smooth(.68,1,flankPos));
    const belly=smooth(.48,1,flankPos)*.78;
    const base=spec.breed===2?[219,177,66]:spec.breed===4?[144,87,43]:[215,215,198];
    // Fin pigmentation is taken from the dorsal fin/tail region too.
    sample(top,spec.breed,.5+flank*dw*.45,u,fin);
    const tail=smooth(.77,.84,u),finShade=.88+.12*clamp((src[0]+src[1]+src[2])/540);
    const eyeY=spec.breed===1?.145:.158;const eye=1-smooth(.016,.032,Math.hypot(p-.516,(sy-eyeY)*2));
    for(let j=0;j<3;j++){
     const reliable=smooth(120,235,skin[3]);const pigment=mix(mix(spine[3]>130?spine[j]:base[j],skin[j],reliable),base[j],belly)*shade;
     const finPigment=mix(base[j],fin[j],tail*.48*smooth(140,240,fin[3]))*finShade;
     out.data[k+j]=mix(mix(finPigment,pigment,body),src[j],eye)*spec.tone;
    }
    out.data[k+3]=src[3];
   }
  }}
  ctx.putImageData(out,0,0);return atlas;
 };
 return {top:build(0),right:build(1),left:build(-1)};
}
export function identityBackground(i){const {column,row}=identitySlot(i);return (column/(ID_COLS-1)*100)+'% '+(row/(ID_ROWS-1)*100)+'%';}
