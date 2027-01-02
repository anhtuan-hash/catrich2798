export function createCrystalEngine(stage,state){
 const listeners=new AbortController(); const listen=(el,type,fn,options={})=>el.addEventListener(type,fn,{...(typeof options==="boolean"?{capture:options}:options),signal:listeners.signal});
 const canvas=document.createElement('canvas');canvas.className='webgl-stage';canvas.setAttribute('aria-hidden','true');
 let gl,program,meshes=[],objs=[],lost=false,ready=false,isGL2=false,frame=0,last=0,lastPaint=0,quality=1,slowFrames=0,lastHover=0,sceneX=0,sceneY=0,sceneTX=0,sceneTY=0,needsPaint=true;
 const params=[
 [1.30,1.46,.64,1.4,-.28,[.91,.82,1.0]],
 [1.69,1.02,.58,2.8,.14,[.82,.96,1.0]],
 [1.34,1.25,.61,.1,-.15,[.94,.85,1.0]],
 [1.34,1.25,.60,1.7,.21,[1.0,.92,.84]],
 [1.31,1.29,.59,2.5,-.35,[.84,.94,1.0]],
 [1.30,1.24,.57,4,.2,[.94,.85,1.0]]
 ];
 const vertex=`#version 300 es
 precision highp float;
 in vec3 aPos;in vec3 aNormal;
 uniform mat3 uRotation;uniform float uLift;uniform vec2 uFit;uniform float uZoom;
 out vec3 vLocal;out vec3 vNormal;out vec3 vWorldNormal;out vec3 vWorld;
 void main(){vLocal=aPos;vNormal=aNormal;vWorld=uRotation*aPos;vWorldNormal=uRotation*aNormal;vec3 p=vWorld*uZoom;p.y+=uLift;gl_Position=vec4(p.xy*uFit,-p.z*.18,1.0);}
 `;
 const fragment=`#version 300 es
 precision highp float;
 in vec3 vLocal;in vec3 vNormal;in vec3 vWorldNormal;in vec3 vWorld;
 uniform mat3 uRotation;uniform vec3 uAxes;uniform vec3 uTint;uniform float uPhase;uniform vec2 uLight;uniform float uDark;uniform float uWall;
 out vec4 frag;
 float shape(vec3 p){
   vec3 q=p/uAxes;float len=length(q);vec3 d=q/max(len,.0001);
   float a=atan(d.y,d.x);float side=pow(max(0.,1.-d.z*d.z),1.45);
   float r=1.+(.13*sin(3.*a+uPhase)+.08*cos(2.*a+1.5*uPhase)+.045*sin(5.*a-uPhase))*side;
   return (len-r)*min(uAxes.x,min(uAxes.y,uAxes.z));
 }
 vec3 normalAt(vec3 p){float e=.002;return normalize(vec3(shape(p+vec3(e,0,0))-shape(p-vec3(e,0,0)),shape(p+vec3(0,e,0))-shape(p-vec3(0,e,0)),shape(p+vec3(0,0,e))-shape(p-vec3(0,0,e))));}
 // Softbox lobes in a virtual studio. Reflection moves with surface orientation, not a pasted texture.
 float softbox(vec3 d,vec3 direction,vec3 horizontal,float w,float h){
  vec3 ax=normalize(horizontal-direction*dot(horizontal,direction));vec3 ay=normalize(cross(direction,ax));
  float f=max(dot(d,direction),.0001);vec2 uv=vec2(dot(d,ax),dot(d,ay))/f;
  return (1.-smoothstep(.80,1.05,length(uv/vec2(w,h))))*smoothstep(.10,.28,f);
 }
 vec3 environment(vec3 d){
  d=normalize(d);
  vec3 lavender=vec3(.36,.25,.70), pearl=vec3(1.16,1.04,1.32);
  if(uWall>.5 && uWall<1.5){lavender=vec3(.62,.53,.67);pearl=vec3(1.,.95,.89);}
  if(uWall>1.5){lavender=vec3(.42,.58,.84);pearl=vec3(.93,.98,1.);}
  float gradient=smoothstep(-.80,.72,d.y);
  vec3 col=mix(lavender,pearl,gradient);
  // Reflected lavender / cyan / warm strips, in a continuous angular environment.
  float cyan=pow(max(0.,dot(d,normalize(vec3(.85,.24,-.25)))),6.);
  float amber=pow(max(0.,dot(d,normalize(vec3(-.88,-.15,.18)))),9.);
  float violet=pow(max(0.,dot(d,normalize(vec3(-.3,-.72,-.6)))),5.);
  col+=cyan*vec3(-.15,.23,.31)+amber*vec3(.31,.17,-.12)+violet*vec3(.06,-.10,.19);
  // Long, soft curved reflections.
  float ribbon=exp(-pow((d.y-.26-.20*sin(d.x*3.4+d.z*1.6))*17.,2.));
  float ribbon2=exp(-pow((d.y+.45+.18*cos(d.x*4.5))*24.,2.));
  col+=ribbon*vec3(.30,.33,.54)+ribbon2*vec3(.38,.28,.50);
  vec3 key=normalize(vec3(-.48+uLight.x*.16,.57+uLight.y*.12,.85));
  vec3 key2=normalize(vec3(.65+uLight.x*.1,.25+uLight.y*.1,.47));
  float l1=softbox(d,key,vec3(.8,.6,.1),.72,.12);
  float l2=softbox(d,key2,vec3(.1,.8,.1),.50,.085);
  float l3=softbox(d,normalize(vec3(-.75,-.48,.34)),vec3(.1,.4,.7),.42,.13);
  float back=softbox(d,normalize(vec3(.19,.68,-.88)),vec3(.9,.05,.3),.54,.15);
  col+=l1*vec3(13.0,12.0,15.0)+l2*vec3(5.5,11.0,15.0)+l3*vec3(9.5,6.5,3.9)+back*vec3(3.2,3.1,4.2);
  col=mix(col,col*.65,uDark*.45);
  return max(col,vec3(.015));
 }
 vec3 traceExit(vec3 p,vec3 direction,out float distanceTravelled){
   float t=.024;
   for(int i=0;i<32;i++){
    float sd=shape(p+direction*t);
    if(sd>.001 && t>.035) break;
    t+=max(-sd*.68,.021);
    if(t>4.3)break;
   }
   distanceTravelled=t;return p+direction*t;
 }
 vec3 exitRay(vec3 incoming,vec3 normal,float ior,vec3 exitN){
   vec3 inside=refract(incoming,normal,1./ior);
   vec3 outside=refract(inside,-exitN,ior);
   if(dot(outside,outside)<.00001){outside=reflect(inside,-exitN);}
   return normalize(uRotation*outside);
 }
 void main(){
  vec3 normal=normalize(vNormal);vec3 n=normalize(vWorldNormal);
  vec3 view=normalize(vec3(-vWorld.xy*.035,1.));
  vec3 incident=vec3(dot(uRotation[0],-view),dot(uRotation[1],-view),dot(uRotation[2],-view));
  float nv=max(dot(n,view),0.);
  vec3 inside=refract(incident,normal,1./1.465);
  float thickness;vec3 exitP=traceExit(vLocal,inside,thickness);
  vec3 exitN=normalAt(exitP);
  // RGB indices of refraction: subtle spectral separation near bevels.
  vec3 r=environment(exitRay(incident,normal,1.443,exitN));
  vec3 g=environment(exitRay(incident,normal,1.465,exitN));
  vec3 b=environment(exitRay(incident,normal,1.49,exitN));
  vec3 trans=vec3(r.r,g.g,b.b)*mix(vec3(1.),uTint,min(thickness*.56,.92));
  vec3 reflected=environment(reflect(-view,n));
  float f=.075+.925*pow(1.-nv,4.4);
  // Back surface adds internal reflection and depth.
  float exitAngle=abs(dot(inside,exitN));
  float inner=.10+.17*pow(1.-exitAngle,3.);
  vec3 col=trans*(1.-inner)+environment(uRotation*reflect(inside,-exitN))*inner;
  col=mix(col,reflected,f);
  // Bright narrow grazing rim, plus tint from long optical path.
  float rim=pow(1.-nv,3.5);
  col+=rim*vec3(.34,.29,.53);
  // Grazing studio specular: continuous highlights across the curved mesh.
  vec3 lightDir=normalize(vec3(-.49+uLight.x*.18,.66+uLight.y*.14,.95));
  vec3 lightDir2=normalize(vec3(.72+uLight.x*.11,.28+uLight.y*.14,.7));
  float shine=pow(max(0.,dot(n,normalize(view+lightDir))),58.);
  float shine2=pow(max(0.,dot(n,normalize(view+lightDir2))),104.);
  col+=shine*vec3(.63,.55,.79)+shine2*vec3(.28,.62,.82);
  col*=.99;
  // Display mapping, retaining highlights without clipping large flat areas.
  col=1.-exp(-col*1.20);
  col=pow(col,vec3(.73));
  frag=vec4(clamp(col,0.,1.),1.);
 }`;
 let loc={};
 function compile(type,source){let sh=gl.createShader(type);gl.shaderSource(sh,source);gl.compileShader(sh);if(!gl.getShaderParameter(sh,gl.COMPILE_STATUS))throw new Error(gl.getShaderInfoLog(sh));return sh}
 function setup(){
   let options={alpha:true,antialias:true,premultipliedAlpha:true,depth:true,powerPreference:'high-performance',preserveDrawingBuffer:false};
   gl=canvas.getContext('webgl2',options);isGL2=!!gl;
   if(!gl)gl=canvas.getContext('webgl',options)||canvas.getContext('experimental-webgl',options);
   if(!gl)throw new Error('WebGL không khả dụng');
   let v=vertex,f=fragment;
   if(!isGL2){v=v.replace('#version 300 es','').replace(/in vec3 a/g,'attribute vec3 a').replace(/out vec3 v/g,'varying vec3 v');f=f.replace('#version 300 es','').replace(/in vec3 v/g,'varying vec3 v').replace('out vec4 frag;','').replace('frag=','gl_FragColor=');}
   program=gl.createProgram();let vs=compile(gl.VERTEX_SHADER,v),fs=compile(gl.FRAGMENT_SHADER,f);gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);gl.deleteShader(vs);gl.deleteShader(fs);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw new Error(gl.getProgramInfoLog(program));
   for(let name of ['uRotation','uLift','uFit','uZoom','uAxes','uTint','uPhase','uLight','uDark','uWall'])loc[name]=gl.getUniformLocation(program,name);
   loc.pos=gl.getAttribLocation(program,'aPos');loc.nrm=gl.getAttribLocation(program,'aNormal');
   meshes=params.map(makeMesh);gl.enable(gl.DEPTH_TEST);gl.depthFunc(gl.LEQUAL);gl.enable(gl.CULL_FACE);gl.cullFace(gl.BACK);gl.clearColor(0,0,0,0);gl.useProgram(program);ready=true;stage.classList.remove('no-webgl');
 }
 function xyz(t,p,par){let st=Math.sin(t),ct=Math.cos(t),r=1+(.13*Math.sin(3*p+par[3])+.08*Math.cos(2*p+1.5*par[3])+.045*Math.sin(5*p-par[3]))*Math.pow(Math.max(0,st),2.9);return [par[0]*st*Math.cos(p)*r,par[1]*st*Math.sin(p)*r,par[2]*ct*r]}
 function normal(p,par){const f=v=>{let x=v[0]/par[0],y=v[1]/par[1],z=v[2]/par[2],l=Math.hypot(x,y,z),phi=Math.atan2(y,x),sm=Math.pow(Math.max(0,1-(z/Math.max(l,.0001))**2),1.45);return l-(1+(.13*Math.sin(3*phi+par[3])+.08*Math.cos(2*phi+1.5*par[3])+.045*Math.sin(5*phi-par[3]))*sm)};let e=.001,arr=[0,1,2].map(i=>{let a=p.slice(),b=p.slice();a[i]+=e;b[i]-=e;return f(a)-f(b)}),l=Math.hypot(...arr)||1;return arr.map(v=>v/l)}
 function makeMesh(par){let positions=[],indices=[],R=42,S=76;for(let i=0;i<=R;i++){let theta=Math.PI*i/R;for(let j=0;j<=S;j++){let phi=2*Math.PI*j/S,p=xyz(theta,phi,par),n=normal(p,par);positions.push(...p,...n)}}for(let i=0;i<R;i++)for(let j=0;j<S;j++){let a=i*(S+1)+j,b=a+S+1;indices.push(a,b,a+1,a+1,b,b+1)}let vao=isGL2?gl.createVertexArray():null;if(isGL2)gl.bindVertexArray(vao);let vbo=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,vbo);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array(positions),gl.STATIC_DRAW);gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(loc.nrm);gl.vertexAttribPointer(loc.nrm,3,gl.FLOAT,false,24,12);let ib=gl.createBuffer();gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,ib);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,new Uint16Array(indices),gl.STATIC_DRAW);if(isGL2)gl.bindVertexArray(null);return {vao,vbo,ib,count:indices.length}}
 function matrix(ax,ay,az){const x=Math.cos(ax),sx=Math.sin(ax),y=Math.cos(ay),sy=Math.sin(ay),z=Math.cos(az),sz=Math.sin(az);return new Float32Array([z*y,sz*y,-sy,z*sy*sx-sz*x,sz*sy*sx+z*x,y*sx,z*sy*x+sz*sx,sz*sy*x-z*sx,y*x])}
 function fallback(msg){ready=false;stage.classList.add('no-webgl');canvas.remove();stage.dataset.renderer='css-fallback';let note=stage.parentElement?.querySelector('.bos3-renderer');if(note)note.textContent='Brian OS 3.0 · WebGL không khả dụng';console.warn('Brian crystal renderer:',msg)}
 function init(){try{setup();stage.dataset.renderer=isGL2?'webgl2':'webgl1';let note=stage.parentElement?.querySelector('.bos3-renderer');if(note)note.textContent='Brian OS 3.0 · Live WebGL';}catch(e){fallback(e.message)}}
 listen(canvas,'webglcontextlost',e=>{e.preventDefault();lost=true;fallback('WebGL context lost')});listen(canvas,'webglcontextrestored',()=>{lost=false;init();if(ready&&!stage.contains(canvas))stage.prepend(canvas);needsPaint=true;});
 function attach(elements){
   objs=elements.map((el,i)=>{let ob={el,art:el.querySelector('.crystal-art'),caption:el.querySelector('.crystal-caption'),idx:i,rx:0,ry:0,tx:0,ty:0,zoom:1,tzoom:1,hover:false,down:null,dragged:false,suppress:false};
    const position=e=>{let r=el.getBoundingClientRect();return [(e.clientX-r.left)/Math.max(r.width,1)-.5,(e.clientY-r.top)/Math.max(r.height,1)-.5]};
    listen(el,'pointerenter',e=>{ob.hover=true;ob.tzoom=1.045;needsPaint=true});
    listen(el,'pointermove',e=>{if(!state.motion||matchMedia('(prefers-reduced-motion: reduce)').matches)return;let [x,y]=position(e);if(ob.down){let dx=e.clientX-ob.down.x,dy=e.clientY-ob.down.y;if(Math.hypot(dx,dy)>7)ob.dragged=true;if(ob.dragged){ob.tx=Math.max(-.85,Math.min(.85,-dy*.008));ob.ty=Math.max(-1.0,Math.min(1.0,dx*.008));}}else{ob.tx=-y*.64;ob.ty=x*.72;}ob.hover=true;ob.tzoom=1.045;needsPaint=true;});
    listen(el,'pointerdown',e=>{if(!state.motion||e.button!==0)return;ob.down={x:e.clientX,y:e.clientY};ob.dragged=false;ob.suppress=false;try{el.setPointerCapture(e.pointerId)}catch{}});
    function release(e){if(ob.dragged){ob.suppress=true;ob.dragged=false;setTimeout(()=>ob.suppress=false,400)}ob.down=null;ob.tx=0;ob.ty=0;ob.tzoom=1;needsPaint=true;}
    listen(el,'pointerup',release);listen(el,'pointercancel',release);
    listen(el,'pointerleave',()=>{if(!ob.down){ob.hover=false;ob.tx=0;ob.ty=0;ob.tzoom=1;needsPaint=true;}});
    listen(el,'click',e=>{if(ob.suppress){e.preventDefault();e.stopPropagation();ob.suppress=false;}},true);
    return ob;
   });
   if(ready&&!stage.contains(canvas))stage.prepend(canvas);
   needsPaint=true;
 }
 listen(stage,'pointermove',e=>{let r=stage.getBoundingClientRect();sceneTX=(e.clientX-r.left)/r.width*2-1;sceneTY=1-(e.clientY-r.top)/r.height*2;needsPaint=true;});listen(stage,'pointerleave',()=>{sceneTX=sceneTY=0;needsPaint=true});
 function draw(t){
   frame=requestAnimationFrame(draw);if(!ready||lost||!canvas.isConnected||document.hidden)return;
   let dt=last?Math.min(.08,(t-last)/1000):.016;last=t;
   let motion=state.motion&&!matchMedia('(prefers-reduced-motion: reduce)').matches;
   if(t-lastPaint<32&&!needsPaint)return;
   if(!motion&&!needsPaint&&t-lastPaint<600)return;
   if(lastPaint&&t-lastPaint>75)slowFrames++;else slowFrames=Math.max(0,slowFrames-1);
   if(slowFrames>12){quality=Math.max(.65,quality-.12);slowFrames=0;}
   lastPaint=t;needsPaint=false;
   let rect=canvas.getBoundingClientRect();if(rect.width<2||rect.height<2)return;
   let pr=Math.min(devicePixelRatio||1,1.4)*quality;if(rect.width*rect.height*pr*pr>950000)pr=Math.sqrt(950000/(rect.width*rect.height));let cw=Math.max(1,Math.round(rect.width*pr)),ch=Math.max(1,Math.round(rect.height*pr));
   if(canvas.width!==cw||canvas.height!==ch){canvas.width=cw;canvas.height=ch;}
   gl.disable(gl.SCISSOR_TEST);gl.viewport(0,0,cw,ch);gl.clear(gl.COLOR_BUFFER_BIT|gl.DEPTH_BUFFER_BIT);gl.enable(gl.SCISSOR_TEST);gl.useProgram(program);
   let spring=1-Math.exp(-Math.max(dt,.016)*8);
   sceneX+=(motion?sceneTX-sceneX:-sceneX)*spring;sceneY+=(motion?sceneTY-sceneY:-sceneY)*spring;
   gl.uniform2f(loc.uLight,sceneX,sceneY);gl.uniform1f(loc.uDark,state.theme==='dark'?1:0);gl.uniform1f(loc.uWall,state.wall==='pearl'?1:state.wall==='blue'?2:0);
   objs.forEach((o,i)=>{if(!o.art.isConnected||!meshes[i])return;
    o.rx+=( (motion?o.tx:0)-o.rx)*spring;o.ry+=((motion?o.ty:0)-o.ry)*spring;o.zoom+=((motion?o.tzoom:1)-o.zoom)*spring;
    let r=o.art.getBoundingClientRect(),vx=Math.round((r.left-rect.left)*pr),vy=Math.round((rect.bottom-r.bottom)*pr),vw=Math.round(r.width*pr),vh=Math.round(r.height*pr);if(vw<2||vh<2)return;
    gl.viewport(vx,vy,vw,vh);gl.scissor(Math.max(0,vx),Math.max(0,vy),Math.max(0,Math.min(cw,vx+vw)-Math.max(0,vx)),Math.max(0,Math.min(ch,vy+vh)-Math.max(0,vy)));
    gl.clear(gl.DEPTH_BUFFER_BIT);let par=params[i],float=motion?Math.sin(t*.00105+i*1.7)*.036:0,roll=par[4]+(motion?Math.sin(t*.00072+i*1.4)*.018:0),pitch=o.rx+(motion?Math.sin(t*.00047+i)*.030:0),yaw=o.ry+(motion?Math.cos(t*.00056+i)*.04:0);
    gl.uniformMatrix3fv(loc.uRotation,false,matrix(pitch,yaw,roll));gl.uniform1f(loc.uLift,float+(o.hover&&motion?.035:0));gl.uniform1f(loc.uZoom,o.zoom);gl.uniform2f(loc.uFit,.50,.50);gl.uniform3f(loc.uAxes,par[0],par[1],par[2]);gl.uniform3fv(loc.uTint,par[5]);gl.uniform1f(loc.uPhase,par[3]);if(isGL2)gl.bindVertexArray(meshes[i].vao);else{gl.bindBuffer(gl.ARRAY_BUFFER,meshes[i].vbo);gl.enableVertexAttribArray(loc.pos);gl.vertexAttribPointer(loc.pos,3,gl.FLOAT,false,24,0);gl.enableVertexAttribArray(loc.nrm);gl.vertexAttribPointer(loc.nrm,3,gl.FLOAT,false,24,12);gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,meshes[i].ib);}gl.drawElements(gl.TRIANGLES,meshes[i].count,gl.UNSIGNED_SHORT,0);
    if(o.caption){o.caption.style.setProperty('--label-x',(o.ry*8).toFixed(2)+'px');o.caption.style.setProperty('--label-y',(-float*r.height*.50-o.rx*6).toFixed(2)+'px')}
   });
   if(isGL2)gl.bindVertexArray(null);gl.disable(gl.SCISSOR_TEST);
 }
 stage.prepend(canvas);init();
 const observer=new ResizeObserver(()=>{needsPaint=true});if(ready){observer.observe(stage);frame=requestAnimationFrame(draw);}
 return {attach,refresh:()=>{needsPaint=true},dispose(){listeners.abort();observer.disconnect();cancelAnimationFrame(frame);ready=false;try{if(gl){for(const m of meshes){gl.deleteBuffer(m.vbo);gl.deleteBuffer(m.ib);if(isGL2)gl.deleteVertexArray(m.vao)}gl.deleteProgram(program);gl.getExtension("WEBGL_lose_context")?.loseContext()}}catch{}canvas.remove()}};
}
