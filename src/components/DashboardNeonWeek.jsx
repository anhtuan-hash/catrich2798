import React, { useMemo, useState } from 'react';
import { CalendarDays, ChevronLeft, ChevronRight, ArrowUpRight, BookOpen } from 'lucide-react';
import { dashboardLocalDayKey } from '../utils/dashboardClassification.js';

/** Dashboard-friendly weekly view of the EXISTING synchronized calendar.
 * No fictitious lessons, room assignments or teaching statistics.
 */
function monday(value) {
  const date = new Date(value);
  date.setHours(0,0,0,0);
  date.setDate(date.getDate() - (date.getDay() + 6) % 7);
  return date;
}
function shift(value, count) { const date = new Date(value); date.setDate(date.getDate() + count); return date; }
function eventBucket(value) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return null;
  const h = date.getHours() + date.getMinutes() / 60;
  // Seven visual slots, four AM and three PM. All-day entries have their own badge.
  if (h >= 7 && h < 11.5) return Math.min(3, Math.floor((h - 7) / 1.125));
  if (h >= 13 && h < 16.5) return Math.min(6, 4 + Math.floor((h - 13) / (3.5 / 3)));
  return null;
}
export default function DashboardNeonWeek({ timeline = [], now = new Date(), language = 'vi', onOpenFull, onOpenItem }) {
  const [weekOffset, setWeekOffset] = useState(0);
  const vi = language !== 'en';
  const locale = vi ? 'vi-VN' : 'en-US';
  const start = useMemo(() => shift(monday(now),weekOffset * 7),[now,weekOffset]);
  const days = useMemo(() => Array.from({length:6},(_,i)=>shift(start,i)),[start]);
  const slots = useMemo(() => {
    const output = new Map();
    timeline.forEach((item) => {
      if (!item?.date) return;
      const day = dashboardLocalDayKey(item.date);
      const period = eventBucket(item.date);
      const key = day + '/' + (period === null ? 'all' : period);
      output.set(key,[...(output.get(key)||[]),item]);
    });
    return output;
  },[timeline]);
  const weekEvents = useMemo(() => timeline.filter((item) => item?.date && days.some((date) => dashboardLocalDayKey(date) === dashboardLocalDayKey(item.date))),[timeline,days]);
  const activeDays = new Set(weekEvents.map((item) => dashboardLocalDayKey(item.date))).size;
  const morning = weekEvents.filter((item) => {const h=new Date(item.date).getHours();return h>=7&&h<12;}).length;
  const afternoon = weekEvents.filter((item) => {const h=new Date(item.date).getHours();return h>=12&&h<18;}).length;
  const dateText = (d) => new Intl.DateTimeFormat(locale,{day:'2-digit',month:'2-digit'}).format(d);
  const timeLabels = ['07:00','08:05','09:10','10:15','13:00','14:10','15:20'];
  return <section className="nh-week" aria-label={vi ? 'Lịch tuần đồng bộ' : 'Synced weekly schedule'}>
    <header className="nh-week-head">
      <div className="nh-week-title"><span className="nh-week-icon"><CalendarDays size={25}/></span><div>
        <h2>{vi ? 'THỜI KHÓA BIỂU' : 'WEEKLY TIMETABLE'}</h2>
        <p>{vi ? 'Lịch tuần theo dữ liệu công việc đã đồng bộ · Xem thời khóa biểu giảng dạy trong ứng dụng chuyên môn' : 'Synced calendar entries · Teaching timetable is available in its dedicated app'}</p>
      </div></div>
      <button type="button" className="nh-week-open" onClick={onOpenFull}><BookOpen size={16}/>{vi ? 'Mở lịch đầy đủ' : 'Full schedule'} <ArrowUpRight size={16}/></button>
    </header>
    <div className="nh-week-toolbar">
      <button type="button" onClick={()=>setWeekOffset(v=>v-1)} aria-label={vi?'Tuần trước':'Previous week'}><ChevronLeft size={18}/></button>
      <strong>{vi ? 'Tuần' : 'Week'} · {dateText(days[0])} – {dateText(days[5])}</strong>
      <button type="button" onClick={()=>setWeekOffset(v=>v+1)} aria-label={vi?'Tuần tiếp':'Next week'}><ChevronRight size={18}/></button>
      {weekOffset !== 0 && <button type="button" onClick={()=>setWeekOffset(0)} className="nh-week-today">{vi?'Tuần hiện tại':'Current week'}</button>}
    </div>
    <div className="nh-week-scroll" tabIndex={0} role="region" aria-label={vi ? 'Lưới lịch tuần có thể cuộn ngang' : 'Horizontally scrollable weekly calendar'}>
      <div className="nh-week-grid">
        <div className="nh-week-corner">{vi?'Tiết':'Slot'}</div>
        {days.map((day,i)=><div className={'nh-week-day'+(dashboardLocalDayKey(day)===dashboardLocalDayKey(now)?' is-today':'')} key={i}>{vi?'T'+(i+2):new Intl.DateTimeFormat(locale,{weekday:'short'}).format(day)} · {dateText(day)}</div>)}
        {timeLabels.map((time,row)=><React.Fragment key={time}>
          <div className="nh-week-period"><b>{row<4 ? (row+1) : (row-3)}</b><small>{time}</small><span>{row<4 ? (vi?'Sáng':'AM') : (vi?'Chiều':'PM')}</span></div>
          {days.map((day,dayIndex)=>{
            const events=slots.get(dashboardLocalDayKey(day)+'/'+row)||[];
            return <div className="nh-week-cell" key={dayIndex}>
              {events.map((item,index)=><button type="button" key={item.id||index} className={'nh-week-event tone-'+((dayIndex+row)%4)} onClick={()=>onOpenItem?.(item)} title={item.title}><BookOpen size={14}/><span>{item.title}</span></button>)}
              {!events.length&&<span className="nh-week-empty" aria-hidden="true">—</span>}
            </div>;
          })}
        </React.Fragment>)}
      </div>
    </div>
    {weekEvents.some((item)=>eventBucket(item.date)===null) ? <div className="nh-week-other">
      <strong>{vi?'Hoạt động ngoài khung tiết':'Other scheduled events'}</strong>
      {weekEvents.filter((item)=>eventBucket(item.date)===null).slice(0,6).map((item,i)=><button key={item.id||i} onClick={()=>onOpenItem?.(item)} type="button">{dateText(new Date(item.date))} · {item.title}</button>)}
    </div>:null}
    <div className="nh-week-stats">
      <div><span>{vi?'Tổng hoạt động':'Events this week'}</span><strong>{weekEvents.length}</strong><small>{vi?'theo lịch đồng bộ':'synced calendar'}</small></div>
      <div><span>{vi?'Ngày có lịch':'Scheduled days'}</span><strong>{activeDays}<small> / 6</small></strong></div>
      <div><span>{vi?'Buổi sáng':'Morning'}</span><strong>{morning}</strong></div>
      <div><span>{vi?'Buổi chiều':'Afternoon'}</span><strong>{afternoon}</strong></div>
    </div>
  </section>;
}
