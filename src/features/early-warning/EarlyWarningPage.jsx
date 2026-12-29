import React, { useEffect, useRef } from 'react';
import { mountEarlyWarning } from './workspace.js';
import { createEarlyWarningCloud } from './cloud.js';
import { supabase } from '../../utils/supabase.js';
import './early-warning.css';

// Scoped simulation only. Own account sync; no real-student APIs are called.
export default function EarlyWarningPage({ currentUser, theme }) {
  const host = useRef(null);
  const account = currentUser?.id || currentUser?.email || '';
  useEffect(() => {
    if (!host.current || !account) return undefined;
    return mountEarlyWarning(host.current, { account, cloud:createEarlyWarningCloud(supabase,currentUser) });
  }, [account,currentUser?.role,currentUser?.approved,currentUser?.provider]);
  return <div ref={host} className="ew-host" data-ew-theme={String(theme || '')} />;
}
