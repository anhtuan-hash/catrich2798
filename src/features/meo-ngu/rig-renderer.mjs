import {makeRig,solveRig,bindSkin,deformSkin,JOINTS} from './cat-rig.mjs';
const N=320;
export function createRigRenderer(){
 const canvas=document.createElement('canvas');canvas.width=canvas.height=N;
 let gl;try{gl=canvas.getContext('webgl',{alpha:true,premultipliedAlpha:false,antialias:false,preserveDrawingBuffer:true,powerPreference:'low-power',depth:false,stencil:false})}catch{return null}
 if(!gl)return null;
 const shader=(type,src)=>{const s=gl.createShader(type);gl.shaderSource(s,src);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){gl.deleteShader(s);throw Error('rig shader')};return s};
 let program,vs,fs,texture,xy,uv,idx,lost=false,disposed=false;
 const rigs=new Map();
 function dispose(){
  if(disposed)return;disposed=true;
  canvas.removeEventListener('webglcontextlost',onLost);
  if(texture)gl.deleteTexture(texture);for(const b of [xy,uv,idx])if(b)gl.deleteBuffer(b);
  if(program)gl.deleteProgram(program);if(vs)gl.deleteShader(vs);if(fs)gl.deleteShader(fs);
  rigs.clear();gl.getExtension('WEBGL_lose_context')?.loseContext();
 }
 function onLost(e){e.preventDefault();lost=true}
 canvas.addEventListener('webglcontextlost',onLost);
 try{
  vs=shader(gl.VERTEX_SHADER,'attribute vec2 aPosition; attribute vec2 aUV; uniform float uMirror; varying vec2 vUV; void main(){gl_Position=vec4(aPosition,0.0,1.0);vUV=vec2(mix(aUV.x,1.0-aUV.x,uMirror),aUV.y);}');
  fs=shader(gl.FRAGMENT_SHADER,'precision mediump float; uniform sampler2D uPhoto; varying vec2 vUV; void main(){gl_FragColor=texture2D(uPhoto,vUV);}');
  program=gl.createProgram();gl.attachShader(program,vs);gl.attachShader(program,fs);gl.linkProgram(program);
  if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('rig link');
  gl.useProgram(program);xy=gl.createBuffer();uv=gl.createBuffer();idx=gl.createBuffer();
  const p=gl.getAttribLocation(program,'aPosition'),u=gl.getAttribLocation(program,'aUV');
  gl.bindBuffer(gl.ARRAY_BUFFER,xy);gl.enableVertexAttribArray(p);gl.vertexAttribPointer(p,2,gl.FLOAT,false,0,0);
  gl.bindBuffer(gl.ARRAY_BUFFER,uv);gl.enableVertexAttribArray(u);gl.vertexAttribPointer(u,2,gl.FLOAT,false,0,0);
  texture=gl.createTexture();gl.activeTexture(gl.TEXTURE0);gl.bindTexture(gl.TEXTURE_2D,texture);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
  gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,N,N,0,gl.RGBA,gl.UNSIGNED_BYTE,null);
  gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL,false);gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL,false);
  gl.uniform1i(gl.getUniformLocation(program,'uPhoto'),0);gl.viewport(0,0,N,N);gl.clearColor(0,0,0,0);
 }catch{dispose();return null}
 const mirrorLoc=gl.getUniformLocation(program,'uMirror');
 let lastKey=null;
 function prepare(key){
  if(rigs.has(key))return rigs.get(key);
  const rig=makeRig(key),skin=bindSkin(rig,26);const item={rig,skin};rigs.set(key,item);return item;
 }
 // Prewarm the current stance only. Remaining pose weights are cached on first use.
 return {canvas,joints:JOINTS.length,
  render(photo,s,key,dt,gain=1,mirror=false,reduced=false){
   if(disposed||lost||gl.isContextLost())return false;
   try{
    key=key==='pet'?'sit':key;
    const {rig,skin}=prepare(key);
    solveRig(rig,s,dt,gain,reduced);
    const pos=deformSkin(rig,skin,mirror,gain);
    if(lastKey!==key){
     gl.bindBuffer(gl.ARRAY_BUFFER,uv);gl.bufferData(gl.ARRAY_BUFFER,skin.uv,gl.STATIC_DRAW);
     gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER,idx);gl.bufferData(gl.ELEMENT_ARRAY_BUFFER,skin.indices,gl.STATIC_DRAW);lastKey=key;
    }
    gl.bindBuffer(gl.ARRAY_BUFFER,xy);gl.bufferData(gl.ARRAY_BUFFER,pos,gl.DYNAMIC_DRAW);
    gl.bindTexture(gl.TEXTURE_2D,texture);gl.texSubImage2D(gl.TEXTURE_2D,0,0,0,gl.RGBA,gl.UNSIGNED_BYTE,photo);
    gl.uniform1f(mirrorLoc,mirror?1:0);gl.clear(gl.COLOR_BUFFER_BIT);gl.drawElements(gl.TRIANGLES,skin.indices.length,gl.UNSIGNED_SHORT,0);
    return !gl.isContextLost();
   }catch{return false}
  },dispose};
}
