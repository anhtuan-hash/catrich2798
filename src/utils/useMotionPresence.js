import { useEffect, useState } from 'react';
import { readMotionDuration } from './globalMotionSystem.js';

// Keep only the visual surface mounted while exiting; the parent owns all
// business state. Reopening cancels the pending removal; no DOM cloning.
export function useMotionPresence(open, kind='modal') {
  const [present,setPresent]=useState(Boolean(open));
  useEffect(()=>{
    if(open){setPresent(true);return undefined;}
    if(!present)return undefined;
    const duration=readMotionDuration(kind,'exit');
    if(!duration){setPresent(false);return undefined;}
    const timer=window.setTimeout(()=>setPresent(false),duration+30);
    return ()=>window.clearTimeout(timer);
  },[open,present,kind]);
  return {present:Boolean(open)||present,phase:open?'enter':'exit'};
}
