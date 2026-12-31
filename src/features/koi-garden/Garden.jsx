import React,{useEffect,useRef} from 'react';
import {mountGarden} from './garden.mjs';
import './garden.css';
export default function Garden({currentUser,language}){
 const host=useRef(null);
 useEffect(()=>{if(!host.current||!currentUser?.id)return;return mountGarden(host.current,{userId:currentUser.id,language,onBack:()=>{window.location.hash='#/home';}});},[currentUser?.id,language]);
 return <div ref={host}/>;
}
