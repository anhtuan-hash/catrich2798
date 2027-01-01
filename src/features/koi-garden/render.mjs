import {ID_COLS,ID_ROWS} from './identity.mjs';
import {clamp} from './model.mjs';
import {ASSETS,projection,surfaceProjection,underwaterNear,sidePose} from './ecosystem.mjs';
const TAU=Math.PI*2;
export function loadImage(url){return new Promise((res,rej)=>{const im=new Image();im.onload=()=>res(im);im.onerror=()=>rej(new Error('Garden artwork could not be loaded'));im.src=url;});}
const vertex=`attribute vec2 a; varying vec2 uv; void main(){uv=vec2(a.x*.5+.5,.5-a.y*.5);gl_Position=vec4(a,0.,1.);}`;
const pondFrag=`precision mediump float; varying vec2 uv; uniform sampler2D tex;uniform sampler2D tex2;uniform vec2 cover2;uniform float viewMix;uniform float depthCam; uniform vec2 cover;uniform vec2 offset;uniform vec2 size; uniform vec3 tint;uniform float time;uniform float intensity;uniform float light;uniform float zoom;uniform vec3 ripple[3];uniform float aspect;
// Conservative feathered mask in ORIGINAL image coordinates: the pavilion,
// branches, stone bank and foreground lotus should never move with the water.
float waterMask(vec2 q){
 float shore=.19+.22*pow(max(0.,.40-q.x)/.40,1.35)+.055*smoothstep(.76,1.,q.x);
 float edge=.97-.24*pow(abs(q.x-.5)*2.,3.);
 return smoothstep(shore+.018,shore+.085,q.y)*(1.-smoothstep(edge-.07,edge,q.y));
}
void main(){vec2 p=(uv-.5)/zoom+offset;vec2 base=(p-.5)*cover+.5;
float mask=waterMask(base),perspective=smoothstep(.15,.95,base.y);
// Two travelling wave systems, depth-scaled and expressed in source pixels.
float w1=sin(base.x*78.+base.y*42.-time*1.65);
float w2=sin(base.x*37.-base.y*68.+time*1.12);
float w3=sin(base.x*19.+base.y*27.-time*.68);
vec2 wave=vec2(w1*.50+w2*.33+w3*.17,w1*.25-w2*.56+w3*.19);
vec2 v=base+wave*mix(.0010,.0036,perspective)*intensity*mask;
float touchLight=0.;
for(int i=0;i<3;i++){if(ripple[i].z>=2.3||intensity<.1)continue;
 // Ripple centres follow the exact surfaceProjection used by fish and food.
 vec2 d=(p-vec2(ripple[i].x,.14+.82*ripple[i].y))*vec2(aspect,1.);
 float r=length(d),age=ripple[i].z,front=r-age*.115;
 float envelope=exp(-front*front*1050.)*max(0.,1.-age/2.3);
 float pulse=sin(front*155.)*envelope;
 v+=normalize(d+vec2(.0001))*pulse*.0020*intensity*mask;
 touchLight+=pulse*.007*mask*intensity;
}
vec3 c=vec3(0.);if(viewMix<.999)c=texture2D(tex,clamp(v,0.,1.)).rgb;
if(viewMix>.001){vec2 u=(uv-.5)*cover2*(1.-abs(depthCam-.43)*.13)+.5;u+=wave*.0024*intensity;u.y=clamp(u.y+(depthCam-.43)*.055,.002,.998);vec3 deep=texture2D(tex2,clamp(u,0.,1.)).rgb;c=viewMix>=.999?deep:mix(c,deep,viewMix);}
float caustic=pow(max(0.,sin(v.x*58.+sin(v.y*24.+time*.7))*sin(v.y*69.+sin(v.x*16.-time*.5))),8.)*.014*intensity*mix(mask,1.,viewMix);
float shimmer=(w1*.004+w2*.003)*intensity*mix(mask,1.,viewMix);
float shade=1.-length(uv-.5)*.20;vec3 cinematic=mix(c,c*vec3(.89,.95,.90),.8*(1.-viewMix));
gl_FragColor=vec4(cinematic*tint*light*shade+caustic+shimmer+touchLight*(1.-viewMix),1.);}`;
const fishVert=`attribute vec2 a;varying vec2 uv;varying vec2 screenUV;uniform vec2 pos;uniform vec2 viewport;uniform float angle;uniform float lengthPx;uniform float flatten;uniform float phase;uniform float index;uniform float bend;uniform float mirror;uniform float stroke;uniform float turn;uniform float longitudinal;uniform float grid;
void main(){vec2 cell=vec2(mod(index,grid),floor(index/grid));uv=(cell+vec2((a.x*mirror+1.)*.5,(a.y+1.)*.5))/grid;float tail=(a.y+1.)*.5;float envelope=pow(smoothstep(.10,1.,tail),1.65);float flex=sin(phase-tail*4.2)*envelope*.126*stroke-turn*.020*tail*tail;vec2 p=vec2(a.x*lengthPx*.25+flex*lengthPx*bend,a.y*lengthPx*.5*longitudinal);float s=sin(angle),c=cos(angle);p=mat2(c,s,-s,c)*p;p.y*=flatten;vec2 screen=pos+p;screenUV=screen/viewport;gl_Position=vec4(screen.x/viewport.x*2.-1.,1.-screen.y/viewport.y*2.,0.,1.);}`;
const fishFrag=`precision mediump float;
varying vec2 uv;varying vec2 screenUV;
uniform sampler2D tex;uniform sampler2D waterTex;uniform vec2 waterCover;uniform vec2 waterOffset;uniform float cameraZoom;uniform vec3 tint;uniform float light;uniform float depth;uniform float time;uniform float shadow;uniform float opacity;uniform float underwater;uniform float rangeNear;
void main(){
 vec4 c=texture2D(tex,uv);if(c.a<.012)discard;
 if(shadow>.5){gl_FragColor=vec4(.015,.045,.035,c.a*.055*opacity);return;}
 // The surrounding water is sampled at the fish's projected screen position.
 // This approximates reflected light over the submerged body, not a sticker on the pond.
 vec2 waterUV=((screenUV-.5)/cameraZoom+waterOffset-.5)*waterCover+.5;
 vec2 distortion=vec2(sin(waterUV.y*64.+time*.8),sin(waterUV.x*55.-time*.65))*.0016;
 vec3 water=texture2D(waterTex,clamp(waterUV+distortion,0.,1.)).rgb;
 vec3 pigment=c.rgb*tint*light;
 float surface=1.-underwater;
 float reflection=smoothstep(.17,.72,dot(water,vec3(.299,.587,.114)));
 float absorption=surface*(.13+depth*.29)+underwater*(.065+depth*.06+(1.-rangeNear)*.28);
 pigment=mix(pigment,water*tint*light,absorption);
 pigment*=mix(vec3(.75,.88,.82),vec3(.93,.98,.93),underwater);
 float caustic=pow(max(0.,sin(screenUV.x*91.+sin(screenUV.y*42.+time*.6))*sin(screenUV.y*104.+sin(screenUV.x*28.-time*.5))),6.);
 pigment+=vec3(.095,.105,.065)*caustic*(.5+surface*.5)*(1.-depth*.55);
 pigment=mix(pigment,water*tint*light,surface*reflection*(.10+depth*.16));
 // Conservative feathered occluders inside the photographed foreground rocks.
 // Source UV is shared with the background, including crop and depth offset.
 float leftRock=1.-smoothstep(.94,1.02,length((waterUV-vec2(.11,.88))/vec2(.205,.22)));
 float rightRock=1.-smoothstep(.94,1.02,length((waterUV-vec2(.955,.93))/vec2(.165,.205)));
 float occlusion=max(leftRock,rightRock)*underwater;
 float alpha=c.a*mix(.88-depth*.33,.96-depth*.12,underwater)*opacity*(1.-occlusion);
 gl_FragColor=vec4(pigment,alpha);
}`;
const decorVert=`attribute vec2 a;varying vec2 uv;uniform vec2 pos;uniform vec2 viewport;uniform float sizePx;uniform float angle;uniform float index;
void main(){vec2 u=vec2(a.x*.5+.5,.5-a.y*.5);uv=(u+vec2(mod(index,2.),floor(index/2.)))*.5;vec2 p=vec2(a.x,-a.y)*sizePx*.5;float sn=sin(angle),cs=cos(angle);p=mat2(cs,sn,-sn,cs)*p;vec2 sc=pos+p;gl_Position=vec4(sc.x/viewport.x*2.-1.,1.-sc.y/viewport.y*2.,0.,1.);}`;
const decorFrag=`precision mediump float;varying vec2 uv;uniform sampler2D tex;uniform vec3 tint;uniform float light;uniform float opacity;void main(){vec4 c=texture2D(tex,uv);if(c.a<.015)discard;gl_FragColor=vec4(c.rgb*tint*light,c.a*opacity);}`;
function program(gl,vs,fs){const compile=(kind,src)=>{const s=gl.createShader(kind);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg)}return s};let v=compile(gl.VERTEX_SHADER,vs),f=compile(gl.FRAGMENT_SHADER,fs),p=gl.createProgram();gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);if(!gl.getProgramParameter(p,gl.LINK_STATUS))throw Error(gl.getProgramInfoLog(p));return p;}
function texture(gl,im){const t=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);return t;}
function createGL(canvas,pond,atlas,extras={}){
 const gl=canvas.getContext('webgl',{alpha:false,antialias:false,depth:false,stencil:false,powerPreference:'high-performance',preserveDrawingBuffer:false});if(!gl)throw Error('WebGL unavailable');
 const pp=program(gl,vertex,pondFrag),fp=program(gl,fishVert,fishFrag),dp=program(gl,decorVert,decorFrag),pt=texture(gl,pond),ft=texture(gl,atlas),ut=texture(gl,extras.underwater||pond),st=texture(gl,extras.side||atlas),lt=texture(gl,extras.left||extras.side||atlas),dt=extras.decor?texture(gl,extras.decor):null;
 const quad=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,quad);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
 const mesh=gl.createBuffer(),coords=[];for(let i=0;i<=24;i++){const y=-1+i/12;coords.push(-1,y,1,y);}gl.bindBuffer(gl.ARRAY_BUFFER,mesh);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(coords),gl.STATIC_DRAW);
 const attrs=new Map([[pp,gl.getAttribLocation(pp,'a')],[fp,gl.getAttribLocation(fp,'a')],[dp,gl.getAttribLocation(dp,'a')]]);
 function bind(p,b,t){gl.useProgram(p);gl.bindBuffer(gl.ARRAY_BUFFER,b);const a=attrs.get(p);if(a>=0){gl.enableVertexAttribArray(a);gl.vertexAttribPointer(a,2,gl.FLOAT,false,0,0)}gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,t);}
 const loc=new Map();const u=(p,k)=>{let m=loc.get(p);if(!m){m=new Map;loc.set(p,m)}if(!m.has(k))m.set(k,gl.getUniformLocation(p,k));return m.get(k)};
 const waves=new Float32Array(9);const f=(p,k,n)=>gl.uniform1f(u(p,k),n),v2=(p,k,x,y)=>gl.uniform2f(u(p,k),x,y),v3=(p,k,a)=>gl.uniform3fv(u(p,k),a);
 const order=[];
 function paintDecor(scene,water){if(!dt||!scene.decor?.length||(scene.viewMix??0)>.999)return;bind(dp,quad,dt);v2(dp,'viewport',scene.w,scene.h);v3(dp,'tint',scene.tint);f(dp,'light',scene.light);f(dp,'opacity',1-(scene.viewMix??0));
 for(const d of scene.decor){const index=ASSETS.findIndex(a=>a.id===d.kind);if(index<0||ASSETS[index].water!==water)continue;const p=surfaceProjection(d,scene),len=decorSize(d,scene);v2(dp,'pos',p.x,p.y);f(dp,'sizePx',len);f(dp,'angle',d.rotation*Math.PI/180);f(dp,'index',index);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);}}
 function fishPass(scene,side,opacity){if(opacity<.002)return;const {w,h,time,tint,light,fish,quality,reduced}=scene;bind(fp,mesh,side?st:ft);v2(fp,'viewport',w,h);v3(fp,'tint',tint);f(fp,'light',light);f(fp,'time',time);f(fp,'bend',reduced?.16:side?.63:1);f(fp,'opacity',opacity);f(fp,'underwater',side?1:0);const waterImage=side?(extras.underwater||pond):pond,ratio=waterImage.width/waterImage.height,aspect=w/h;gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,side?ut:pt);gl.uniform1i(u(fp,'waterTex'),1);gl.activeTexture(gl.TEXTURE0);const overscan=side?1-Math.abs(scene.cameraDepth-.43)*.13:1;v2(fp,'waterCover',Math.min(1,aspect/ratio)*overscan,Math.min(1,ratio/aspect)*overscan);v2(fp,'waterOffset',side?.5:scene.camera.x,side?.5+(scene.cameraDepth-.43)*.055:scene.camera.y);f(fp,'cameraZoom',side?1:scene.zoom);
 order.length=0;for(const a of fish)order.push(a);if(side)order.sort((a,b)=>a.y-b.y);else order.sort((a,b)=>b.depth-a.depth);
 for(const a of order){const p=project(a,scene),len=fishLength(a,scene);if(p.x<-len||p.x>w+len||p.y<-len||p.y>h+len)continue;
 f(fp,'flatten',side?1:.72+a.y*.2);f(fp,'lengthPx',len);f(fp,'phase',a.phase);f(fp,'stroke',a.stroke??.82);f(fp,'turn',a.turn??0);f(fp,'index',a.identity??a.sprite);f(fp,'grid',ID_COLS);f(fp,'depth',a.depth);f(fp,'rangeNear',underwaterNear(a));f(fp,'longitudinal',1);
 if(side){
   const pose=sidePose(a);f(fp,'longitudinal',pose.longitudinal);v2(fp,'pos',p.x,p.y);f(fp,'shadow',0);
   // Select one flank near head-on at minimum length, rather than double-exposing two fish.
   for(const facing of [pose.mix>=.5?1:-1]){const weight=1;gl.bindTexture(gl.TEXTURE_2D,facing===1?st:lt);f(fp,'opacity',opacity*weight);f(fp,'angle',facing*(Math.PI/2+pose.pitch));f(fp,'mirror',facing);gl.drawArrays(gl.TRIANGLE_STRIP,0,50);}
 }else{
   f(fp,'angle',a.angle);f(fp,'mirror',1);f(fp,'opacity',opacity);
   if(quality!=='eco'){v2(fp,'pos',p.x+len*.035,p.y+len*.065);f(fp,'shadow',1);gl.drawArrays(gl.TRIANGLE_STRIP,0,50);}
   v2(fp,'pos',p.x,p.y);f(fp,'shadow',0);gl.drawArrays(gl.TRIANGLE_STRIP,0,50);
 }}
 }
 return {kind:'WebGL',draw(scene){const {w,h,time,tint,light,zoom,camera,quality,reduced}=scene,m=scene.viewMix??0;gl.viewport(0,0,canvas.width,canvas.height);gl.disable(gl.BLEND);bind(pp,quad,pt);let aspect=w/h,source=pond.width/pond.height,under=(extras.underwater||pond).width/(extras.underwater||pond).height;
 gl.activeTexture(gl.TEXTURE1);gl.bindTexture(gl.TEXTURE_2D,ut);gl.uniform1i(u(pp,'tex2'),1);gl.activeTexture(gl.TEXTURE0);
 v2(pp,'cover',Math.min(1,aspect/source),Math.min(1,source/aspect));v2(pp,'cover2',Math.min(1,aspect/under),Math.min(1,under/aspect));v2(pp,'offset',camera.x,camera.y);v3(pp,'tint',tint);f(pp,'time',time);f(pp,'light',light);f(pp,'intensity',reduced?0:quality==='eco'?.38:1);f(pp,'zoom',zoom);f(pp,'aspect',aspect);f(pp,'viewMix',m);f(pp,'depthCam',scene.cameraDepth??.43);
 for(let i=0;i<3;i++){const r=scene.ripples[scene.ripples.length-1-i];waves[i*3]=r?.x??0;waves[i*3+1]=r?.y??0;waves[i*3+2]=r?.age??3;}gl.uniform3fv(u(pp,'ripple[0]'),waves);gl.drawArrays(gl.TRIANGLE_STRIP,0,4);gl.enable(gl.BLEND);gl.blendFunc(gl.SRC_ALPHA,gl.ONE_MINUS_SRC_ALPHA);paintDecor(scene,false);fishPass(scene,false,1-m);fishPass(scene,true,m);paintDecor(scene,true);
 },dispose(){gl.deleteBuffer(quad);gl.deleteBuffer(mesh);for(const t of [pt,ft,ut,st,lt,dt])if(t)gl.deleteTexture(t);for(const p of [pp,fp,dp])gl.deleteProgram(p);gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
export const project=projection;
export function fishLength(f,s){const m=s.viewMix??0;const surface=Math.min(s.w*.225,s.h*.23,170)*(.69+f.y*.48)*(1-f.depth*.26);
 const near=underwaterNear(f),range=.26+.74*Math.pow(near,1.6)+.28*Math.pow(Math.max(0,(near-.70)/.30),1.5);
 const underwater=Math.min(s.w*.30,s.h*.31,300)*range*(1-f.depth*.08);
 // Only the actively followed koi receives an additional close-up gain.
 const focus=s.followed===f.id?clamp(s.focusMix??1,0,1):0;
 const close=Math.max(underwater*1.42,Math.min(s.w*.34,s.h*.33,300));
 return (surface+(underwater+(close-underwater)*focus-surface)*m)*f.size*s.zoom;
}
export function decorSize(d,s){const a=ASSETS.find(a=>a.id===d.kind);return Math.min(s.w,s.h)*((a?.size??.15))*d.scale*s.zoom;}
function create2d(canvas,pond,atlas,extras={}){const ctx=canvas.getContext('2d',{alpha:false});if(!ctx)throw Error('Canvas unavailable');
 function bg(im,s,opacity,zoom=1,camera={x:.5,y:.5}){if(opacity<.002)return;const{w,h}=s,scale=Math.max(w/im.width,h/im.height)*zoom;ctx.globalAlpha=opacity;ctx.drawImage(im,w*.5-(camera.x-.5)*w*zoom-im.width*scale*.5,h*.5-(camera.y-.5)*h*zoom-im.height*scale*.5,im.width*scale,im.height*scale);ctx.globalAlpha=1;}
 function decorations(s,water){if(!extras.decor||!s.decor?.length)return;const im=extras.decor,cw=im.width/2,ch=im.height/2;for(const d of s.decor){const i=ASSETS.findIndex(a=>a.id===d.kind);if(i<0||ASSETS[i].water!==water)continue;const p=surfaceProjection(d,s),len=decorSize(d,s);ctx.save();ctx.globalAlpha=1-(s.viewMix??0);ctx.translate(p.x,p.y);ctx.rotate(d.rotation*Math.PI/180);ctx.drawImage(im,(i%2)*cw,Math.floor(i/2)*ch,cw,ch,-len*.5,-len*.5,len,len);ctx.restore();}}
 function koi(s,side,opacity){if(opacity<.002)return;const group=[...s.fish].sort((a,b)=>side?a.y-b.y:b.depth-a.depth);
 for(const a of group){const p=project(a,s),len=fishLength(a,s);if(p.x<-len||p.x>s.w+len||p.y<-len||p.y>s.h+len)continue;
 const pose=sidePose(a);const facingList=side?[pose.mix>=.5?1:-1]:[1];for(const facing of facingList){const weight=1;
 const atex=side?(facing===1?extras.side:extras.left)||atlas:atlas,sw=atex.width/ID_COLS,sh=atex.height/ID_ROWS,idx=a.identity??a.sprite;
 ctx.save();ctx.translate(p.x,p.y);if(!side)ctx.scale(1,.72+a.y*.2);ctx.rotate(side?facing*(Math.PI/2+pose.pitch):a.angle);if(side)ctx.scale(facing,pose.longitudinal);
 ctx.globalAlpha=(side?.55+underwaterNear(a)*.35-a.depth*.08:.76-a.depth*.30)*opacity*weight;
 const slices=s.quality==='eco'?5:9;for(let i=0;i<slices;i++){const t=i/slices,dy=t*len-len*.5,dx=(Math.sin(a.phase-t*4.2)*Math.pow(Math.max(0,(t-.10)/.90),1.65)*.126*(a.stroke??.82)-(a.turn??0)*.020*t*t)*len*(s.reduced?.18:side?.65:1);ctx.drawImage(atex,(idx%ID_COLS)*sw,(Math.floor(idx/ID_COLS)+t)*sh,sw,sh/slices,dx-len*.25,dy,len*.5,len/slices+1);}ctx.restore();
 }}}
 return {kind:'Canvas 2D',draw(s){const {w,h,zoom,camera,tint,light}=s,m=s.viewMix??0;ctx.setTransform(canvas.width/w,0,0,canvas.height/h,0,0);if(m<.999)bg(pond,s,1,zoom,camera);bg(extras.underwater||pond,s,m>=.999?1:m,1/(1-Math.abs(s.cameraDepth-.43)*.13),{x:.5,y:.5+(s.cameraDepth-.43)*.055});if(light<1){ctx.fillStyle='rgba(0,10,18,'+Math.min(.45,1-light)+')';ctx.fillRect(0,0,w,h);}ctx.fillStyle=`rgba(${Math.round(tint[0]*30)},${Math.round(tint[1]*35)},${Math.round(tint[2]*60)},${light<.9?.25:.065})`;ctx.fillRect(0,0,w,h);decorations(s,false);koi(s,false,1-m);koi(s,true,m);decorations(s,true);},dispose(){}};}
export function makeRenderer(canvas,pond,atlas,replaceCanvas,{force2D=false,extras={}}={}){if(force2D)return create2d(canvas,pond,atlas,extras);try{return createGL(canvas,pond,atlas,extras)}catch{const next=replaceCanvas();return create2d(next,pond,atlas,extras);}}
// Small V-shaped wakes for only the shallowest swimming koi. Never draw
// them through underwater/Zen reduced-motion views, and cap GPU/2D workload.
export function surfaceWakes(s){
 if(s.reduced||(s.viewMix??0)>.55)return [];
 return (s.fish??[]).map(f=>({f,strength:clamp((.30-f.depth)/.20,0,1)*clamp((f.v??0)/.055,0,1)*(1-(s.viewMix??0))})).filter(x=>x.strength>.045).sort((a,b)=>b.strength-a.strength).slice(0,s.quality==='eco'?3:5);
}
function paintWakes(c,s,wakes){for(const {f,strength} of wakes){
 const p=surfaceProjection(f,s),len=fishLength(f,{...s,viewMix:0}),a=f.angle;
 // Negative local y is the nose; wake begins behind the tail.
 c.save();c.translate(p.x,p.y);c.scale(1,.78);c.rotate(a);c.lineCap='round';
 for(let j=0;j<2;j++){const start=len*(.40+j*.20),end=len*(.96+j*.25),width=len*(.20+j*.12);c.strokeStyle='rgba(224,245,231,'+(strength*(j?.14:.22)).toFixed(3)+')';c.lineWidth=Math.max(.65,len*.008);c.beginPath();c.moveTo(-width,end);c.quadraticCurveTo(-width*.40,start+len*.12,0,start);c.quadraticCurveTo(width*.40,start+len*.12,width,end);c.stroke();}
 c.restore();
}}
const effectsActive=new WeakMap(),lastWakePaint=new WeakMap();
export function drawEffects(canvas,s){const wakes=surfaceWakes(s);const interactive=!!(s.ripples.length||s.food.length||s.selected||s.decorSelection);const active=interactive||wakes.length>0;if(!interactive&&wakes.length&&Number.isFinite(s.time)){const last=lastWakePaint.get(canvas)??-1;if(s.time-last<.033&&s.time>=last)return;lastWakePaint.set(canvas,s.time);}if(!active&&!effectsActive.get(canvas))return;effectsActive.set(canvas,active);const c=canvas.getContext('2d');if(!c)return;c.setTransform(canvas.width/s.w,0,0,canvas.height/s.h,0,0);c.clearRect(0,0,s.w,s.h);paintWakes(c,s,wakes);
 for(const r of s.ripples){if((s.viewMix??0)>.6)continue;const p=project(r,s),age=r.age,circle=(12+age*50)*s.zoom;c.strokeStyle=`rgba(220,240,224,${Math.max(0,(1-age/2.3)*.33)})`;c.lineWidth=1.2;c.beginPath();c.ellipse(p.x,p.y,circle,circle*.83,0,0,TAU);c.stroke();}
 for(const p of s.food){const q=project(p,s);const radius=2.5*s.zoom*(1-(p.depth??.22)*.35);c.globalAlpha=clamp(1-(p.age??0)/23,.20,1);c.fillStyle='#c8a36e';c.beginPath();c.arc(q.x,q.y,radius,0,TAU);c.fill();c.fillStyle='rgba(255,235,183,.55)';c.beginPath();c.arc(q.x-radius*.25,q.y-radius*.28,radius*.35,0,TAU);c.fill();c.globalAlpha=1;}
 if(s.decorSelection){const d=s.decor?.find(d=>d.id===s.decorSelection);if(d){const p=surfaceProjection(d,s),len=decorSize(d,s);c.strokeStyle='#f7d99b';c.lineWidth=1.5;c.setLineDash([5,4]);c.beginPath();c.ellipse(p.x,p.y,len*.43,len*.28,0,0,TAU);c.stroke();c.setLineDash([]);}}
 if(s.selected&&!s.followed){const f=s.fish.find(f=>f.id===s.selected);if(f){const p=project(f,s);c.save();c.translate(p.x,p.y);c.rotate((s.viewMix??0)>.5?f.sideAngle:f.angle);c.strokeStyle='rgba(237,220,174,.8)';c.lineWidth=1;c.beginPath();c.ellipse(0,0,fishLength(f,s)*.32,fishLength(f,s)*.56,0,0,TAU);c.stroke();c.restore();}}
}
