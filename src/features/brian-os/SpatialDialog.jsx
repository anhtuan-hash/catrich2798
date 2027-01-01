import React,{useLayoutEffect,useRef} from 'react';
import {createPortal} from 'react-dom';
import './spatial-dialog.css';

function rememberFocus(doc){
  let node=doc.activeElement,activeDoc=doc;
  try{while(node?.tagName==='IFRAME'&&node.contentDocument?.activeElement){activeDoc=node.contentDocument;node=activeDoc.activeElement}}catch{}
  let selection=null,range=null;
  try{if(typeof node?.selectionStart==='number')selection=[node.selectionStart,node.selectionEnd,node.selectionDirection]}catch{}
  try{const s=activeDoc.getSelection();if(node?.isContentEditable&&s?.rangeCount)range=s.getRangeAt(0).cloneRange()}catch{}
  return {node,selection,range,x:window.scrollX,y:window.scrollY,hash:window.location.hash,overflow:doc.body.style.overflow};
}
function restoreFocus(saved){
  if(!saved||saved.hash!==window.location.hash)return;
  const {node,selection,range,x,y}=saved;
  if(node?.isConnected&&node!==document.body){
    try{node.focus({preventScroll:true});if(selection)node.setSelectionRange(...selection);
      if(range?.commonAncestorContainer?.isConnected){const s=node.ownerDocument.getSelection();s.removeAllRanges();s.addRange(range)}}catch{}
  }
  if(window.scrollX!==x||window.scrollY!==y)window.scrollTo({left:x,top:y,behavior:'instant'});
}
export default function SpatialDialog({open,onClose,onClosed,children,language='vi'}){
  const dialog=useRef(null),saved=useRef(null),closing=useRef(false),done=useRef(false),timer=useRef(0),frame=useRef(0);
  const callbacks=useRef({onClose,onClosed});callbacks.current={onClose,onClosed};
  const finish=()=>{
    if(done.current||!closing.current)return;
    done.current=true;
    callbacks.current.onClosed();
  };
  useLayoutEffect(()=>{
    const d=dialog.current;
    if(!d)return;
    if(!open){closing.current=true;finish();return;}
    saved.current=rememberFocus(document);
    d.showModal();document.body.style.overflow='hidden';
    // Keep the first frame offscreen. Reveal only after the browser has painted
    // the real workspace, rather than coalescing both styles into one frame.
    d.getBoundingClientRect();
    return()=>{
      window.clearTimeout(timer.current);window.cancelAnimationFrame(frame.current);
      if(d.open)d.close();
      if(document.body.style.overflow==='hidden'&&saved.current)document.body.style.overflow=saved.current.overflow;
      restoreFocus(saved.current);
    };
    // Only mount/unmount acquires and releases the modal + background lock.
  },[]);
  useLayoutEffect(()=>{
    const d=dialog.current;if(!d?.open)return;
    window.clearTimeout(timer.current);window.cancelAnimationFrame(frame.current);
    closing.current=!open;done.current=false;
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    if(open){
      const reveal=()=>{if(d.open&&!closing.current)d.setAttribute('data-spatial-visible','')};
      if(reduced)reveal();
      else frame.current=window.requestAnimationFrame(()=>{frame.current=window.requestAnimationFrame(reveal)});
      return()=>window.cancelAnimationFrame(frame.current);
    }
    // Nested Brian OS dialogs belong to the closing space, not the page below.
    for(const child of d.querySelectorAll('dialog[open]')){
      child.dispatchEvent(new Event('cancel',{cancelable:true}));
      if(child.open)child.close();
    }
    const wasVisible=d.hasAttribute('data-spatial-visible');
    d.removeAttribute('data-spatial-visible');
    if(!wasVisible||reduced){finish();return}
    const duration=getComputedStyle(d).transitionDuration.split(',')[0].trim();
    const ms=parseFloat(duration)*(duration.endsWith('ms')?1:1000);
    timer.current=window.setTimeout(finish,(Number.isFinite(ms)?ms:460)+80);
    return()=>window.clearTimeout(timer.current);
  },[open]);
  return createPortal(<dialog ref={dialog} className="app-shell bos-spatial-dialog" data-route="brian-os" data-bos-spatial="" data-global-motion-isolate="true" data-motion-managed=""
    aria-label="Brian OS" aria-modal="true" onCancel={e=>{e.preventDefault();callbacks.current.onClose()}}
    onTransitionEnd={e=>{if(e.target===e.currentTarget&&e.propertyName==='transform')finish()}}>
    {children}
  </dialog>,document.getElementById('root')||document.body);
}
