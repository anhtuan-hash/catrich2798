// Preview-only optical layer: preserve the original artwork, silhouette and layout.
// One context is shared by all six tiles and renders only while a pointer is active.
const assets = {
 dashboard:new URL('./liquid-assets/dashboard.webp',import.meta.url).href,
 timetable:new URL('./liquid-assets/timetable.webp',import.meta.url).href,
 command:new URL('./liquid-assets/command.webp',import.meta.url).href,
 knowledge:new URL('./liquid-assets/knowledge.webp',import.meta.url).href,
 focus:new URL('./liquid-assets/focus.webp',import.meta.url).href,
};
assets.koi=assets.focus;

export function containFit(w,h,iw,ih){
 const view=w/h, image=iw/ih;
 return [Math.min(1,image/view),Math.min(1,view/image)];
}
export const vertexSource=`
attribute vec2 aPosition;
varying vec2 vUV;
void main(){vUV=aPosition*.5+.5;gl_Position=vec4(aPosition,0.,1.);}
`;
export const fragmentSource=`
precision mediump float;
varying vec2 vUV;
uniform sampler2D uGlass;
uniform vec2 uFit,uPointer,uTexel;
uniform float uAmount;
vec3 sampleGlass(vec2 uv,vec4 base){
 vec4 shifted=texture2D(uGlass,clamp(uv,0.,1.));
 return mix(base.rgb,shifted.rgb,smoothstep(.04,.65,shifted.a));
}
void main(){
 vec2 uv=(vUV-.5)/uFit+.5;
 if(any(lessThan(uv,vec2(0.)))||any(greaterThan(uv,vec2(1.)))){gl_FragColor=vec4(0.);return;}
 vec4 base=texture2D(uGlass,uv);
 if(base.a<.005){gl_FragColor=base;return;}
 // Smooth domed optical relief, plus local relief from the original alpha edge.
 vec2 p=(uv-.5)*2.;
 float ax=texture2D(uGlass,uv+vec2(uTexel.x*3.,0.)).a-texture2D(uGlass,uv-vec2(uTexel.x*3.,0.)).a;
 float ay=texture2D(uGlass,uv+vec2(0.,uTexel.y*3.)).a-texture2D(uGlass,uv-vec2(0.,uTexel.y*3.)).a;
 vec3 n=normalize(vec3(p*.46-vec2(ax,ay)*.20,1.));
 vec3 incident=normalize(vec3(uPointer*.37,-1.));
 vec3 rest=vec3(0.,0.,-1.);
 float edge=smoothstep(.04,.42,base.a);
 float amount=uAmount*edge;
 vec2 r=(refract(incident,n,1./1.45)-refract(rest,n,1./1.45)).xy*.055*amount;
 vec2 g=(refract(incident,n,1./1.47)-refract(rest,n,1./1.47)).xy*.048*amount;
 vec2 b=(refract(incident,n,1./1.50)-refract(rest,n,1./1.50)).xy*.044*amount;
 vec3 color=vec3(sampleGlass(uv+r,base).r,sampleGlass(uv+g,base).g,sampleGlass(uv+b,base).b);
 // A restrained travelling specular lobe; never wash the entire glass white.
 vec3 halfV=normalize(vec3(uPointer*.50,1.));
 float glint=pow(max(dot(n,halfV),0.),34.);
 float neutral=pow(max(n.z,0.),34.);
 color+=vec3(.10,.085,.12)*(glint-neutral)*amount;
 gl_FragColor=vec4(clamp(color,0.,1.),base.a);
}
`;
function makeProgram(gl){
 const shader=(type,source)=>{
  const s=gl.createShader(type);gl.shaderSource(s,source);gl.compileShader(s);
  if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const msg=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error(msg);}
  return s;
 };
 const v=shader(gl.VERTEX_SHADER,vertexSource),f=shader(gl.FRAGMENT_SHADER,fragmentSource),p=gl.createProgram();
 gl.attachShader(p,v);gl.attachShader(p,f);gl.linkProgram(p);gl.deleteShader(v);gl.deleteShader(f);
 if(!gl.getProgramParameter(p,gl.LINK_STATUS)){gl.deleteProgram(p);throw Error('Liquid optics program unavailable');}
 return p;
}

