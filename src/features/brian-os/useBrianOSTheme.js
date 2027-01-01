import {useCallback,useEffect,useState} from 'react';
import {BRIAN_OS_THEME_EVENT,brianOSThemeKey,normalizeBrianOSTheme,readBrianOSTheme,writeBrianOSTheme} from './theme.mjs';

function getStorage(){try{return window.localStorage}catch{return null}}
export function useBrianOSTheme(userId){
 const [preference,setPreference]=useState(()=>readBrianOSTheme(userId,getStorage()));
 useEffect(()=>{
  const sync=()=>setPreference(readBrianOSTheme(userId,getStorage()));
  sync();
  const onStorage=event=>{if(event.key===brianOSThemeKey(userId)||event.key===null)sync()};
  const onTheme=event=>{if(event.detail?.userId===userId)sync()};
  window.addEventListener('storage',onStorage);window.addEventListener(BRIAN_OS_THEME_EVENT,onTheme);
  return ()=>{window.removeEventListener('storage',onStorage);window.removeEventListener(BRIAN_OS_THEME_EVENT,onTheme)};
 },[userId]);
 const save=useCallback(next=>{
  const normalized=normalizeBrianOSTheme(next);
  if(!writeBrianOSTheme(userId,normalized,getStorage()))return false;
  setPreference(normalized);
  window.dispatchEvent(new CustomEvent(BRIAN_OS_THEME_EVENT,{detail:{userId}}));
  return true;
 },[userId]);
 return [preference,save];
}
