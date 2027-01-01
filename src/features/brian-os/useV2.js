import {useState,useCallback} from 'react';
import {loadV2,writeV2,normalizeV2} from './v2State.mjs';
export const browserStorage=()=>{try{return window.localStorage}catch{return null}};
export function useV2(owner){
 const [state,setState]=useState(()=>loadV2(owner,browserStorage()));
 const [persisted,setPersisted]=useState(true);
 const save=useCallback(next=>{const data=normalizeV2(next);const ok=writeV2(owner,data,browserStorage());setState(data);setPersisted(ok);return ok},[owner]);
 return [state,save,persisted];
}
