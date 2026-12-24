import React, { useEffect, useRef } from 'react';
import { mountMeetingStudio } from './runtime.js';
import './studio.css';

export default function MeetingStudio({ currentUser }) {
  const host = useRef(null);
  const owner = currentUser?.id || currentUser?.email || '';
  useEffect(() => {
    if (!host.current || !owner) return undefined;
    return mountMeetingStudio(host.current, { owner: String(owner) });
  }, [owner]);
  return <section ref={host} className="ams" aria-label="Meeting Studio" />;
}
