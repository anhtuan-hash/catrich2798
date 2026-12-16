import React, { useCallback, useEffect, useMemo, useState } from 'react';
import { createPortal } from 'react-dom';
import { WEEKLY_PRACTICE_CLASSES } from '../utils/weeklyPractice.js';
import {
  buildWeeklyPracticeResultsCsv,
  clearWeeklyPracticeStatistics,
  createWeeklyPracticeProofUrl,
  filterWeeklyPracticeStatistics,
  groupWeeklyPracticeEventsByDay,
  loadWeeklyPracticeStatistics,
  loadWeeklyCsvResults,
  mergeWeeklyCsvResults,
  summarizeWeeklyPracticeStatistics,
} from '../utils/weeklyPracticeStatistics.js';

const GRADE_VALUES = ['10', '11', '12'];

function errorText(error) {
  const message = String(error?.message || error || '').trim();
  if (/row-level security|permission denied|policy/i.test(message)) return 'Tài khoản hiện tại không có quyền đọc thống kê bài luyện tập.';
  if (/proof_path|weekly-practice-proofs|does not exist|schema cache/i.test(message)) return 'Supabase chưa có migration weekly_practice_student_proof_v2.';
  return message || 'Không thể tải dữ liệu thống kê.';
}

function text(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function inferGrade(item) {
  const explicit = String(item?.grade || '').match(/(?:^|\D)(10|11|12)(?:\D|$)/)?.[1];
  if (explicit) return explicit;
  return String(item?.title || '').match(/(?:tiếng\s*anh|english)\s*(10|11|12)/i)?.[1] || '';
}

function formatPercent(value) {
  return Number.isFinite(value) ? `${value.toFixed(1)}%` : '0%';
}

function formatDay(value) {
  if (!value) return '—';
  const date = new Date(`${value}T00:00:00`);
  if (Number.isNaN(date.getTime())) return value;
  return new Intl.DateTimeFormat('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' }).format(date);
}