export function attachLiquidOptics(section){
 const doc=section.ownerDocument, win=doc.defaultView,root=doc.documentElement;
 const media=win.matchMedia('(prefers-reduced-motion: reduce)');
 const allowed=()=>root.dataset.motionEnabled!=='false'&&root.dataset.motionReduced!=='true'&&!['low','minimal'].includes(root.dataset.performance)&&!media.matches;
 const canvas=doc.createElement('canvas');canvas.className='bos-live-optics';canvas.setAttribute('aria-hidden','true');
 let gl,program,buffer,uniforms,failed=false,disposed=false,active=null,frame=0,last=0,amount=0,target=0,x=0,y=0,tx=0,ty=0;
 const textures=new Map();
 function init(){
  if(gl)return true;if(failed)return false;
  try{
   gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,depth:false,stencil:false,preserveDrawingBuffer:true});
   if(!gl)throw Error('WebGL unavailable');
   program=makeProgram(gl);gl.useProgram(program);
   buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,1,1]),gl.STATIC_DRAW);
   const pos=gl.getAttribLocation(program,'aPosition');gl.enableVertexAttribArray(pos);gl.vertexAttribPointer(pos,2,gl.FLOAT,false,0,0);
   uniforms=Object.fromEntries(['uGlass','uFit','uPointer','uTexel','uAmount'].map(k=>[k,gl.getUniformLocation(program,k)]));
   gl.uniform1i(uniforms.uGlass,0);
   return true;
  }catch{failed=true;gl=null;return false;}
 }
 function load(id){
  const url=assets[id];if(!url)return null;
  if(textures.has(url))return textures.get(url);
  const entry={ready:false};textures.set(url,entry);
  const img=new win.Image();
  img.onload=()=>{
   if(disposed||failed||!gl)return;
   try{
    entry.texture=gl.createTexture();gl.bindTexture(gl.TEXTURE_2D,entry.texture);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,true);gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,img);
    entry.w=img.naturalWidth;entry.h=img.naturalHeight;entry.ready=true;
    if(active?.entry===entry)schedule();
   }catch{entry.ready=false;}
  };
  img.src=url;return entry;
 }
 function restore(){
  if(active){active.material.removeAttribute('data-live-glass');canvas.remove();}
  active=null;amount=target=x=y=tx=ty=0;last=0;
  if(frame){win.cancelAnimationFrame(frame);frame=0;}
 }
 function schedule(){if(!frame&&!disposed&&!failed)frame=win.requestAnimationFrame(draw);}
 function draw(now){
  frame=0;if(!active||failed||!allowed()||doc.hidden){restore();return;}
  const {material,entry}=active;
  if(!target&&!entry.ready){restore();return;}if(!entry.ready)return;
  const dt=Math.min(.05,last?(now-last)/1000:1/60);last=now;
  const ease=1-Math.exp(-dt*13);
  amount+=(target-amount)*ease;x+=(tx-x)*ease;y+=(ty-y)*ease;
  if(!target&&amount<.008){restore();return;}
  const w=material.clientWidth,h=material.clientHeight;if(!w||!h){restore();return;}
  const dpr=Math.min(win.devicePixelRatio||1,1.75,Math.sqrt(750000/(w*h)));
  const cw=Math.max(1,Math.round(w*dpr)),ch=Math.max(1,Math.round(h*dpr));
  if(canvas.width!==cw)canvas.width=cw;if(canvas.height!==ch)canvas.height=ch;
  try{
   gl.viewport(0,0,cw,ch);gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,entry.texture);
   // Fit is based on CSS pixels, exactly like background-size: contain.
   gl.uniform2fv(uniforms.uFit,containFit(w,h,entry.w,entry.h));
   gl.uniform2f(uniforms.uPointer,x,y);gl.uniform2f(uniforms.uTexel,1/entry.w,1/entry.h);gl.uniform1f(uniforms.uAmount,amount);
   gl.drawArrays(gl.TRIANGLE_STRIP,0,4);
   if(gl.isContextLost()){failed=true;restore();return;}
   if(canvas.parentNode!==material){material.appendChild(canvas);material.setAttribute('data-live-glass','active');}
  }catch{failed=true;restore();return;}
  if(Math.abs(target-amount)>.003||Math.abs(tx-x)>.002||Math.abs(ty-y)>.002)schedule();
 }
 function point(e){
  if(e.pointerType!=='mouse'||!allowed()||doc.hidden){restore();return;}
  const tile=e.target.closest?.('[data-liquid-id]');if(!tile||!section.contains(tile))return;
  if(!init())return;
  if(active?.tile!==tile){
   restore();const material=tile.querySelector('.bos-liquid-material'),entry=load(tile.dataset.liquidId);
   if(!material||!entry)return;active={tile,material,entry};
  }
  const r=active.material.getBoundingClientRect();if(!r.width||!r.height)return;
  tx=Math.max(-1,Math.min(1,2*(e.clientX-r.left)/r.width-1));
  ty=Math.max(-1,Math.min(1,1-2*(e.clientY-r.top)/r.height));
  target=1;schedule();
 }
 function leave(e){
  if(!active||active.tile.contains(e.relatedTarget))return;
  target=0;tx=ty=0;schedule();
 }
 function onPreference(){if(!allowed())restore();}
 function onVisibility(){if(doc.hidden)restore();}
 function onLost(e){e.preventDefault();failed=true;restore();}
 section.addEventListener('pointermove',point);section.addEventListener('pointerout',leave);
 win.addEventListener('blur',restore);win.addEventListener('resize',schedule);
 doc.addEventListener('visibilitychange',onVisibility);canvas.addEventListener('webglcontextlost',onLost);
 media.addEventListener?.('change',onPreference);
 const observer=new win.MutationObserver(onPreference);observer.observe(root,{attributes:true,attributeFilter:['data-motion-reduced','data-motion-enabled','data-performance']});
 return ()=>{
  disposed=true;restore();observer.disconnect();media.removeEventListener?.('change',onPreference);
  section.removeEventListener('pointermove',point);section.removeEventListener('pointerout',leave);
  win.removeEventListener('blur',restore);win.removeEventListener('resize',schedule);doc.removeEventListener('visibilitychange',onVisibility);canvas.removeEventListener('webglcontextlost',onLost);
  if(gl){for(const entry of textures.values())if(entry.texture)gl.deleteTexture(entry.texture);gl.deleteBuffer(buffer);gl.deleteProgram(program);gl.getExtension('WEBGL_lose_context')?.loseContext();}
 };
}
