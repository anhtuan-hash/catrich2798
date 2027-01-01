import React,{useEffect,useRef} from 'react';
import {mountGarden} from './garden.mjs';
import './garden.css';
export default function Garden({currentUser,language,embedded=false,initialAction='observe',onBack}){
 const host=useRef(null);
 useEffect(()=>{
  if(!host.current||!currentUser?.id)return;
  const el=host.current;
  const dispose=mountGarden(el,{userId:currentUser.id,language,initialAction,onBack:onBack||(()=>{window.location.hash=embedded?'#/koi-garden':'#/home';})});
  if(embedded){
   const back=el.querySelector('.bk-back');
   const label=onBack?(language==='en'?'Back to World':'Về Augustophile World'):(language==='en'?'Open garden':'Mở vườn cá');
   if(back){back.setAttribute('aria-label',label);back.title=label;const span=back.querySelector('span');if(span)span.textContent=label;}
  }
  return dispose;
 },[currentUser?.id,language,embedded,initialAction,onBack]);
 return <div ref={host} className={embedded?'bk-dashboard-embedded':undefined}/>;
}
