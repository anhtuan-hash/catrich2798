import React, { useEffect, useRef } from 'react';
import { mountEarlyWarning } from './workspace.js';
import './early-warning.css';

// A scoped, lazy-loaded workspace. No Brian or Supabase student APIs are called.
export default function EarlyWarningPage({ currentUser, theme }) {
  const host = useRef(null);
  const account = currentUser?.id || currentUser?.email || '';
  useEffect(() => {
    if (!host.current || !account) return undefined;
    return mountEarlyWarning(host.current, { account });
  }, [account]);
  return <div ref={host} className="ew-host" data-ew-theme={String(theme || '')} />;
}
