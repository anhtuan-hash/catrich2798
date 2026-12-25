import React from 'react';
import { ArrowRight, CalendarCheck2, Clock3 } from 'lucide-react';
import { dashboardLocalDayKey } from '../utils/dashboardClassification.js';

/** Genuine calendar entries only; never creates mock checklist tasks. */
export default function DashboardNeonQuick({ timeline = [], now = new Date(), language = 'vi', onOpenFull, onOpenItem }) {
  const vi = language !== 'en';
  const dayKey = dashboardLocalDayKey(now);
  const today = timeline.filter((event) => dashboardLocalDayKey(event.date) === dayKey);
  const tasks = today.filter((event) => !event.done).slice(0, 4);
  return <aside className="nh-work-quick" aria-label={vi ? 'Kế hoạch công việc hôm nay' : 'Today work plan'}>
    <div className="nh-quick-heading"><span className="nh-quick-symbol"><CalendarCheck2 size={22}/></span><div>
      <h3>{vi ? 'KẾ HOẠCH CÔNG VIỆC' : 'WORK PLAN'}</h3>
      <p>{new Intl.DateTimeFormat(vi ? 'vi-VN' : 'en-US',{weekday:'long',day:'numeric',month:'long',year:'numeric'}).format(now)}</p>
    </div></div>
    <p>{vi ? 'Công việc và hoạt động lấy từ lịch đã đồng bộ' : 'Tasks and events from your synced calendar'}</p>
    <div className="nh-work-quick-list">
      {tasks.length ? tasks.map((event, i) => <button type="button" className="nh-work-quick-item" key={event.id || i} onClick={() => onOpenItem?.(event)} title={event.title}>
        <Clock3 size={16} aria-hidden="true"/><span>{event.title}</span>
      </button>) : <div className="nh-work-quick-empty"><CalendarCheck2 size={24}/><span>{vi ? 'Chưa có công việc nào trong dữ liệu lịch hôm nay.' : 'No tasks in today’s synced calendar.'}</span></div>}
    </div>
    <button type="button" className="nh-work-quick-more" onClick={onOpenFull}>{vi ? 'Xem đầy đủ' : 'Open full plan'} <ArrowRight size={16} aria-hidden="true"/></button>
  </aside>;
}
