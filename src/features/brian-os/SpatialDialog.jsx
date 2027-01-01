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
  const dialog=useRef(null),saved=useRef(null),closing=useRef(false),done=useRef(false),timer=useRef(0),frame=useRef(0),idle=useRef(0);
  const callbacks=useRef({onClose,onClosed});callbacks.current={onClose,onClosed};
  const cancel=()=>{
    window.clearTimeout(timer.current);window.cancelAnimationFrame(frame.current);
    if(idle.current&&window.cancelIdleCallback)window.cancelIdleCallback(idle.current);
    idle.current=0;
  };
  const finish=()=>{
    if(done.current||!closing.current)return;
    done.current=true;
    callbacks.current.onClosed();
  };
  const settle=()=>{
    const d=dialog.current;if(!d)return;
    // Reversals can cancel a native transition. Ignore an old endpoint until
    // the requested transform actually targets the current state.
    if(closing.current){
      if(!d.hasAttribute('data-spatial-visible')){
        cancel();
        // Let the final offscreen transform paint before removing the dialog.
        // A fast reopen cancels this deferred cleanup.
        frame.current=window.requestAnimationFrame(()=>{
          frame.current=window.requestAnimationFrame(finish);
        });
      }
    }
    else if(d.hasAttribute('data-spatial-visible')){cancel();d.removeAttribute('data-spatial-moving')}
  };
  useLayoutEffect(()=>{
    const d=dialog.current;
    if(!d)return;
    if(!open){closing.current=true;finish();return;}
    saved.current=rememberFocus(document);
    d.setAttribute('data-spatial-moving','enter');
    d.showModal();document.body.style.overflow='hidden';
    return()=>{
      cancel();
      if(d.open)d.close();
      if(document.body.style.overflow==='hidden'&&saved.current)document.body.style.overflow=saved.current.overflow;
      restoreFocus(saved.current);
    };
  },[]);
  useLayoutEffect(()=>{
    const d=dialog.current;if(!d?.open)return;
    cancel();closing.current=!open;done.current=false;
    const reduced=window.matchMedia?.('(prefers-reduced-motion: reduce)')?.matches;
    const wasVisible=d.hasAttribute('data-spatial-visible');
    if(!open){
      for(const child of d.querySelectorAll('dialog[open]')){
        child.dispatchEvent(new Event('cancel',{cancelable:true}));
        if(child.open)child.close();
      }
      if(!wasVisible){finish();return}
    }
    const start=()=>{
      if(!d.open||closing.current===open)return;
      d.toggleAttribute('data-spatial-visible',open);
      if(reduced){if(open)settle();else finish();return}
      // Native transform is the only animated property; keep the compositor
      // layer in place until transitionend, with a background-tab fallback.
      timer.current=window.setTimeout(settle,(open?480:420)+1000);
    };
    if(reduced){start();return}
    d.setAttribute('data-spatial-moving',open?'enter':'exit');
    // Apply paint-free travel styling BEFORE the transform begins. The first
    // paint of a cold workspace is allowed to settle at the hidden position.
    frame.current=window.requestAnimationFrame(()=>{
      frame.current=window.requestAnimationFrame(()=>{
        if(open&&!wasVisible&&window.requestIdleCallback){
          idle.current=window.requestIdleCallback(()=>{idle.current=0;frame.current=window.requestAnimationFrame(start)},{timeout:90});
        }else start();
      });
    });
    return cancel;
  },[open]);
  return createPortal(<dialog ref={dialog} className="app-shell bos-spatial-dialog" data-route="brian-os" data-bos-spatial="" data-global-motion-isolate="true" data-motion-managed=""
    aria-label="Brian OS" aria-modal="true" onCancel={e=>{e.preventDefault();callbacks.current.onClose()}}
    onTransitionEnd={e=>{if(e.target===e.currentTarget&&e.propertyName==='transform')settle()}}>
    {children}
  </dialog>,document.getElementById('root')||document.body);
}
