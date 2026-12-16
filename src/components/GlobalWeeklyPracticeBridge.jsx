import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Timer, BookOpen, ListChecks, Info, Maximize, RotateCcw, ArrowRight, X } from 'lucide-react';
import './WeeklyStudentEditorial.css';
import { normalizeViewed } from '../utils/weeklyViewing.js';
import { isDepartmentLeaderRole } from '../utils/roles.js';
import {
  clearWeeklyPracticeProgress,
  initializeWeeklyPracticeProgress,
  flushWeeklyPracticeProgress,
  subscribeWeeklyPracticeStorage,
  weeklyPracticeStorageWarning,
  startDailyPractice,
  heartbeatDailyPractice,
  allowEarlyDailyPractice,
  createWeeklyPractice,
  deleteWeeklyPractice,
  downloadWeeklyPracticeHtml,
  getWeeklyPracticeAvailability,
  listManagedWeeklyPractices,
  listPublicWeeklyPractices,
  logWeeklyPracticeEvent,
  readWeeklyPracticeProgress,
  submitWeeklyPracticeResult,
  updateWeeklyPracticeStatus,
  uploadWeeklyPracticeProof,
  WEEKLY_PRACTICE_CLASSES,
  WEEKLY_PRACTICE_MAX_BYTES,
  WEEKLY_PRACTICE_MINIMUM_SECONDS,
  writeWeeklyPracticeProgress,
} from '../utils/weeklyPractice.js';

const HOME_ROOT_SELECTOR = ".metro-clean-system[data-route='home']";
const HOST_ID = 'bes-weekly-practice-root';

function errorText(error) {
  const message = String(error?.message || error || '').trim();
  if (/weekly_practice_items|weekly_practice_results|proof_path|weekly-practice-proofs|does not exist|schema cache/i.test(message)) {
    return 'Cơ sở dữ liệu Bài luyện tập theo tuần chưa được cập nhật. Hãy chạy migration weekly_practice_v1 và weekly_practice_student_proof_v2 trong Supabase.';
  }
  if (/row-level security|permission denied|policy/i.test(message)) {
    return 'Tài khoản hiện tại không có quyền thực hiện thao tác này.';
  }
  return message || 'Không thể hoàn thành thao tác.';
}

function formatDate(value, language = 'vi') {
  if (!value) return '';
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return '';
  return new Intl.DateTimeFormat(language === 'en' ? 'en-US' : 'vi-VN', {
    day: '2-digit', month: '2-digit', year: 'numeric', hour: '2-digit', minute: '2-digit',
  }).format(date);
}

function formatBytes(value) {
  const bytes = Number(value || 0);
  if (!bytes) return '0 MB';
  return `${(bytes / (1024 * 1024)).toFixed(bytes < 1024 * 1024 ? 2 : 1)} MB`;
}

