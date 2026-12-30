import React, { useEffect, useRef, useState } from 'react';
import { mountEarlyWarning } from './workspace.js';
import { mountDefense } from './defense.js';
import { createEarlyWarningCloud } from './cloud.js';
import { createFieldPilotCloud, mountFieldPilot } from './fieldPilot.js';
import { normalizeSystemRole, SYSTEM_ROLES } from '../../utils/roles.js';
import { supabase } from '../../utils/supabase.js';
import './early-warning.css';

// Separate preparatory page. The original simulation remains the default and is never imported.
export default function EarlyWarningPage({ currentUser, theme }) {
  const host = useRef(null);
  const [mode,setMode]=useState('simulation');
  const account = currentUser?.id || currentUser?.email || '';
  useEffect(() => {
    if (!host.current || !account) return undefined;
    if(mode==='defense')return mountDefense(host.current);
    if(mode==='real')return mountFieldPilot(host.current,{cloud:createFieldPilotCloud(supabase,currentUser,normalizeSystemRole(currentUser?.role,SYSTEM_ROLES.GUEST))});
    return mountEarlyWarning(host.current, { account, cloud:createEarlyWarningCloud(supabase,currentUser) });
  }, [mode,account,currentUser?.role,currentUser?.approved,currentUser?.provider]);
  return <div className="ew-host" data-ew-theme={String(theme || '')}>
    <nav className="fp-modebar" aria-label="Chế độ cảnh báo sớm">
      <button type="button" aria-pressed={mode==='simulation'} onClick={()=>setMode('simulation')}>Mô phỏng <span>458 hồ sơ</span></button>
      <button type="button" aria-pressed={mode==='defense'} onClick={()=>setMode('defense')}>Trình diễn hội đồng <span>V9</span></button>
      <button type="button" aria-pressed={mode==='real'} onClick={()=>setMode('real')}>Thí điểm thực tế <span>Chuẩn bị</span></button>
    </nav>
    <div ref={host}/>
  </div>;
}
