import React,{useEffect,useRef,useState} from 'react';
import * as T from 'three';
import {createCat,animateCat} from './cat-model.mjs';
import {createGait,updateGait,feetFor} from './kinematics.mjs';
import './motion-lab.css';
const modes=[['idle','Quan sát','Observe'],['walk','Đi bộ','Walk'],['run','Chạy nhẹ','Trot'],['sit','Ngồi','Sit'],['feed','Ăn','Feed'],['play','Chơi','Play']];
const views=[['side','Ngang','Side'],['three','Chéo','Three-quarter'],['front','Chính diện','Front']];
export default function MotionLab({language='vi',onClose}){
 const tr=(vi,en)=>language==='en'?en:vi;
 const wrap=useRef(null),canvas=useRef(null),controls=useRef({mode:'idle',view:'three'}),sim=useRef(createGait()),[mode,setMode]=useState('idle'),[view,setView]=useState('three'),[status,setStatus]=useState('loading');
 controls.current={mode,view};
 useEffect(()=>{
  let renderer,scene,cat,camera,raf=0,last=0,visible=true,alive=true,w=1,h=1,ro,io;
  const elem=wrap.current,cv=canvas.current;
  function cleanup(){cancelAnimationFrame(raf);ro?.disconnect();io?.disconnect();document.removeEventListener('visibilitychange',wake);cv?.removeEventListener('webglcontextlost',lost);if(scene)scene.traverse(o=>{o.geometry?.dispose();if(o.material){const a=Array.isArray(o.material)?o.material:[o.material];for(const m of a){m.map?.dispose();m.dispose()}}});renderer?.dispose();renderer?.forceContextLoss()}
  function lost(e){e.preventDefault();cancelAnimationFrame(raf);raf=0;setStatus('unavailable')}
  function wake(){if(!alive||!renderer)return;if(document.hidden||!visible){cancelAnimationFrame(raf);raf=0;last=0}else if(!raf){last=0;raf=requestAnimationFrame(frame)}}
  const look=new T.Vector3(),ray=new T.Raycaster(),ground=new T.Plane(new T.Vector3(0,1,0),0);
  const camTarget=new T.Vector3(0,.64,0),desired=new T.Vector3();
  let shadow,ball,bowl;
  function resize(){if(!renderer)return;let b=elem.getBoundingClientRect();w=Math.max(1,b.width);h=Math.max(1,b.height);renderer.setPixelRatio(Math.min(window.devicePixelRatio||1,1.5));renderer.setSize(w,h,false);const a=w/h,fh=a<1.3?2.85:2.40;camera.left=-fh*a/2;camera.right=fh*a/2;camera.top=fh/2;camera.bottom=-fh/2;camera.updateProjectionMatrix()}
  function frame(t){
   raf=0;if(!alive||!visible||document.hidden)return;const dt=last?Math.min(.05,(t-last)/1000):0;last=t;
   const s=sim.current,c=controls.current;const steps=Math.max(1,Math.ceil(dt/(1/120)));
   let feet;for(let i=0;i<steps;i++){updateGait(s,dt/steps,c.mode);feet=feetFor(s,dt/steps)}
   if(c.mode==='play'){feet[0].y+=Math.max(0,Math.sin(s.clock*6))*.10;feet[0].x+=Math.max(0,Math.sin(s.clock*6))*.12}
   animateCat(cat,s,feet,dt);
   shadow.position.set(s.x,.005,s.z);shadow.scale.set(1.0,.45,1);
   bowl.visible=c.mode==='feed';bowl.position.set(s.x+Math.cos(s.heading)*.96,.045,s.z-Math.sin(s.heading)*.96);
   ball.visible=c.mode==='play';ball.position.set(s.x+Math.cos(s.heading)*(.91+.09*Math.sin(s.clock*2)),.085,s.z-Math.sin(s.heading)*(.91+.09*Math.sin(s.clock*2)));ball.rotation.z=s.clock*1.5;
   if(c.view==='side')desired.set(0,1.25,5.8);
   else if(c.view==='front')desired.set(5.8,1.30,0);
   else desired.set(2.6,1.65,5.2);
   camera.position.lerp(desired,1-Math.exp(-dt*6));look.copy(camTarget);camera.lookAt(look);
   renderer.render(scene,camera);
   cv.dataset.rig='volumetric';cv.dataset.mode=c.mode;cv.dataset.joints=String(cat.bones.length);cv.dataset.triangles=String(cat.triangles);cv.dataset.catX=s.x.toFixed(3);cv.dataset.speed=s.speed.toFixed(3);
   cv.dataset.support=String(feet.filter(f=>f.planted).length);
   raf=requestAnimationFrame(frame);
  }
  const pointer=e=>{if(!camera)return;const r=cv.getBoundingClientRect();ray.setFromCamera(new T.Vector2((e.clientX-r.left)/r.width*2-1,-(e.clientY-r.top)/r.height*2+1),camera);const p=ray.ray.intersectPlane(ground,new T.Vector3());if(p){sim.current.goal=[Math.max(-.95,Math.min(.95,p.x)),Math.max(-.3,Math.min(.3,p.z))];setMode('call')}};
  // Permit the original card to remain untouched if WebGL2 is missing.
  try{
   renderer=new T.WebGLRenderer({canvas:cv,alpha:true,antialias:true,powerPreference:'low-power'});renderer.setClearColor(0x000000,0);renderer.outputColorSpace=T.SRGBColorSpace;renderer.toneMapping=T.ACESFilmicToneMapping;renderer.toneMappingExposure=1.15;
   scene=new T.Scene();camera=new T.OrthographicCamera(-3,3,1.3,-1.3,.1,30);camera.position.set(2.6,1.65,5.2);camera.lookAt(camTarget);
   scene.add(new T.HemisphereLight(0xfff5dc,0x485348,2.05));const sun=new T.DirectionalLight(0xffe2b2,2.85);sun.position.set(-3,5,4);scene.add(sun);const fill=new T.DirectionalLight(0xe9efff,.75);fill.position.set(3,2,-4);scene.add(fill);
   cat=createCat();scene.add(cat.root);
   const tex=document.createElement('canvas');tex.width=64;tex.height=64;const cx=tex.getContext('2d');const grad=cx.createRadialGradient(32,32,1,32,32,31);grad.addColorStop(0,'rgba(24,18,11,.45)');grad.addColorStop(1,'rgba(24,18,11,0)');cx.fillStyle=grad;cx.fillRect(0,0,64,64);
   shadow=new T.Mesh(new T.PlaneGeometry(1.9,1.1),new T.MeshBasicMaterial({map:new T.CanvasTexture(tex),transparent:true,depthWrite:false}));shadow.rotation.x=-Math.PI/2;scene.add(shadow);
   ball=new T.Mesh(new T.SphereGeometry(.08,24,18),new T.MeshStandardMaterial({color:0x9b4831,roughness:.95}));scene.add(ball);
   bowl=new T.Mesh(new T.LatheGeometry([new T.Vector2(.025,0),new T.Vector2(.12,0),new T.Vector2(.148,.075),new T.Vector2(.13,.078),new T.Vector2(.095,.025),new T.Vector2(.025,.025)],40),new T.MeshStandardMaterial({color:0xe4d6b8,roughness:.42,side:T.DoubleSide}));scene.add(bowl);
   const kibble=new T.Mesh(new T.SphereGeometry(.055,18,12),new T.MeshStandardMaterial({color:0x764126,roughness:.9}));kibble.scale.y=.35;kibble.position.y=.040;bowl.add(kibble);
   ro=new ResizeObserver(resize);ro.observe(elem);resize();io=new IntersectionObserver(e=>{visible=e[0].isIntersecting;wake()});io.observe(elem);
   document.addEventListener('visibilitychange',wake);cv.addEventListener('webglcontextlost',lost);cv.addEventListener('pointerup',pointer);setStatus('ready');wake();
  }catch(e){cleanup();setStatus('unavailable');return}
  return()=>{alive=false;cv.removeEventListener('pointerup',pointer);cleanup()};
 },[]);
 return <div className="fml" ref={wrap}>
  <div className="fml-photo" aria-hidden="true"/>
  <canvas ref={canvas} className="fml-canvas" aria-label={tr('Mô hình mèo 3D tương tác','Interactive 3D cat model')} />
  <div className="fml-heading"><h3>True Feline Motion Lab</h3><p>{tr('Mô hình thể tích • Khớp IK • Thử nghiệm','Volumetric model · IK joints · Experimental')}</p></div>
  <button className="fml-close" type="button" onClick={onClose}>{tr('← Về Mèo Ngự','← Back to Imperial Cat')}</button>
  {status==='loading'&&<div role="status" className="fml-message">{tr('Đang dựng mô hình 3D…','Building the 3D model…')}</div>}
  {status==='unavailable'&&<div role="status" className="fml-message">{tr('Trình duyệt chưa hỗ trợ WebGL2. Quay về Mèo Ngự để tiếp tục trải nghiệm.','WebGL2 is unavailable. Return to Imperial Cat to continue.')}</div>}
  {status==='ready'&&<><div className="fml-views" aria-label={tr('Góc nhìn','Camera view')}>{views.map(([id,vi,en])=><button key={id} data-view={id} type="button" aria-pressed={view===id} onClick={()=>setView(id)}>{tr(vi,en)}</button>)}</div>
  <div className="fml-actions" aria-label={tr('Hành vi','Behaviors')}>{modes.map(([id,vi,en])=><button key={id} data-motion={id} type="button" aria-pressed={mode===id} onClick={()=>setMode(id)}>{tr(vi,en)}</button>)}</div>
  <small className="fml-hint">{tr('Chạm sân để gọi mèo','Tap the ground to call the cat')}</small></>}
 </div>
}
