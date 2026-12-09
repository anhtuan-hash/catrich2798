import React, { useMemo } from 'react';
import {
  UsersRound, UserCheck, Award, FolderCheck, CalendarCheck2, FolderOpen,
  ShieldCheck, ArrowUpRight, CheckCircle2, ClipboardList, Clock3, BarChart3,
  FileClock, Layers3,
} from 'lucide-react';
import { todayIso } from '../../utils/homeroomOfflineTools.js';
import { buildHomeroomDashboard } from '../../utils/homeroom4Dashboard.js';
import HomeroomOperationsCenter from './HomeroomOperationsCenter.jsx';
import './HomeroomCommandCenter.css';

const SHORT_DATE = (iso) => {
  const bits = String(iso || '').split('-');
  return bits.length === 3 ? `${bits[2]}/${bits[1]}` : '';
};
function MetricTile({ icon: Icon, label, value, description, tone }) {
  return <article className="hr4-metric" data-tone={tone} title={description}>
    <span className="hr4-metric__icon"><Icon size={23} strokeWidth={2.2} aria-hidden="true" /></span>
    <span className="hr4-metric__copy">
      <small>{label}</small>
      <strong>{value}</strong>
      
    </span>
  </article>;
}
export default function HomeroomOverviewCompactTab({ workspace, goTab, onCommit, syncState, subjectMode = false, readOnly = false }) {
  const date = todayIso();
  const data = useMemo(() => buildHomeroomDashboard(workspace, date), [workspace, date]);

  return <div className="hr4-command-center" aria-label="Trung tâm điều hành lớp chủ nhiệm">
    <section className="hr4-metric-grid" aria-label="Thông tin lớp">
      <MetricTile tone="blue" icon={UsersRound} label="Học sinh đang học" value={data.studentCount} description="Theo danh sách lớp hiện tại" />
      <MetricTile tone="teal" icon={UserCheck} label="Lượt có mặt hôm nay" value={data.todayPresent ?? '—'} description={data.hasTodayData ? `${data.todaySessionCount} phiên có dữ liệu` : 'Chưa có bản ghi điểm danh'} />
      <MetricTile tone="coral" icon={Award} label="Rèn luyện chờ xác nhận" value={data.pendingConductCount} description={`${data.confirmedConductCount} ghi nhận đã xác nhận`} />
      <MetricTile tone="violet" icon={FolderCheck} label="Hồ sơ giấy đầy đủ" value={data.studentCount ? `${data.completePaperCount}/${data.studentCount}` : '—'} description="Theo chứng từ bắt buộc" />
    </section>

    <div className="hr4-work-grid">
      <section className="hr4-work-panel" aria-labelledby="hr4-task-heading">
        <div className="hr4-panel-header">
          <div><h3 id="hr4-task-heading">Việc cần kiểm tra</h3></div>
          
        </div>
        {data.tasks.length ? <div className="hr4-task-list">
          {data.tasks.map((item) => <button
            key={item.id}
            type="button"
            className="hr4-task"
            data-tone={item.tone}
            onClick={() => goTab(item.tab)}
          >
            <span className="hr4-task-dot" aria-hidden="true" />
            <span className="hr4-task-copy"><strong title={item.detail}>{item.label}</strong></span>
            <ArrowUpRight size={17} aria-hidden="true" />
          </button>)}
        </div> : <div className="hr4-clear-state">
          <CheckCircle2 size={26} aria-hidden="true"/>
          <strong>Không có yêu cầu chờ xử lý trong các nhóm đang theo dõi.</strong>
          
        </div>}
      </section>
      <section className="hr4-work-panel hr4-attendance-trend" aria-labelledby="hr4-chart-heading">
        <div className="hr4-panel-header">
          <div><h3 id="hr4-chart-heading">Phiên điểm danh 7 ngày</h3></div>
          <BarChart3 size={21} aria-hidden="true"/>
        </div>
        {data.maxSessions > 0 ? <div className="hr4-trend-chart" role="img" aria-label={data.days.map((day) => `${SHORT_DATE(day.date)}: ${day.count} phiên đã lưu`).join('; ')}>
          {data.days.map((day) => <div className="hr4-trend-day" key={day.date}>
            <div className="hr4-trend-bar-track">
              {day.count > 0 ? <span style={{ height: `${(day.count / data.maxSessions) * 100}%` }} title={`${day.count} phiên`} /> : null}
            </div>
            <strong>{day.count}</strong>
            <small>{SHORT_DATE(day.date)}</small>
          </div>)}
        </div> : <div className="hr4-trend-empty">
          <FileClock size={32} aria-hidden="true"/>
          <span>Chưa có phiên điểm danh nào được lưu trong 7 ngày qua.</span>
        </div>}
        <div className="hr4-trend-foot"><span>{data.todayAbsent === null ? 'Chưa có dữ liệu vắng hôm nay' : `${data.todayAbsent} lượt vắng hôm nay`}</span><button type="button" onClick={() => goTab('attendance')}>Mở điểm danh <ArrowUpRight size={15}/></button></div>
      </section>
    </div>

    {!subjectMode && !readOnly ? <HomeroomOperationsCenter workspace={workspace} onCommit={onCommit} goTab={goTab} syncState={syncState} /> : null}
  </div>;
}