function formatDateTime(value) {
  if (!value) return '—';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '—';
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit', second: '2-digit',
  }).format(date);
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Number(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = Math.floor(seconds % 60);
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function SubmissionIcon({name}) {
  const paths={
    file:<><rect x="5" y="4" width="14" height="17" rx="2"/><path d="M9 4V2h6v2M9 10h6m-6 4h6m-6 4h4"/></>,
    users:<><circle cx="9" cy="8" r="3"/><path d="M3 20v-2a6 6 0 0 1 12 0v2m2-15a3 3 0 0 1 0 6m1 3a5 5 0 0 1 3 5"/></>,
    send:<><path d="m3 10 18-7-7 18-3-8-8-3Zm8 3 10-10"/></>,
    clock:<><circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/></>,
    shield:<><path d="m12 3 8 3v6c0 5-8 9-8 9s-8-4-8-9V6z"/><path d="m8 12 3 3 5-6"/></>,
    calendar:<><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 3v4m10-4v4M3 10h18m-13 5h2m4 0h2"/></>,
    chart:<><path d="M3 21h18M6 17v-5m6 5V4m6 13V8"/></>,
    filter:<><path d="M3 4h18l-7 8v7l-4 2v-9z"/></>,
  };
  return <svg className="wd-sub-icon" viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{paths[name]}</svg>;
}
function SubmissionAnalytics({weekSummary, weekState, selectedItem, summary}) {
  const day=(weekSummary||[]).find(x=>Number(x.day_index)===Number(selectedItem?.day_index));
  const roster=Number(day?.roster_count||0),matched=Number(day?.submitted_count||0);
  const rate=weekState==='ready'&&roster>0?100*matched/roster:null;
  return <aside className="wd-sub-analytics" aria-label="Phân tích và tiến độ">
    <h3><SubmissionIcon name="chart"/>Phân tích &amp; tiến độ</h3>
    <h4>Tiến độ ghi nhận trong tuần</h4><p className="wd-sub-chart-caption">Theo ngày học · kết quả ghi nhận / sĩ số</p>
    {weekState==='ready'?<div className="wd-sub-chart" role="group" aria-label="Tỷ lệ nộp từng ngày trong tuần"><div className="wd-sub-axis" aria-hidden="true">{[100,75,50,25,0].map(n=><span key={n}>{n}%</span>)}</div><div className="wd-sub-bars">{[1,2,3,4,5].map(day=>{const row=(weekSummary||[]).find(x=>Number(x.day_index)===day);const total=Number(row?.roster_count||0),done=Number(row?.submitted_count||0);const pct=total?100*done/total:null;return <div key={day} className="wd-sub-bar-col" title={pct==null?'Chưa có dữ liệu':done+'/'+total+' bài nộp'}><span>{pct==null?'—':formatPercent(pct)}</span><div className="wd-sub-bar-track"><i style={{height:Math.min(100,Math.max(0,pct??0))+'%'}}/></div><small>Ngày {day}</small></div>})}</div></div>:<p className="wd-sub-no-chart">{weekState==='loading'?'Đang tải thống kê tuần…':'Chưa có dữ liệu tuần.'}</p>}
    <div className="wd-sub-analytics-rule"/>
    <h4>Tỷ lệ ghi nhận theo sĩ số</h4><p className="wd-sub-chart-caption">Toàn bộ bài đang chọn, không theo bộ lọc lớp/ngày.</p>
    <div className="wd-sub-ring-row"><div className="wd-sub-ring" style={{'--ring-rate':Math.min(100,rate??0)+'%'}} role="img" aria-label={rate==null?'Chưa có dữ liệu':formatPercent(rate)+' kết quả / sĩ số'}><div><strong>{rate==null?'—':formatPercent(rate)}</strong><small>Ghi nhận</small></div></div><div className="wd-sub-legend"><span><i/>Kết quả: <b>{rate==null?'—':matched}</b></span><span><i/>Sĩ số: <b>{rate==null?'—':roster}</b></span></div></div>
    {summary.truncated&&<p className="wd-sub-chart-caption">Dữ liệu bị giới hạn; số liệu phản ánh phần đã tải.</p>}
  </aside>;
}

function MetricCard({ label, value, note, tone = '', icon }) {
  return <article className={`bes-weekly-stat-metric ${tone ? `is-${tone}` : ''}`}><span>{icon&&<SubmissionIcon name={icon}/>} {label}</span><strong>{value}</strong>{note ? <small>{note}</small> : null}</article>;
}

function downloadImportReceipt(item,row){
  const canvas=document.createElement('canvas');canvas.width=1800;canvas.height=1200;
  const ctx=canvas.getContext('2d');if(!ctx)throw Error('Không thể tạo phiếu CSV.');
  ctx.fillStyle='#fbf7ed';ctx.fillRect(0,0,1800,1200);ctx.fillStyle='#174b3d';ctx.fillRect(0,0,1800,18);
  ctx.fillStyle='#174b3d';ctx.font='bold 42px system-ui, sans-serif';ctx.fillText('@augustophile',85,105);
  ctx.font='bold 66px system-ui, sans-serif';ctx.fillText('PHIẾU GHI NHẬN CSV',85,215);
  ctx.font='32px system-ui, sans-serif';ctx.fillStyle='#605c51';ctx.fillText('Nguồn: dữ liệu do TTCM nhập',85,275);
  let y=360;
  const lines=[['Bài luyện tập',item.title],['Học sinh',row.student_name],['Lớp',row.class_code],['Thời gian nộp ghi trong CSV',formatDateTime(row.created_at)],['Thời lượng ghi trong CSV',formatDuration(row.duration_seconds)],['Điểm',row.score!=null&&Number(row.max_score)>0?(10*Number(row.score)/Number(row.max_score)).toFixed(2)+'/10':'—'],['Thời điểm nhập',formatDateTime(row.imported_at)]];
  for(const [label,value] of lines){ctx.fillStyle='#6a695d';ctx.font='26px system-ui,sans-serif';ctx.fillText(label,85,y);ctx.fillStyle='#183d35';ctx.font='bold 32px system-ui,sans-serif';ctx.fillText(String(value||'—'),580,y,1120);ctx.fillStyle='#ded3bd';ctx.fillRect(85,y+25,1630,1);y+=90;}
  ctx.fillStyle='#9b4b24';ctx.font='bold 27px system-ui,sans-serif';ctx.fillText(row.future_at_import?'Ngày nộp ghi trong CSV sau thời điểm nhập.':'Phiếu xác nhận bản ghi đã được nhập từ CSV.',85,1040,1630);
  ctx.fillStyle='#605c51';ctx.font='25px system-ui,sans-serif';ctx.fillText('Không phải ảnh nộp bài gốc hoặc nhật ký truy cập của học sinh.',85,1090,1630);
  canvas.toBlob(blob=>{if(!blob)return;const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download='CSV-record-'+row.archive_id+'.png';document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),1000);},'image/png');
}
function downloadCsv(item, rows) {
  const csv = buildWeeklyPracticeResultsCsv(item, rows);
  const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const safeName = text(item?.title || 'ket-qua-bai-tuan').replace(/[^a-zA-Z0-9À-ỹ_-]+/g, '-').replace(/-+/g, '-');
  link.href = url;
  link.download = `${safeName || 'ket-qua-bai-tuan'}.csv`;
  document.body.appendChild(link);
  link.click();
  link.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export default function WeeklyPracticeStatisticsPanel({ items = [], initialItem = null, onClose, embedded = false, initialGradeOverride = '', scopeFilter = null, weekSummary = null, weekState = '', onWeekRefresh, archiveRevision = 0 }) {
  const initialGrade = initialGradeOverride || inferGrade(initialItem) || inferGrade(items[0]) || '10';
  const initialGradeItems = items.filter((item) => inferGrade(item) === initialGrade);
  const initialId = initialItem?.id || initialGradeItems[0]?.id || '';
  const [grade, setGrade] = useState(initialGrade);
  const [practiceId, setPracticeId] = useState(initialId);
  const [rawData, setRawData] = useState({ events: [], results: [] });
  const [csvData,setCsvData]=useState({rows:[],truncated:false});
  const [csvError,setCsvError]=useState('');
  const [loading, setLoading] = useState(Boolean(initialId));
  const [error, setError] = useState('');
  const [filters, setFilters] = useState({ start: '', end: '', classCode: '' });
  const [message, setMessage] = useState('');
  const [openingProofId, setOpeningProofId] = useState(null);
  const [detailRow,setDetailRow]=useState(null);
  useEffect(()=>setDetailRow(null),[practiceId]);


  const gradeCounts = useMemo(() => GRADE_VALUES.reduce((accumulator, value) => ({
    ...accumulator,
    [value]: items.filter((item) => inferGrade(item) === value).length,
  }), {}), [items]);

  const practicesForGrade = useMemo(
    () => items.filter((item) => inferGrade(item) === grade),
    [items, grade],
  );

  const selectedItem = useMemo(
    () => practicesForGrade.find((item) => item.id === practiceId) || null,
    [practicesForGrade, practiceId],
  );

  useEffect(() => {
    if (practicesForGrade.some((item) => item.id === practiceId)) return;
    setPracticeId(practicesForGrade[0]?.id || '');
  }, [practicesForGrade, practiceId]);

  const refresh = useCallback(async () => {
    if (!practiceId) {
      setRawData({ events: [], results: [] });
      setCsvData({rows:[],truncated:false});setCsvError('');
      setLoading(false);
      setError('');
      return;
    }
    setLoading(true);
    setError('');
    setMessage('');
    setCsvData({rows:[],truncated:false});setCsvError('');
    try {
      const [direct,archive]=await Promise.allSettled([loadWeeklyPracticeStatistics(practiceId),loadWeeklyCsvResults(practiceId)]);
      if(direct.status==='rejected')throw direct.reason;
      setRawData(direct.value);
      if(archive.status==='fulfilled')setCsvData(archive.value);
      else setCsvError(errorText(archive.reason));
    }
    catch (loadError) {
      setRawData({ events: [], results: [] });
      setError(errorText(loadError));
    } finally { setLoading(false); }
  }, [practiceId,archiveRevision]);

  useEffect(() => { refresh(); }, [refresh]);

  const filteredData = useMemo(() => filterWeeklyPracticeStatistics(rawData, filters), [rawData, filters]);
  const summary = useMemo(() => summarizeWeeklyPracticeStatistics(filteredData), [filteredData]);

  const combinedRows=useMemo(()=>mergeWeeklyCsvResults(rawData.results||[],csvData.rows),[rawData.results,csvData.rows]);
  const resultRows=useMemo(()=>filterWeeklyPracticeStatistics({events:[],results:combinedRows},filters).results.sort((a,b)=>new Date(b.created_at||0)-new Date(a.created_at||0)),[combinedRows,filters]);
  const csvPast=resultRows.filter(r=>r.source==='teacher_csv'&&!r.future_at_import);
  const csvFuture=resultRows.filter(r=>r.source==='teacher_csv'&&r.future_at_import);
  const recordedCount=summary.submittedCount+csvPast.length;
  const eligibleRows=resultRows.filter(r=>!r.future_at_import);
  const dailyRows=groupWeeklyPracticeEventsByDay({events:filteredData.events,results:eligibleRows});
  const wholeLesson=(weekSummary||[]).find(x=>Number(x.day_index)===Number(selectedItem?.day_index));
  const roster=Number(wholeLesson?.roster_count||0);
  const rosterRate=weekState==='ready'&&roster?100*Number(wholeLesson?.submitted_count||0)/roster:null;
  const recordedDuration=recordedCount?Math.round((filteredData.results.reduce((t,r)=>t+Math.max(0,Number(r.duration_seconds||0)),0)+csvPast.reduce((t,r)=>t+Math.max(0,Number(r.duration_seconds||0)),0))/recordedCount):0;

  const changeGrade = (nextGrade) => {
    const nextItems = items.filter((item) => inferGrade(item) === nextGrade);
    setGrade(nextGrade);
    setPracticeId(nextItems[0]?.id || '');
    setRawData({ events: [], results: [] });
    setMessage('');
    setError('');
  };

  const clearAll = async () => {
    if (!selectedItem) return;
    if (!window.confirm(`Xóa toàn bộ lượt mở, bài nộp trực tiếp và ảnh xác nhận của “${selectedItem.title}”? Dữ liệu CSV được giữ nguyên. Thao tác này không thể hoàn tác.`)) return;
    setMessage('');
    try {
      await clearWeeklyPracticeStatistics(selectedItem.id);
      await refresh();
      onWeekRefresh?.();
      setMessage('Đã xóa toàn bộ dữ liệu thống kê và ảnh xác nhận của bài.');
    } catch (clearError) { setMessage(errorText(clearError)); }
  };

  const openProof = async (row) => {
    if (!row.proof_path) return;
    setOpeningProofId(row.id);
    setMessage('');
    try {
      const url = await createWeeklyPracticeProofUrl(row.proof_path);
      window.open(url, '_blank', 'noopener,noreferrer');
    } catch (proofError) {
      setMessage(errorText(proofError));
    } finally {
      setOpeningProofId(null);
    }
  };

  const content=<section className={'bes-weekly-stat-panel bes-weekly-stat-panel--simple'+(embedded?' wd-embedded-stat':'')} role={embedded?'region':'dialog'} aria-modal={embedded?undefined:true} aria-label="Thống kê bài luyện tập">
        {!embedded&&<header className="bes-weekly-stat-header"><div><span className="bes-weekly-kicker">LEARNING SUBMISSIONS</span><h2>Bài nộp gửi TTCM</h2><p>Chọn khối trước, sau đó chọn bài để xem họ tên, lớp, thời lượng và ảnh xác nhận của học sinh.</p></div><button className="bes-weekly-close" type="button" onClick={onClose}>×</button></header>}
        {embedded&&<div className="wd-sub-filter-title"><SubmissionIcon name="filter"/><h2>Bộ lọc dữ liệu</h2></div>}
        {embedded&&scopeFilter}
        <div className="bes-weekly-stat-toolbar bes-weekly-stat-toolbar--results">
          {!embedded&&<label className="bes-weekly-stat-filter is-grade"><span>Khối</span><select value={grade} onChange={(event) => changeGrade(event.target.value)}>{GRADE_VALUES.map((value) => <option key={value} value={value}>Khối {value} · {gradeCounts[value] || 0} bài</option>)}</select></label>}
          <label className="bes-weekly-stat-filter is-practice"><span>Bài luyện tập</span><select value={practiceId} onChange={(event) => setPracticeId(event.target.value)} disabled={!practicesForGrade.length}>{practicesForGrade.length ? practicesForGrade.map((item) => <option key={item.id} value={item.id}>{item.title}</option>) : <option value="">Chưa có bài cho khối {grade}</option>}</select></label>
          <label>Lớp<select value={filters.classCode} onChange={(event) => setFilters({ ...filters, classCode: event.target.value })}><option value="">Tất cả lớp</option>{WEEKLY_PRACTICE_CLASSES.filter(value=>!embedded||value.startsWith(grade+'.')).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
          <label>Từ ngày<input type="date" value={filters.start} onChange={(event) => setFilters({ ...filters, start: event.target.value })} /></label>
          <label>Đến ngày<input type="date" value={filters.end} onChange={(event) => setFilters({ ...filters, end: event.target.value })} /></label>
          <button type="button" onClick={() => setFilters({ start: '', end: '', classCode: '' })}>Xóa lọc</button>
          <button type="button" onClick={()=>{refresh();onWeekRefresh?.();}} disabled={!practiceId}>Làm mới</button>
        </div>
        {message ? <div className="bes-weekly-stat-message">{message}</div> : null}
        {loading ? <div className="bes-weekly-stat-state"><span className="bes-weekly-spinner" />Đang tổng hợp dữ liệu…</div> : null}
        {!loading && error ? <div className="bes-weekly-stat-state is-error"><strong>Không thể đọc thống kê</strong><p>{error}</p><button type="button" onClick={refresh}>Thử lại</button></div> : null}
        {!loading && !error && !selectedItem ? <div className="bes-weekly-stat-state"><strong>Khối {grade} chưa có bài luyện tập</strong><p>Hãy chọn khối khác hoặc đăng bài mới cho khối này.</p></div> : null}
        {!loading && !error && selectedItem ? <main className="bes-weekly-stat-content">
          <div className="bes-weekly-stat-metrics bes-weekly-stat-metrics--simple">
            <MetricCard icon="file" label="Kết quả ghi nhận" value={recordedCount.toLocaleString('vi-VN')} note="Tổng hợp các nguồn kết quả" tone="success" />
            <MetricCard icon="users" label="Học sinh đã mở bài" value={summary.openedStudentEstimate.toLocaleString('vi-VN')} note={`${summary.openEventCount.toLocaleString('vi-VN')} lượt mở`} tone="accent" />
            <MetricCard icon="send" label="Tỷ lệ ghi nhận" value={rosterRate==null?'—':formatPercent(rosterRate)} note="Toàn bài · kết quả / sĩ số" />
            <MetricCard icon="clock" label="Thời lượng trung bình" value={formatDuration(recordedDuration)} note="Kết quả ghi nhận đến thời điểm nhập" />
          </div>

          <div className="wd-sub-data-layout"><div className="wd-sub-data-main"><section className="wd-sub-results-card">
          <section className="bes-weekly-stat-explain">
            <div><h3><SubmissionIcon name="shield"/>Dữ liệu xác nhận</h3><p>Kết quả từ học sinh và TTCM được tổng hợp chung. Nguồn và tài liệu gốc có trong chi tiết từng bản ghi.</p></div>
            <div className="bes-weekly-stat-actions"><button type="button" onClick={() => downloadCsv(selectedItem, resultRows)} disabled={!resultRows.length}>Xuất CSV</button><button className="bes-weekly-stat-danger" type="button" onClick={clearAll} disabled={!rawData.events.length && !rawData.results.length}>Xóa dữ liệu</button></div>
          </section>

          {csvError&&<p className="bes-weekly-stat-warning">{csvError}</p>}
          {csvData.truncated&&<p className="bes-weekly-stat-warning">Dữ liệu CSV bị giới hạn ở 5.000 bản ghi mỗi bài.</p>}
          {csvFuture.length>0&&<p className="bes-weekly-stat-warning">{csvFuture.length} {'bản ghi có ngày nộp sau ngày nhập, không tính vào kết quả đã hoàn thành.'}</p>}
          {resultRows.length ? <section className="bes-weekly-result-section"><div className="bes-weekly-stat-section-head"><div><h3>Danh sách kết quả học sinh</h3><p>{recordedCount} {'kết quả đã ghi nhận'} · {csvFuture.length} {'bản ghi cần đối chiếu thời gian'}</p></div></div><div className="bes-weekly-result-table"><div className="is-head"><span>Họ và tên</span><span>Lớp</span><span>Thời lượng</span><span>Điểm /10</span><span>Thời điểm gửi</span><span>Chi tiết</span></div>{resultRows.map((row) => <div key={row.id}><strong>{row.student_name}{row.future_at_import&&<small className="wd-csv-source is-future">Cần đối chiếu thời gian</small>}</strong><span>{row.class_code}</span><span>{formatDuration(row.duration_seconds)}</span><span>{row.score!=null&&Number(row.max_score)>0?(10*Number(row.score)/Number(row.max_score)).toLocaleString('vi-VN',{maximumFractionDigits:2}):(row.metadata?.recognition_mode==='viewing'?'Đã theo dõi':row.metadata?.partial_submission?'Chưa chấm':'—')}</span><span>{formatDateTime(row.created_at)}</span><button type="button" onClick={()=>setDetailRow(row)}>Chi tiết</button></div>)}</div></section> : <div className="bes-weekly-stat-empty"><strong>Chưa có bài nộp</strong><p>Học sinh cần tạo ảnh xác nhận và bấm “Gửi cho TTCM” thì mới xuất hiện tại đây.</p></div>}

          </section>
          {dailyRows.length ? <section className="bes-weekly-daily-section"><div className="bes-weekly-stat-section-head"><div><h3><SubmissionIcon name="calendar"/>Tổng hợp theo ngày</h3><p>Kết quả ghi nhận và lượt mở có nhật ký theo ngày.</p></div></div><div className="bes-weekly-daily-table bes-weekly-daily-table--results"><div className="is-head"><span>Ngày</span><span>Thiết bị đã mở</span><span>Kết quả</span><span>Số lớp</span><span>Có điểm</span></div>{dailyRows.map((row) => <div key={row.date}><strong>{formatDay(row.date)}</strong><span>{row.openedStudentEstimate}</span><span>{row.submissions}</span><span>{row.classCount}</span><span>{row.scoredCount||0}</span></div>)}</div></section> : null}
          </div>{embedded&&<SubmissionAnalytics weekSummary={weekSummary} weekState={weekState} selectedItem={selectedItem} summary={summary}/>}</div>
          {summary.errorCount ? <div className="bes-weekly-stat-warning">Có {summary.errorCount} sự kiện lỗi được ghi nhận trong khoảng thời gian này.</div> : null}
        </main> : null}
      </section>;
  const detail=detailRow&&selectedItem?createPortal(<div className="wd-result-detail-backdrop" onClick={()=>setDetailRow(null)}><section className="wd-result-detail" role="dialog" aria-modal="true" aria-label="Chi tiết kết quả" onClick={e=>e.stopPropagation()}>
    <header><h3>Chi tiết kết quả</h3><button type="button" onClick={()=>setDetailRow(null)}>Đóng</button></header>
    <strong>{detailRow.student_name} · {detailRow.class_code}</strong><p>{selectedItem.title}</p>
    <p>{formatDateTime(detailRow.created_at)} · {formatDuration(detailRow.duration_seconds)}</p>
    <p>{'Nguồn: '+(detailRow.source==='teacher_csv'?'CSV do TTCM cung cấp':'Học sinh nộp trực tiếp')}</p>
    {detailRow.future_at_import&&<p>Ngày nộp sau ngày nhập; chưa tính vào kết quả hoàn thành.</p>}
    {detailRow.source==='teacher_csv'?<><p>Phiếu ghi nhận từ CSV, không phải ảnh nộp bài gốc.</p><button type="button" onClick={()=>downloadImportReceipt(selectedItem,detailRow)}>Tải phiếu ghi nhận</button></>:<button type="button" disabled={!detailRow.proof_path||openingProofId===detailRow.id} onClick={()=>openProof(detailRow)}>{detailRow.proof_path?'Xem ảnh gốc':'Không có ảnh'}</button>}
  </section></div>,document.body):null;
  return <>{embedded?content:createPortal(<div className="bes-weekly-stat-backdrop">{content}</div>,document.body)}{detail}</>;
}
