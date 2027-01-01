import React,{Suspense,useEffect,useState} from 'react';
// This production stylesheet deliberately suppresses legacy transitions.
import '../../src/styles/v1159.css';
import {createRoot} from 'react-dom/client';
import {useBrianOSOverlay} from '../../src/features/brian-os/useBrianOSOverlay.js';
import SpatialDialog from '../../src/features/brian-os/SpatialDialog.jsx';
import BrianOSOverlay from '../../src/features/brian-os/BrianOSOverlay.jsx';
import {writeBrianOSTheme} from '../../src/features/brian-os/theme.mjs';
const user={id:'spatial-qa',provider:'supabase',role:'admin',approved:true,name:'Nguyễn Anh Tuấn'};
writeBrianOSTheme(user.id,{theme:'liquid',motion:true},localStorage);
const real=new URLSearchParams(location.search).has('real');
if(real){
  await import('../../src/index.css');
  await import('../../src/styles/GlobalMotionSystem.css');
  await import('../../src/styles/GlobalRegionalFontSystem.css');
  await import('../../src/styles/GlobalDocumentFlow.css');
  document.documentElement.dataset.motionEnabled=new URLSearchParams(location.search).get('motion')==='off'?'false':'true';
  document.documentElement.dataset.motionModal='scale';
}
function App(){
 const [allowed,setAllowed]=useState(true),[route,setRoute]=useState(location.hash.slice(2).split('?')[0]||'dashboard'),[counter,setCounter]=useState(0);
 const overlay=useBrianOSOverlay({allowed,owner:user.id,route,navigate:target=>location.hash=target});
 useEffect(()=>{const update=()=>setRoute(location.hash.slice(2).split('?')[0]);window.addEventListener('hashchange',update);return()=>window.removeEventListener('hashchange',update)},[]);
 useEffect(()=>{window.testShortcut={setAllowed,openModal:()=>document.querySelector('#backgroundModal').showModal(),closeModal:()=>document.querySelector('#backgroundModal').close()};return()=>delete window.testShortcut},[]);
 return <>
 <div id="underlying" style={{minHeight:'2200px',padding:'16px',background:'linear-gradient(#fff,#dde7ee)'}}>
   <h1>Dashboard – draft</h1><button id="outside" onClick={()=>setCounter(v=>v+1)}>Workspace</button><output id="counter">{counter}</output>
   <div style={{height:740}}/><input id="draft" aria-label="Draft" defaultValue="original"/><div contentEditable="true" suppressContentEditableWarning role="textbox" id="rich" aria-label="Rich editor">Draft text</div>
   <iframe title="Brian embedded" srcDoc="<input id='frameDraft' value='iframe draft'>" style={{width:250,height:120}}/>
   <dialog id="backgroundModal"><input aria-label="Modal draft" id="modalDraft" defaultValue="modal original"/><button id="dialogButton">Modal action</button></dialog>
 </div>
 {overlay.state.present&&(real?
  <Suspense fallback={null}><BrianOSOverlay state={overlay.state} onClose={overlay.close} onClosed={overlay.finish} currentUser={user} language="vi" appVisibility={{snapshot:{}}} onLogout={()=>setAllowed(false)}/></Suspense>:
  <SpatialDialog open={overlay.state.open} onClose={overlay.close} onClosed={overlay.finish}><div style={{height:'100dvh',background:'#e8def6',display:'grid',placeItems:'center'}}><h2>Workspace overlay</h2><button id="close" onClick={()=>overlay.close()}>Minimize</button><button id="launch" onClick={()=>overlay.close(()=>{location.hash='#/reports?open=123'})}>Launch Reports</button></div></SpatialDialog>)}
 </>
}
createRoot(document.getElementById('root')).render(<App/>);