function formatDuration(totalSeconds) {
  const seconds = Math.max(0, Number(totalSeconds || 0));
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  const rest = Math.floor(seconds % 60);
  return hours > 0
    ? `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
    : `${String(minutes).padStart(2, '0')}:${String(rest).padStart(2, '0')}`;
}

function currentIsoWeek() {
  const date = new Date();
  const target = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()));
  const day = target.getUTCDay() || 7;
  target.setUTCDate(target.getUTCDate() + 4 - day);
  const yearStart = new Date(Date.UTC(target.getUTCFullYear(), 0, 1));
  const week = Math.ceil((((target - yearStart) / 86400000) + 1) / 7);
  return `${target.getUTCFullYear()}-W${String(week).padStart(2, '0')}`;
}

function toLocalInput(date = new Date()) {
  const value = new Date(date);
  value.setMinutes(value.getMinutes() - value.getTimezoneOffset());
  return value.toISOString().slice(0, 16);
}

function defaultForm() {
  const year = new Date().getFullYear();
  return {
    title: '',
    description: '',
    week_key: currentIsoWeek(),
    school_year: `${year}-${year + 1}`,
    grade: 'Tất cả',
    category: 'HTML tương tác',
    cefr: '',
    question_count: 0,
    duration_minutes: 45,
    opens_at: toLocalInput(),
    closes_at: '',
    status: 'published',
    allow_retake: true,
    collect_results: true,
    show_answers: true,
    is_featured: true,
  };
}

function inferManagerGrade(item) {
  const normalize = (value) => String(value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/\s+/g, ' ')
    .trim();
  const explicitGrade = (value) => {
    const text = normalize(value);
    if (/^(10|11|12)$/.test(text)) return text;
    return text.match(/(?:tieng anh|english|khoi|grade|lop)\s*(10|11|12)(?:\b|$)/)?.[1] || '';
  };
  return explicitGrade(item?.grade)
    || explicitGrade(item?.category)
    || explicitGrade(item?.title)
    || '';
}

function ensureHost() {
  const root = document.querySelector(HOME_ROOT_SELECTOR);
  if (!root) return null;
  let host = document.getElementById(HOST_ID);
  if (!host) {
    host = document.createElement('section');
    host.id = HOST_ID;
    host.setAttribute('aria-label', 'Bài luyện tập tiếng Anh theo tuần');
  }
  const stage = root.querySelector(':scope > main.wp8-page-stage') || root.querySelector(':scope > .wp8-page-stage') || root.querySelector('.wp8-page-stage');
  const parent = stage?.parentElement || root;
  if (host.parentElement !== parent) parent.insertBefore(host, stage?.nextSibling || null);
  return host;
}

function StatusPill({ item }) {
  const availability = getWeeklyPracticeAvailability(item);
  return <span className={`bes-weekly-status is-${availability.state}`}>{availability.label}</span>;
}

function PracticeMeta({ item, language = 'vi' }) {
  return <div className="bes-weekly-meta">
    <span>File HTML</span>
    <span>{formatBytes(item.file_size)}</span>
    <span>Tối thiểu 20 phút</span>
    {item.created_at ? <span>Đăng {formatDate(item.created_at, language)}</span> : null}
  </div>;
}

function drawRoundedRect(ctx, x, y, width, height, radius) {
  const r = Math.min(radius, width / 2, height / 2);
  ctx.beginPath();
  ctx.moveTo(x + r, y);
  ctx.arcTo(x + width, y, x + width, y + height, r);
  ctx.arcTo(x + width, y + height, x, y + height, r);
  ctx.arcTo(x, y + height, x, y, r);
  ctx.arcTo(x, y, x + width, y, r);
  ctx.closePath();
}

function drawWrappedText(ctx, text, x, y, maxWidth, lineHeight, maxLines = 2) {
  const words = String(text || '').split(/\s+/).filter(Boolean);
  const lines = [];
  let line = '';
  words.forEach((word) => {
    const candidate = line ? `${line} ${word}` : word;
    if (ctx.measureText(candidate).width <= maxWidth || !line) line = candidate;
    else {
      lines.push(line);
      line = word;
    }
  });
  if (line) lines.push(line);
  lines.slice(0, maxLines).forEach((value, index) => {
    const clipped = index === maxLines - 1 && lines.length > maxLines ? `${value.replace(/[.,;:]?$/, '')}…` : value;
    ctx.fillText(clipped, x, y + (index * lineHeight));
  });
}

async function createCompletionProof({ item, identity, durationSeconds, startedAt, confirmedAt, proofCode, early=false, partial=false, viewing=false }) {
  const canvas = document.createElement('canvas');
  canvas.width = 1200;
  canvas.height = 675;
  const ctx = canvas.getContext('2d');
  if (!ctx) throw new Error('Trình duyệt không thể tạo ảnh xác nhận.');

  const gradient = ctx.createLinearGradient(0, 0, 1200, 675);
  gradient.addColorStop(0, '#f9fbe9');
  gradient.addColorStop(0.58, '#ffffff');
  gradient.addColorStop(1, '#e8efbd');
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, 1200, 675);

  ctx.fillStyle = '#b2c248';
  ctx.fillRect(0, 0, 34, 675);
  ctx.fillRect(34, 0, 1166, 18);

  drawRoundedRect(ctx, 74, 58, 1052, 559, 36);
  ctx.fillStyle = 'rgba(255,255,255,.88)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(67,83,25,.15)';
  ctx.lineWidth = 2;
  ctx.stroke();

  ctx.fillStyle = '#718220';
  ctx.font = '800 24px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText('AUGUSTOPHILE / WEEKLY PRACTICE', 120, 112);

  ctx.fillStyle = '#203016';
  ctx.font = '900 50px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(viewing?'XÁC NHẬN ĐÃ THEO DÕI':partial?'XÁC NHẬN NỘP BÀI SỚM':early?'XÁC NHẬN NỘP BÀI':'XÁC NHẬN ĐÃ HOÀN THÀNH', 120, 176);

  ctx.font = '700 25px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillStyle = '#506044';
  drawWrappedText(ctx, item.title, 120, 225, 910, 34, 2);

  const rows = [
    ['Học sinh', identity.student_name],
    ['Lớp', identity.class_code],
    ['Bắt đầu', formatDate(startedAt)],
    ['Xác nhận', formatDate(confirmedAt)],
    ['Thời lượng hoạt động', formatDuration(durationSeconds)],
    ['Mã minh chứng', proofCode],
  ];
  let y = 316;
  rows.forEach(([label, value], index) => {
    const column = index % 2;
    const row = Math.floor(index / 2);
    const x = column === 0 ? 120 : 625;
    y = 316 + (row * 90);
    ctx.fillStyle = '#7a856f';
    ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(label.toUpperCase(), x, y);
    ctx.fillStyle = '#25321e';
    ctx.font = '800 27px system-ui, -apple-system, Segoe UI, sans-serif';
    drawWrappedText(ctx, value, x, y + 34, 430, 31, 2);
  });

  drawRoundedRect(ctx, 120, 570, 960, 3, 2);
  ctx.fillStyle = '#dfe6be';
  ctx.fill();
  ctx.fillStyle = '#68755c';
  ctx.font = '600 17px system-ui, -apple-system, Segoe UI, sans-serif';
  ctx.fillText(viewing?'Đã hiển thị đầy đủ 10 hoạt động; không ghi điểm.':partial?'Nộp sớm theo quyền giáo viên; bài chưa hoàn thành, chưa ghi điểm.':early?'Nộp bài theo quyền giáo viên cho phép.':'Ảnh được hệ thống tạo khi học sinh xác nhận sau tối thiểu 20 phút.', 120, 601);

  return new Promise((resolve, reject) => {
    canvas.toBlob((blob) => {
      if (blob) resolve(blob);
      else reject(new Error('Không thể xuất ảnh xác nhận.'));
    }, 'image/png', 0.95);
  });
}

function StudentIdentityGate({ item, initialIdentity, onConfirm, onClose }) {
  const [studentName, setStudentName] = useState(initialIdentity?.student_name || '');
  const [classCode, setClassCode] = useState(initialIdentity?.class_code || '');
  const [checking,setChecking]=useState(false);
  const checkingRef=useRef(false);
  const [message, setMessage] = useState('');

  const submit = async (event) => {
    event.preventDefault();
    if(checkingRef.current)return;
    const name = studentName.replace(/\s+/g, ' ').trim();
    if (name.length < 2) {
      setMessage('Hãy nhập đầy đủ họ và tên.');
      return;
    }
    if (!WEEKLY_PRACTICE_CLASSES.includes(classCode) || (/^(10|11|12)$/.test(String(item.grade)) && !classCode.startsWith(item.grade+'.'))) {
      setMessage('Hãy chọn lớp trong danh sách.');
      return;
    }
    checkingRef.current=true;setChecking(true);setMessage('');
    try { await onConfirm({ student_name:name,class_code:classCode }); }
    catch(e){setMessage(e?.message||'Không thể xác minh thông tin.');}
    finally{checkingRef.current=false;setChecking(false);}
  };

  const duration=Number(item.duration_minutes)>0?Number(item.duration_minutes):45;
  const questionCount=Number(item.question_count)||0;
  const date=item.opens_at?new Intl.DateTimeFormat('vi-VN',{day:'2-digit',month:'2-digit',year:'numeric',timeZone:'Asia/Ho_Chi_Minh'}).format(new Date(item.opens_at)):null;
  return <div className="bes-weekly-identity-gate">
    <div className="wse-brandbar"><span className="wse-mark">a.</span><strong>@augustophile</strong><span className="wse-brandline">WEEKLY ENGLISH PRACTICE</span><span className="wse-checkin-tag">STUDENT CHECK-IN</span></div>
    <section className="bes-weekly-identity-card wse-checkin-card" role="dialog" aria-modal="true" aria-label="Khai báo thông tin học sinh">
      <div className="wse-overview">
        <div className="wse-eyebrow">{item.day_index!=null?'DAY '+String(item.day_index).padStart(2,'0'):'WEEKLY PRACTICE'}{date?' — '+date:''}</div>
        <h2>{item.title}</h2><p className="wse-subtitle">Bài tập tiếng Anh hằng tuần</p>
        <div className="wse-instructions"><h3>Hướng dẫn làm bài</h3><p>Hệ thống bắt đầu tính thời gian hoạt động sau khi em xác nhận thông tin. Em có thể gửi bài sau khi đủ tối thiểu 20 phút hoạt động.</p></div>
        <div className="wse-timepanel"><div><Timer size={30}/><span><small>Thời lượng khuyến nghị</small><strong>{String(duration).padStart(2,'0')}:00</strong></span></div><div><small>Tiến độ bài tập</small><strong>0%</strong><progress max={100} value={0}/></div></div>
        <div className="wse-facts"><div><BookOpen size={20}/><span><small>Hình thức</small><b>Bài tập thực hành</b></span></div><div><ListChecks size={20}/><span><small>Số lượng</small><b>{questionCount>0?questionCount+' câu hỏi':'Theo nội dung bài'}</b></span></div><div><Timer size={20}/><span><small>Điều kiện nộp</small><b>Tối thiểu 20 phút</b></span></div></div>
      </div>
      <form onSubmit={submit}>
        <h3>Xác nhận thông tin để bắt đầu làm bài</h3>
        <div className="wse-no-login"><Info size={20}/>Không cần đăng nhập tài khoản.</div>
        <label>Họ và tên học sinh<input autoFocus required maxLength={120} value={studentName} onChange={(event) => setStudentName(event.target.value)} placeholder="Nhập đầy đủ họ và tên" /></label>
        <label>Lớp<select required value={classCode} onChange={(event) => setClassCode(event.target.value)}><option value="">Chọn lớp</option>{WEEKLY_PRACTICE_CLASSES.filter(value => !/^(10|11|12)$/.test(String(item.grade)) || value.startsWith(item.grade+'.')).map((value) => <option key={value} value={value}>{value}</option>)}</select></label>
        {message ? <div className="bes-weekly-identity-error">{message}</div> : null}
        <div className="bes-weekly-identity-actions"><button type="button" onClick={onClose}>Quay lại</button><button className="bes-weekly-primary" type="submit" disabled={checking}>{checking?'Đang xác nhận…':'Xác nhận và bắt đầu'}<ArrowRight size={18}/></button></div>
      </form>
    </section>
  </div>;
}

export function PracticeRunner(props) {
  const [ready,setReady]=useState(false);
  useEffect(()=>{let active=true;initializeWeeklyPracticeProgress().then(()=>{if(active)setReady(true);});return()=>{active=false;};},[]);
  if(!ready)return createPortal(<div className="bes-weekly-runner" data-guest-allow="public-weekly-practice" role="dialog" aria-modal="true"><div className="bes-weekly-runner__state" role="status"><span className="bes-weekly-spinner"/>Đang khôi phục tiến độ…<button type="button" onClick={()=>props.onClose()}>Quay lại</button></div></div>,document.body);
  return <HydratedPracticeRunner key={props.item.id} {...props}/>;
}

function HydratedPracticeRunner({ item, onClose, onProgressChanged }) {
  const initialProgress = useMemo(() => readWeeklyPracticeProgress(item.id) || {}, [item.id]);
  const iframeRef = useRef(null);
  const shellRef = useRef(null);
  const blobUrlRef = useRef('');
  const proofUrlRef = useRef('');
  const daily=item.day_index!=null;
  const [sessionToken,setSessionToken]=useState('');
  const [receiptCode,setReceiptCode]=useState('');
  const lastUploadedDraft=useRef('');
  const lastActivity=useRef(0);
  const heartbeatBusy=useRef(false);
  const clockAnchor=useRef(null);
  const [displayTick,setDisplayTick]=useState(0);
  const [earlyAllowed,setEarlyAllowed]=useState(false);
  const [earlyOpen,setEarlyOpen]=useState(false);
  const [earlyPassword,setEarlyPassword]=useState('');
  const [earlyMessage,setEarlyMessage]=useState('');
  const [earlyBusy,setEarlyBusy]=useState(false);
  const [identity, setIdentity] = useState(daily?null:initialProgress.identity || null);
  const [url, setUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [fontScale, setFontScale] = useState(1);
  const [activeSeconds, setActiveSeconds] = useState(daily?0:Math.max(0, Number(initialProgress.activeSeconds || 0)));
  const [startedAt, setStartedAt] = useState(initialProgress.startedAt || '');
  const [submitted, setSubmitted] = useState(!daily&&Boolean(initialProgress.submitted));
  const [storageWarning,setStorageWarning]=useState(weeklyPracticeStorageWarning);
  useEffect(()=>subscribeWeeklyPracticeStorage(setStorageWarning),[]);
  const [notice, setNotice] = useState(!daily&&initialProgress.submitted ? 'Bài đã được gửi cho TTCM.' : '');
  const [viewed,setViewed]=useState([]);
  const proofMode=useRef('score');
  const [htmlResult, setHtmlResult] = useState(daily?{}:initialProgress.htmlResult || {});
  const [proofBlob, setProofBlob] = useState(null);
  const [proofUrl, setProofUrl] = useState('');
  const [proofCode, setProofCode] = useState(initialProgress.proofCode || '');
  const [proofGeneratedAt, setProofGeneratedAt] = useState(initialProgress.proofGeneratedAt || '');
  const [proofPath, setProofPath] = useState(initialProgress.proofPath || '');
  const [generatingProof, setGeneratingProof] = useState(false);
  const [sending, setSending] = useState(false);

  const load = useCallback(async () => {
    if (!identity) return;
    setLoading(true);
    setError('');
    try {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
      const blob = await downloadWeeklyPracticeHtml(item);
      const nextUrl = URL.createObjectURL(blob);
      blobUrlRef.current = nextUrl;
      setUrl(nextUrl);
      writeWeeklyPracticeProgress(item.id, { lastOpenedAt: new Date().toISOString() });
    } catch (loadError) {
      setError(errorText(loadError));
    } finally {
      setLoading(false);
    }
  }, [identity, item]);

  useEffect(() => {
    if (!identity) return undefined;
    load();
    logWeeklyPracticeEvent(item.id, 'open', { source: 'runner', class_code: identity.class_code });
    return () => {
      if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    };
  }, [identity, item.id, load]);

  useEffect(() => () => {
    if (proofUrlRef.current) URL.revokeObjectURL(proofUrlRef.current);
  }, []);

  useEffect(() => {
    if (daily || !identity || submitted || loading || error || !url) return undefined;
    const timer = window.setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      setActiveSeconds((value) => {
        const next = value + 1;
        if (next % 5 === 0) writeWeeklyPracticeProgress(item.id, { activeSeconds: next });
        return next;
      });
    }, 1000);
    return () => window.clearInterval(timer);
  }, [daily, identity, item.id, submitted, loading, error, url]);

  useEffect(()=>{
    if(!daily||!identity||submitted||loading||error||!url){clockAnchor.current=null;return;}
    const timer=window.setInterval(()=>setDisplayTick(v=>v+1),250);
    const visibility=()=>{if(document.visibilityState!=='visible')clockAnchor.current=null;setDisplayTick(v=>v+1);};
    document.addEventListener('visibilitychange',visibility);
    return()=>{window.clearInterval(timer);document.removeEventListener('visibilitychange',visibility);clockAnchor.current=null;};
  },[daily,identity,submitted,loading,error,url]);
  const getDailyDraft=()=>{const p=readWeeklyPracticeProgress(item.id)||{};return {storage:p.storage||{},runtime:p.runtime||{},htmlResult:p.htmlResult||{},viewed:normalizeViewed(p.viewed)};};
  useEffect(()=>{
    if(!daily||!sessionToken||!identity||submitted||loading||error||!url)return;
    let disposed=false;
    const beat=async()=>{
      if(heartbeatBusy.current||document.visibilityState!=='visible')return;
      const active=Date.now()-lastActivity.current<=120000;
      const draft=getDailyDraft(), serialized=JSON.stringify(draft);
      const changed=serialized!==lastUploadedDraft.current && new Blob([serialized]).size<=60000;
      if(!active&&!changed)return;
      heartbeatBusy.current=true;
      try{const result=await heartbeatDailyPractice(sessionToken,active,changed?draft:null);if(changed)lastUploadedDraft.current=serialized;if(disposed)return;if(result?.submitted){setSubmitted(true);writeWeeklyPracticeProgress(item.id,{submitted:true,resultId:result.id});return;}const seconds=Number(result?.active_seconds||0);clockAnchor.current=active?performance.now():null;setActiveSeconds(seconds);setDisplayTick(v=>v+1);writeWeeklyPracticeProgress(item.id,{activeSeconds:seconds});}catch(e){clockAnchor.current=null;if(!disposed)setNotice(e?.message||'Mất kết nối xác nhận thời gian.');}finally{heartbeatBusy.current=false;}
    };
    const timer=window.setInterval(beat,30000);beat();
    return()=>{disposed=true;window.clearInterval(timer);};
  },[daily,sessionToken,identity,submitted,loading,error,url,item.id]);

  useEffect(() => {
    const onMessage = (event) => {
      if (event.source !== iframeRef.current?.contentWindow) return;
      const message = event.data || {};
      if (message.source !== 'brian-weekly-practice' || message.practiceId !== item.id) return;
      const current = readWeeklyPracticeProgress(item.id) || {};
      if (message.type === 'activity' || message.type === 'ready' || message.type === 'progress' || message.type === 'complete' || message.type === 'storage') lastActivity.current=Date.now();
      if(message.type==='viewing'&&daily){const next=normalizeViewed([...(current.viewed||[]),...normalizeViewed(message.payload?.viewed)]);writeWeeklyPracticeProgress(item.id,{viewed:next});setViewed(next);}
      if (message.type === 'storage') {
        const storage = { ...(current.storage || {}) };
        const payload = message.payload || {};
        if (payload.operation === 'set') storage[payload.key] = payload.value;
        if (payload.operation === 'remove') delete storage[payload.key];
        if (payload.operation === 'clear') Object.keys(storage).forEach((key) => delete storage[key]);
        writeWeeklyPracticeProgress(item.id, { storage });
        onProgressChanged?.();
      }
      if (message.type === 'progress') {
        writeWeeklyPracticeProgress(item.id, { runtime: message.payload || {} });
        onProgressChanged?.();
      }
      if (message.type === 'complete') {
        const payload = message.payload || {};
        setHtmlResult(payload);
        writeWeeklyPracticeProgress(item.id, { htmlResult: payload, htmlReportedCompleteAt: new Date().toISOString() });
        setNotice(activeSeconds >= WEEKLY_PRACTICE_MINIMUM_SECONDS
          ? 'Nội dung HTML đã báo hoàn thành. Em hãy tạo ảnh xác nhận.'
          : 'Nội dung HTML đã báo hoàn thành. Hệ thống vẫn khóa gửi bài cho đến đủ 20 phút.');
      }
      if (message.type === 'reset') {
        setHtmlResult({});
        writeWeeklyPracticeProgress(item.id, { htmlResult: {}, runtime: {} });
        setNotice('Đã làm mới tiến độ bên trong bài. Thời gian hoạt động đã tích lũy không bị đặt lại.');
      }
    };
    window.addEventListener('message', onMessage);
    return () => window.removeEventListener('message', onMessage);
  }, [activeSeconds, item.id, onProgressChanged]);

  useEffect(() => {
    iframeRef.current?.contentWindow?.postMessage({ source: 'brian-weekly-host', practiceId: item.id, type: 'font-scale', value: fontScale }, '*');
  }, [fontScale, item.id, url]);

  const confirmIdentity = async (nextIdentity) => {
    const session=daily?await startDailyPractice(item.id,nextIdentity):null;
    const previous=readWeeklyPracticeProgress(item.id)||{};
    if(daily){
      const same=previous.sessionToken===session.token;
      const draft=same?{storage:previous.storage||{},runtime:previous.runtime||{},htmlResult:previous.htmlResult||{},viewed:normalizeViewed([...(previous.viewed||[]),...(session.progress?.viewed||[])])}:(session.progress||{});
      if(!same)clearWeeklyPracticeProgress(item.id);
      writeWeeklyPracticeProgress(item.id,{storage:draft.storage||{},runtime:draft.runtime||{},htmlResult:draft.htmlResult||{},viewed:normalizeViewed(draft.viewed)});
      setViewed(normalizeViewed(draft.viewed));
      setHtmlResult(draft.htmlResult||{});setProofBlob(null);setProofUrl('');setProofPath('');setProofCode('');setProofGeneratedAt('');
      setReceiptCode(session.proof_code||'');lastUploadedDraft.current=JSON.stringify(session.progress||{});
      setNotice(session.submitted?'Bài đã được gửi cho TTCM.':'');
    }
    const now=session?.started_at||new Date().toISOString();
    const seconds=Number(session?.active_seconds||0);
    setSessionToken(session?.token||'');setEarlyAllowed(Boolean(session?.early_allowed));setEarlyOpen(false);setEarlyPassword('');setEarlyMessage('');clockAnchor.current=null;lastActivity.current=Date.now();
    setIdentity(nextIdentity);
    setStartedAt(now);
    setActiveSeconds(seconds);
    setSubmitted(Boolean(session?.submitted));
    writeWeeklyPracticeProgress(item.id, {
      identity:daily?{student_name:nextIdentity.student_name,class_code:nextIdentity.class_code}:nextIdentity,
      startedAt: now,
      activeSeconds: seconds,
      sessionToken:session?.token||'',
      completed:Boolean(session?.submitted),
      submitted:Boolean(session?.submitted),
    });
    onProgressChanged?.();
  };

  const reset = async () => {
    if (!window.confirm('Xóa toàn bộ tiến độ, thông tin học sinh và bắt đầu lại từ đầu?')) return;
    clearWeeklyPracticeProgress(item.id);
    if (blobUrlRef.current) URL.revokeObjectURL(blobUrlRef.current);
    if (proofUrlRef.current) URL.revokeObjectURL(proofUrlRef.current);
    blobUrlRef.current = '';
    proofUrlRef.current = '';
    setIdentity(null);setViewed([]);proofMode.current='score';
    setSessionToken('');
    setEarlyAllowed(false);setEarlyOpen(false);setEarlyPassword('');setEarlyMessage('');clockAnchor.current=null;
    setReceiptCode('');
    setUrl('');
    setActiveSeconds(0);
    setStartedAt('');
    setSubmitted(false);
    setHtmlResult({});
    setProofBlob(null);
    setProofUrl('');
    setProofCode('');
    setProofGeneratedAt('');
    setProofPath('');
    setNotice('');
    onProgressChanged?.();
  };

  const confirmCompletion = async (mode='score') => {
    const viewing=mode==='viewing';
    if (viewing?!canViewConfirm:!canConfirm) return;
    if(generatingProof||sending)return;
    proofMode.current=mode;
    if (!window.confirm(viewing?'Em xác nhận đã theo dõi toàn bộ 10 hoạt động? Kết quả này không ghi điểm.':earlyAllowed?'Em xác nhận nộp bài ngay? Bài chưa hoàn thành sẽ được lưu nhưng không ghi điểm.':'Em xác nhận đã làm xong bài và đồng ý tạo ảnh xác nhận hoàn thành?')) return;
    setGeneratingProof(true);
    setError('');
    try {
      const confirmedAt = new Date().toISOString();
      const nextProofCode = daily?receiptCode:`BES-${item.id.slice(0, 8).toUpperCase()}-${Date.now().toString(36).toUpperCase()}`;
      const blob = await createCompletionProof({
        item,
        identity,
        durationSeconds: activeSeconds,
        startedAt,
        confirmedAt,
        proofCode: nextProofCode,
        early:earlyAllowed,
        partial:!viewing&&earlyAllowed&&item.result_mode==='scored'&&!reportedComplete,
        viewing,
      });
      if (proofUrlRef.current) URL.revokeObjectURL(proofUrlRef.current);
      const nextUrl = URL.createObjectURL(blob);
      proofUrlRef.current = nextUrl;
      setProofBlob(blob);
      setProofPath('');
      setProofUrl(nextUrl);
      setProofCode(nextProofCode);
      setProofGeneratedAt(confirmedAt);
      setNotice('Đã tạo ảnh xác nhận. Kiểm tra ảnh rồi bấm “Gửi cho TTCM”.');
      writeWeeklyPracticeProgress(item.id, {
        activeSeconds,
        proofCode: nextProofCode,
        proofGeneratedAt: confirmedAt,
      });
      if(earlyAllowed||viewing)await sendToTtcm({blob,path:'',code:nextProofCode,generatedAt:confirmedAt,mode});
    } catch (proofError) {
      setError(errorText(proofError));
    } finally {
      setGeneratingProof(false);
    }
  };

  const sendToTtcm = async (fresh=null) => {
    const blob=fresh?.blob||proofBlob;
    const viewing=(fresh?.mode||proofMode.current)==='viewing';
    if (!blob || sending || (viewing?!canViewConfirm:!canConfirm)) return;
    setSending(true);
    setError('');
    try {
      if(viewing){const seen=normalizeViewed(readWeeklyPracticeProgress(item.id)?.viewed);if(seen.length!==10)throw Error('Chưa theo dõi đủ 10 hoạt động.');const draft=getDailyDraft();const compact=new Blob([JSON.stringify(draft)]).size<=60000?draft:{viewed:seen};await heartbeatDailyPractice(sessionToken,true,compact);}
      const partial=!viewing&&earlyAllowed&&item.result_mode==='scored'&&!reportedComplete;
      const kind=viewing?'viewing':partial?'partial':item.result_mode==='scored'?'score':'confirmation';
      const existingPath=fresh?fresh.path:proofPath;
      const uploadedPath = daily?await uploadWeeklyPracticeProof(item.id,blob,sessionToken,kind):existingPath||await uploadWeeklyPracticeProof(item.id,blob);
      if (!existingPath) setProofPath(uploadedPath);
      if(daily)setNotice('Đã lưu ảnh vào Google Drive TTCM. Đang ghi nhận kết quả…');
      const draft=partial?getDailyDraft():null;
      const draftAnswers=partial?{draft:{storage:draft.storage,runtime:draft.runtime}}:null;
      if(partial&&new Blob([JSON.stringify(draftAnswers)]).size>60000)throw new Error('Bản nháp quá lớn để nộp. Hãy giữ bài đang mở và báo giáo viên.');
      const result = await submitWeeklyPracticeResult(item.id, identity, {
        ...(viewing?{answers:{}}:partial?{answers:draftAnswers}:htmlResult),
        durationSeconds: activeSeconds,
        sessionToken: daily?sessionToken:null,
        proofPath: uploadedPath,
        metadata: {
          ...(htmlResult?.metadata || {}),
          proofCode:fresh?.code||proofCode,
          startedAt,
          proofGeneratedAt:fresh?.generatedAt||proofGeneratedAt,
          partial_submission:partial,
          ...(viewing?{recognition_mode:'viewing'}:{}),
          submittedAt: new Date().toISOString(),
          source: 'weekly-practice-runner',
        },
      });
      const submittedAt = result?.created_at || new Date().toISOString();
      setSubmitted(true);
      setNotice(daily?'Đã ghi nhận kết quả và lưu ảnh trên Google Drive TTCM. Em có thể lưu ảnh hoặc đóng bài.':'Đã gửi thành công cho TTCM. Em có thể lưu ảnh hoặc đóng bài.');
      writeWeeklyPracticeProgress(item.id, {
        activeSeconds,
        completed: !partial,
        recognitionMode:viewing?'viewing':partial?'partial':'score',
        submitted: true,
        submittedAt,
        resultId: result?.id || null,
        proofPath: uploadedPath,
      });
      onProgressChanged?.();
      await logWeeklyPracticeEvent(item.id, 'complete', {
        source: 'student-submission',
        class_code: identity.class_code,
        duration_seconds: activeSeconds,
      });
    } catch (sendError) {
      setNotice(`${errorText(sendError)} Ảnh xác nhận vẫn được giữ để thử lại.`);
    } finally {
      setSending(false);
    }
  };

  const closeRunner=()=>{
    void flushWeeklyPracticeProgress();
    if(daily&&sessionToken&&!submitted){const draft=getDailyDraft();if(new Blob([JSON.stringify(draft)]).size<=60000)heartbeatDailyPractice(sessionToken,false,draft).catch(()=>{});}
    onClose(sessionToken);
  };
  const toggleFullscreen = async () => {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else await shellRef.current?.requestFullscreen?.();
    } catch { /* browser may block fullscreen */ }
  };

  const remainingSeconds = Math.max(0, WEEKLY_PRACTICE_MINIMUM_SECONDS - activeSeconds);
  const estimatedExtra=daily&&identity&&!submitted&&!loading&&!error&&url&&clockAnchor.current!=null&&document.visibilityState==='visible'&&Date.now()-lastActivity.current<=120000?Math.max(0,Math.min(29,Math.floor((performance.now()-clockAnchor.current)/1000))):0;
  const displaySeconds=activeSeconds+estimatedExtra;
  const displayRemaining=Math.max(remainingSeconds>0?1:0,WEEKLY_PRACTICE_MINIMUM_SECONDS-displaySeconds);
  const timeAllowed=remainingSeconds===0||earlyAllowed;
  async function unlockEarly(event){
    event.preventDefault();
    if(!sessionToken||earlyBusy||!earlyPassword)return;
    setEarlyBusy(true);setEarlyMessage('');
    try{
      const result=await allowEarlyDailyPractice(sessionToken,earlyPassword);
      if(result?.allowed){setEarlyAllowed(true);setEarlyOpen(false);setNotice('Đã cho phép nộp sớm. Bấm Nộp bài ngay để gửi TTCM.');}
      else setEarlyMessage(result?.limited?'Quá nhiều lần thử. Hãy thử lại sau 10 phút.':'Mật khẩu không đúng hoặc chưa thể xác nhận.');
    }catch(e){setEarlyMessage(e?.message||'Không thể xác nhận mật khẩu.');}
    finally{setEarlyPassword('');setEarlyBusy(false);}
  }
  const total = Number(htmlResult?.questionCount ?? htmlResult?.question_count);
  const reportedComplete = total > 0 && htmlResult?.answers && Object.keys(htmlResult.answers).length >= total && htmlResult.score != null && Number.isFinite(Number(htmlResult.score)) && Number(htmlResult.maxScore ?? htmlResult.max_score) > 0;
  const canConfirm = Boolean(identity) && !submitted && !loading && !error && Boolean(url) && timeAllowed && (earlyAllowed || item.result_mode !== 'scored' || reportedComplete) && (!daily || Boolean(sessionToken));

  const canViewConfirm=Boolean(daily&&identity&&sessionToken&&url&&!submitted&&!loading&&!error&&timeAllowed&&viewed.length===10);
  return createPortal(
    <div onPointerDown={()=>{lastActivity.current=Date.now();}} onKeyDown={()=>{lastActivity.current=Date.now();}} className="bes-weekly-runner wse-runner" data-weekly-v2="true" data-guest-allow="public-weekly-practice" ref={shellRef} role="dialog" aria-modal="true" aria-label={item.title}>
      <header className="bes-weekly-runner__bar" inert={!identity?true:undefined}>
        <button type="button" onClick={closeRunner}>← Trang chủ</button>
        <div><strong>{item.title}</strong><span>{identity ? `${identity.student_name} · Lớp ${identity.class_code}` : 'Chưa bắt đầu'}</span></div>
        <div className={`bes-weekly-timer ${timeAllowed ? 'is-ready' : ''}`}><small>THỜI GIAN HOẠT ĐỘNG</small><strong>{formatDuration(displaySeconds)}</strong><span>{earlyAllowed?'Được phép nộp sớm':remainingSeconds ? `Còn ${formatDuration(displayRemaining)} để được nộp` : 'Đã đủ điều kiện xác nhận'}</span></div>
        <nav aria-label="Điều khiển bài tập">
          <button type="button" onClick={() => setFontScale((value) => Math.max(.8, +(value - .1).toFixed(1)))} aria-label="Giảm cỡ chữ">A−</button>
          <button type="button" onClick={() => setFontScale((value) => Math.min(1.5, +(value + .1).toFixed(1)))} aria-label="Tăng cỡ chữ">A+</button>
          <button type="button" onClick={toggleFullscreen} aria-label="Toàn màn hình" title="Toàn màn hình"><Maximize size={18}/></button>
          <button type="button" onClick={reset}><RotateCcw size={16}/>Làm lại</button>
          <button className="bes-weekly-runner__close" type="button" onClick={closeRunner} aria-label="Đóng"><X size={20}/></button>
        </nav>
      </header>
      <main className="bes-weekly-runner__stage" inert={!identity?true:undefined}>
        {loading ? <div className="bes-weekly-runner__state"><span className="bes-weekly-spinner" />Đang tải bài luyện tập…</div> : null}
        {error ? <div className="bes-weekly-runner__state is-error"><strong>Không thể hoàn thành thao tác</strong><p>{error}</p>{url ? <button type="button" onClick={() => setError('')}>Đóng thông báo</button> : <button type="button" onClick={load}>Thử lại</button>}</div> : null}
        {!loading && url ? <iframe ref={iframeRef} src={url} title={item.title} sandbox="allow-scripts allow-forms allow-downloads" referrerPolicy="no-referrer" /> : null}
      </main>
      <footer inert={!identity?true:undefined} className={`bes-weekly-completion-bar ${submitted ? 'is-completed' : ''} ${proofUrl ? 'has-proof' : ''}`}>
        <div className="bes-weekly-completion-copy"><strong>{submitted ? '✓ Đã gửi cho TTCM' : proofUrl ? 'Ảnh xác nhận đã sẵn sàng' : !timeAllowed ? 'Chưa thể nộp bài' : earlyAllowed ? 'Được phép nộp sớm' : 'Đã đủ 20 phút'}</strong><span>{storageWarning||notice || (!timeAllowed ? 'Tiếp tục làm bài. Đồng hồ chỉ tăng khi cửa sổ bài tập đang hiển thị.' : 'Bấm xác nhận để hệ thống tạo ảnh hoàn thành.')}</span></div>
        {proofUrl ? <button className="bes-weekly-proof-preview" type="button" onClick={() => window.open(proofUrl, '_blank', 'noopener,noreferrer')}><img src={proofUrl} alt="Ảnh xác nhận hoàn thành" /><span>Xem ảnh xác nhận</span></button> : null}
        <div className="bes-weekly-submit-actions">
          {daily&&identity&&!submitted&&<div className="wse-viewing-progress" aria-live="polite"><span>Đã theo dõi {viewed.length}/10</span><progress max={10} value={viewed.length}/></div>}
          {daily&&identity&&!submitted&&!proofUrl&&<button type="button" className="is-secondary" disabled={!canViewConfirm||generatingProof||sending} onClick={()=>confirmCompletion('viewing')}>Xác nhận đã theo dõi</button>}
          {daily&&identity&&!submitted&&!timeAllowed&&sessionToken&&<button type="button" className="is-secondary wse-early-toggle" onClick={()=>{setEarlyOpen(v=>!v);setEarlyMessage('');setEarlyPassword('');}}>Nộp sớm</button>}
          {!proofUrl && !submitted ? <button type="button" disabled={!canConfirm || generatingProof || sending} onClick={()=>confirmCompletion('score')}>{generatingProof ? 'Đang tạo ảnh…' : !timeAllowed ? `Còn ${formatDuration(displayRemaining)}` : earlyAllowed ? 'Nộp bài ngay' : item.result_mode === 'scored' && !reportedComplete ? 'Hoàn thành tất cả câu hỏi trước' : 'Xác nhận đã hoàn thành'}</button> : null}
          {proofUrl && !submitted ? <><button className="is-secondary" type="button" disabled={generatingProof || sending} onClick={()=>confirmCompletion(proofMode.current)}>Tạo lại ảnh</button><button type="button" disabled={sending} onClick={()=>sendToTtcm()}>{sending ? 'Đang gửi…' : 'Gửi cho TTCM'}</button></> : null}
          {submitted ? <button type="button" disabled>✓ Đã gửi thành công</button> : null}
        </div>
      </footer>
      {earlyOpen&&!timeAllowed&&identity&&!submitted&&<div className="wse-early-overlay" role="presentation"><form className="wse-early-form" role="dialog" aria-modal="true" aria-label="Nộp sớm" onSubmit={unlockEarly}><h3>Nộp bài sớm</h3><p>Nhập mật khẩu do giáo viên cung cấp.</p><label>Mật khẩu<input type="password" autoFocus autoComplete="off" maxLength={128} required value={earlyPassword} onChange={e=>setEarlyPassword(e.target.value)}/></label>{earlyMessage&&<p role="alert">{earlyMessage}</p>}<div><button type="button" disabled={earlyBusy} onClick={()=>{setEarlyOpen(false);setEarlyPassword('');}}>Hủy</button><button type="submit" disabled={earlyBusy||!earlyPassword}>{earlyBusy?'Đang xác nhận…':'Xác nhận'}</button></div></form></div>}
      {!identity ? <StudentIdentityGate item={item} initialIdentity={daily?null:initialProgress.identity} onConfirm={confirmIdentity} onClose={closeRunner} /> : null}
    </div>, document.body,
  );
}

function ManagerDialog({ currentUser, onClose, onChanged }) {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(defaultForm);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [gradeFilter, setGradeFilter] = useState('all');

  const refresh = useCallback(async () => {
    setLoading(true);
    setMessage('');
    try { setItems(await listManagedWeeklyPractices()); }
    catch (error) { setMessage(errorText(error)); }
    finally { setLoading(false); }
  }, []);

  useEffect(() => { refresh(); }, [refresh]);

  useEffect(() => {
    const handleRefresh = () => refresh();
    window.addEventListener('bes-weekly-manager-refresh', handleRefresh);
    return () => window.removeEventListener('bes-weekly-manager-refresh', handleRefresh);
  }, [refresh]);

  const gradeCounts = useMemo(() => items.reduce((counts, item) => {
    const grade = inferManagerGrade(item);
    if (grade && Object.prototype.hasOwnProperty.call(counts, grade)) counts[grade] += 1;
    else counts.unclassified += 1;
    return counts;
  }, { all: items.length, 10: 0, 11: 0, 12: 0, unclassified: 0 }), [items]);

  const visibleItems = useMemo(() => gradeFilter === 'all'
    ? items
    : items.filter((item) => inferManagerGrade(item) === gradeFilter), [items, gradeFilter]);

  const submit = async (event) => {
    event.preventDefault();
    setSaving(true);
    setMessage('');
    try {
      await createWeeklyPractice({ form: { ...defaultForm(), title: form.title }, file, currentUser });
      setForm(defaultForm());
      setFile(null);
      const input = document.getElementById('bes-weekly-html-file');
      if (input) input.value = '';
      await refresh();
      await onChanged?.();
      setMessage('Đã tải lên và công bố bài luyện tập. Học sinh bắt buộc khai báo tên, lớp và làm tối thiểu 20 phút trước khi nộp.');
    } catch (error) { setMessage(errorText(error)); }
    finally { setSaving(false); }
  };

  const changeStatus = async (item, status) => {
    setMessage('');
    try {
      await updateWeeklyPracticeStatus(item, status);
      await refresh();
      await onChanged?.();
    } catch (error) { setMessage(errorText(error)); }
  };

  const remove = async (item) => {
    if (!window.confirm(`Xóa vĩnh viễn “${item.title}” và file HTML đi kèm?`)) return;
    setMessage('');
    try {
      await deleteWeeklyPractice(item);
      await refresh();
      await onChanged?.();
    } catch (error) { setMessage(errorText(error)); }
  };

  return createPortal(
    <div className="bes-weekly-modal-backdrop">
      <section className="bes-weekly-manager bes-weekly-manager--simple" role="dialog" aria-modal="true" aria-label="Quản lý bài luyện tập theo tuần">
        <header><div><span className="bes-weekly-kicker">QUẢN TRỊ NỘI DUNG</span><h2>Bài luyện tập theo tuần</h2><p>Tải file HTML; hệ thống tự áp dụng khai báo học sinh, thời gian hoạt động, ngưỡng nộp 20 phút, ảnh xác nhận và gửi kết quả cho TTCM.</p></div><button className="bes-weekly-close" type="button" onClick={onClose}>×</button></header>
        {message ? <div className="bes-weekly-manager__message">{message}</div> : null}
        <div className="bes-weekly-manager__grid">
          <form onSubmit={submit} className="bes-weekly-form bes-weekly-form--simple">
            <h3>Tải bài HTML mới</h3>
            <label>Tên bài<input required value={form.title} onChange={(event) => setForm({ ...form, title: event.target.value })} placeholder="Ví dụ: Tiếng Anh 10 – Unit 1" /></label>
            <label className="bes-weekly-file">File HTML<input id="bes-weekly-html-file" required type="file" accept=".html,.htm,text/html" onChange={(event) => setFile(event.target.files?.[0] || null)} /><span>{file ? `${file.name} · ${formatBytes(file.size)}` : `File tự chứa, tối đa ${formatBytes(WEEKLY_PRACTICE_MAX_BYTES)}`}</span></label>
            <div className="bes-weekly-simple-note"><strong>Tự động thiết lập</strong><span>Bắt buộc họ tên · Chọn lớp 10.1–10.12, 11.1–11.6, 12.1–12.9 · Không nộp trước 20 phút · Tạo ảnh xác nhận · Gửi TTCM</span></div>
            <button className="bes-weekly-primary" disabled={saving} type="submit">{saving ? 'Đang tải lên…' : 'Tải lên và công bố'}</button>
          </form>
          <section className="bes-weekly-manage-list"><h3>Các bài đã tạo</h3><div className="bes-weekly-grade-filter bes-weekly-grade-filter--native" data-native-grade-filter="true"><div className="bes-weekly-grade-filter__heading"><strong>Phân loại theo khối</strong><small>Chọn khối để tra cứu nhanh các bài đã tạo.</small></div><div className="bes-weekly-grade-filter__buttons">{['all', '10', '11', '12'].map((grade) => <button key={grade} type="button" data-grade-filter={grade} className={gradeFilter === grade ? 'is-active' : ''} aria-pressed={gradeFilter === grade} disabled={grade !== 'all' && gradeCounts[grade] === 0} onClick={() => setGradeFilter(grade)}><span>{grade === 'all' ? 'Tất cả' : 'Khối ' + grade}</span><b>{gradeCounts[grade]}</b></button>)}</div>{gradeCounts.unclassified > 0 ? <small className="bes-weekly-grade-filter__warning">{gradeCounts.unclassified} bài chưa có phân loại khối rõ ràng. Có thể chọn các bài này và chuyển khối bằng thanh cài đặt nhanh bên dưới.</small> : null}</div>{loading ? <p>Đang tải…</p> : null}{!loading && !visibleItems.length ? <p>{gradeFilter === 'all' ? 'Chưa có bài nào.' : 'Chưa có bài thuộc Khối ' + gradeFilter + '.'}</p> : null}{visibleItems.map((practice) => <article key={practice.id} data-practice-id={practice.id}><div><StatusPill item={practice} /><strong>{practice.title}</strong><span>{formatBytes(practice.file_size)} · Tối thiểu 20 phút · {formatDate(practice.created_at)}</span></div><nav>{practice.status !== 'published' ? <button type="button" onClick={() => changeStatus(practice, 'published')}>Công bố</button> : <button type="button" onClick={() => changeStatus(practice, 'draft')}>Ẩn</button>}<button type="button" onClick={() => changeStatus(practice, 'maintenance')}>Bảo trì</button><button className="is-danger" type="button" onClick={() => remove(practice)}>Xóa</button></nav></article>)}</section>
        </div>
      </section>
    </div>, document.body,
  );
}

export default function GlobalWeeklyPracticeBridge({ route = 'home', language = 'vi', currentUser }) {
  const [host, setHost] = useState(null);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [expanded, setExpanded] = useState(false);
  const [runner, setRunner] = useState(null);
  const [managerOpen, setManagerOpen] = useState(false);
  const [, forceProgress] = useState(0);
  const canManage = isDepartmentLeaderRole(currentUser?.role);

  useEffect(() => {
    if (route !== 'home') {
      setHost(null);
      return undefined;
    }
    let frame = 0;
    const attach = () => {
      cancelAnimationFrame(frame);
      frame = requestAnimationFrame(() => setHost(ensureHost()));
    };
    attach();
    const observer = new MutationObserver(attach);
    observer.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('resize', attach, { passive: true });
    return () => {
      cancelAnimationFrame(frame);
      observer.disconnect();
      window.removeEventListener('resize', attach);
      document.getElementById(HOST_ID)?.remove();
    };
  }, [route]);

  const refresh = useCallback(async () => {
    if (route !== 'home') return;
    setLoading(true);
    setError('');
    try { setItems(await listPublicWeeklyPractices()); }
    catch (loadError) {
      setItems([]);
      setError(errorText(loadError));
    } finally { setLoading(false); }
  }, [route]);

  useEffect(() => { refresh(); }, [refresh]);

  const ordered = useMemo(() => [...items].sort((a, b) => {
    const rank = (practice) => ({ open: 0, upcoming: 1, closed: 2 }[getWeeklyPracticeAvailability(practice).state] ?? 3);
    return rank(a) - rank(b) || Number(b.is_featured) - Number(a.is_featured) || new Date(b.opens_at || 0) - new Date(a.opens_at || 0);
  }), [items]);
  const featured = ordered[0] || null;

  const start = (practice) => {
    const availability = getWeeklyPracticeAvailability(practice);
    if (!availability.canOpen) return;
    setRunner(practice);
  };

  if (route !== 'home' || !host) return null;
  const content = (
    <div className="bes-weekly-section">
      <div className="bes-weekly-heading"><div><span className="bes-weekly-kicker">WEEKLY ENGLISH PRACTICE</span><h2>Bài luyện tập tiếng Anh theo tuần</h2><p>Khai báo họ tên và lớp, làm bài tối thiểu 20 phút, tạo ảnh xác nhận rồi gửi cho TTCM.</p></div>{canManage ? <button type="button" className="bes-weekly-manage-button" onClick={() => setManagerOpen(true)}>Quản lý bài tuần</button> : null}</div>
      {loading ? <div className="bes-weekly-empty"><span className="bes-weekly-spinner" />Đang tải bài tuần…</div> : null}
      {!loading && featured ? <article className="bes-weekly-featured"><div className="bes-weekly-featured__week"><span>BÀI MỚI</span><StatusPill item={featured} /></div><div className="bes-weekly-featured__content"><span className="bes-weekly-category">HTML INTERACTIVE</span><h3>{featured.title}</h3><p>Học sinh chọn lớp trong danh sách, hệ thống tính thời gian hoạt động và chỉ mở nút xác nhận sau đủ 20 phút.</p><PracticeMeta item={featured} language={language} /></div><div className="bes-weekly-featured__action">{readWeeklyPracticeProgress(featured.id)?.submitted ? <span className="bes-weekly-complete">✓ Đã gửi cho TTCM</span> : null}<button className="bes-weekly-primary" type="button" disabled={!getWeeklyPracticeAvailability(featured).canOpen} onClick={() => start(featured)}>{readWeeklyPracticeProgress(featured.id)?.identity ? 'Mở lại bài luyện tập' : 'Bắt đầu luyện tập'}</button><span>Không cần tài khoản học sinh</span></div></article> : null}
      {!loading && !featured ? <div className="bes-weekly-empty"><strong>Bài tuần đang được chuẩn bị</strong><p>{canManage ? error || 'Nhấn “Quản lý bài tuần” để tải file HTML đầu tiên.' : 'Vui lòng quay lại sau để xem bài luyện tập mới.'}</p></div> : null}
      {ordered.length > 1 ? <><button className="bes-weekly-show-all" type="button" onClick={() => setExpanded((value) => !value)}>{expanded ? 'Thu gọn danh sách' : `Xem tất cả bài luyện tập (${ordered.length})`}</button>{expanded ? <div className="bes-weekly-list">{ordered.map((practice) => <article key={practice.id}><div><StatusPill item={practice} /><strong>{practice.title}</strong><PracticeMeta item={practice} language={language} /></div><button type="button" disabled={!getWeeklyPracticeAvailability(practice).canOpen} onClick={() => start(practice)}>{readWeeklyPracticeProgress(practice.id)?.submitted ? 'Xem lại' : readWeeklyPracticeProgress(practice.id)?.identity ? 'Tiếp tục' : 'Mở bài'}</button></article>)}</div> : null}</> : null}
      {error && featured && canManage ? <div className="bes-weekly-inline-error">{error}</div> : null}
    </div>
  );

  return <>{createPortal(content, host)}{runner ? <PracticeRunner item={runner} onClose={() => setRunner(null)} onProgressChanged={() => forceProgress((value) => value + 1)} /> : null}{managerOpen ? <ManagerDialog currentUser={currentUser} onClose={() => setManagerOpen(false)} onChanged={refresh} /> : null}</>;
}
