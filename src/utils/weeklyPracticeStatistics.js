import { invalidateSupabaseReadCacheForTable, isSupabaseConfigured, supabase } from './supabase.js';
import { WEEKLY_PRACTICE_PROOF_BUCKET } from './weeklyPractice.js';

const PAGE_SIZE = 1000;
const MAX_COMPACT_ROWS = 5000;
const EVENT_COLUMNS = 'id,practice_id,event_type,device_id,created_at';
const RESULT_COLUMNS = 'id,practice_id,device_id,student_name,class_code,student_code,score,max_score,correct_count,question_count,duration_seconds,proof_path,created_at,metadata';

function requireClient() {
  if (!isSupabaseConfigured || !supabase) throw new Error('Supabase chưa được cấu hình cho website Brian.');
  return supabase;
}

function text(value) {
  return String(value ?? '').replace(/\s+/g, ' ').trim();
}

function dateValue(value) {
  const timestamp = new Date(value || 0).getTime();
  return Number.isFinite(timestamp) ? timestamp : 0;
}

function localDateKey(value) {
  const date = new Date(value || 0);
  if (Number.isNaN(date.getTime())) return '';
  const parts = new Intl.DateTimeFormat('en-CA', {
    year: 'numeric', month: '2-digit', day: '2-digit',
  }).formatToParts(date);
  const map = Object.fromEntries(parts.map((part) => [part.type, part.value]));
  return `${map.year}-${map.month}-${map.day}`;
}

function missingStatisticsRpc(error) {
  const code = String(error?.code || '').toUpperCase();
  const message = String(error?.message || error || '').toLowerCase();
  return code === 'PGRST202' || code === '42883'
    || message.includes('bes_weekly_practice_statistics_v2')
      && (message.includes('not find') || message.includes('does not exist') || message.includes('schema cache'));
}

function normalizeRpcPayload(value) {
  const payload = value && typeof value === 'object' && !Array.isArray(value) ? value : {};
  return {
    events: Array.isArray(payload.events) ? payload.events : [],
    results: Array.isArray(payload.results) ? payload.results : [],
    truncated: payload.truncated === true,
  };
}

async function readCompactFallback(table, columns, practiceId) {
  const client = requireClient();
  const rows = [];
  for (let from = 0; from < MAX_COMPACT_ROWS; from += PAGE_SIZE) {
    const { data, error } = await client
      .from(table)
      .select(columns)
      .eq('practice_id', practiceId)
      .order('created_at', { ascending: false })
      .range(from, Math.min(MAX_COMPACT_ROWS, from + PAGE_SIZE) - 1);
    if (error) throw error;
    rows.push(...(data || []));
    if (!data || data.length < PAGE_SIZE) break;
  }
  return rows;
}

function aggregateFallbackEvents(rows = []) {
  const groups = new Map();
  rows.forEach((row) => {
    const day = localDateKey(row.created_at);
    const key = `${row.event_type || 'open'}:${row.device_id || ''}:${day}`;
    const current = groups.get(key) || {
      event_type: row.event_type || 'open',
      device_id: row.device_id || '',
      created_at: day ? `${day}T00:00:00.000Z` : row.created_at,
      event_count: 0,
    };
    current.event_count += 1;
    groups.set(key, current);
  });
  return [...groups.values()];
}

export async function loadWeeklyPracticeStatistics(practiceId) {
  if (!practiceId) return { events: [], results: [], truncated: false };
  const client = requireClient();
  const { data, error } = await client.rpc('bes_weekly_practice_statistics_v2', {
    p_practice_id: practiceId,
    p_result_limit: MAX_COMPACT_ROWS,
  });
  if (!error) return normalizeRpcPayload(data);
  if (!missingStatisticsRpc(error)) throw error;

  const [events, results] = await Promise.all([
    readCompactFallback('weekly_practice_events', EVENT_COLUMNS, practiceId),
    readCompactFallback('weekly_practice_results', RESULT_COLUMNS, practiceId),
  ]);
  return {
    events: aggregateFallbackEvents(events),
    results,
    truncated: events.length >= MAX_COMPACT_ROWS || results.length >= MAX_COMPACT_ROWS,
  };
}

// Preserve teacher-supplied records without creating student events.
export async function loadWeeklyCsvResults(practiceId) {
  const client=requireClient(), rows=[];
  if(!practiceId)return {rows,truncated:false};
  for(let from=0;from<MAX_COMPACT_ROWS;from+=PAGE_SIZE){
    const {data,error}=await client.from('weekly_practice_csv_imports')
      .select('id,practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition,imported_at,import_metadata,statistics_publish_at')
       .eq('practice_id',practiceId).or('statistics_publish_at.is.null,statistics_publish_at.lte.'+new Date().toISOString()).order('submitted_at',{ascending:false}).order('id',{ascending:false})
      .range(from,Math.min(from+PAGE_SIZE,MAX_COMPACT_ROWS)-1);
    if(error)throw error;
    rows.push(...(data||[]));
    if(!data||data.length<PAGE_SIZE)break;
  }
  return {rows:rows.map(r=>({...r,id:'csv-'+r.id,archive_id:r.id,created_at:r.submitted_at,proof_path:'',metadata:r.import_metadata||{},correct_count:r.import_metadata?.correct_count??null,question_count:r.import_metadata?.question_count??null,source:'teacher_csv',future_at_import:!Number.isFinite(Date.parse(r.imported_at))||Date.parse(r.submitted_at)>Date.parse(r.imported_at)||Date.parse(r.submitted_at)>Date.now()})),truncated:rows.length>=MAX_COMPACT_ROWS};
}
export function mergeWeeklyCsvResults(direct, imported){
  const identity=r=>JSON.stringify([String(r.practice_id||''),String(r.student_name||'').trim().normalize('NFC').toLowerCase(),String(r.class_code||''),Date.parse(r.created_at)]);
  const existing=new Set(direct.map(identity));
  return [...direct,...imported.filter(r=>!existing.has(identity(r)))];
}
export function filterWeeklyPracticeStatistics(data, filters = {}) {
  const start = filters.start ? new Date(`${filters.start}T00:00:00`).getTime() : 0;
  const end = filters.end ? new Date(`${filters.end}T23:59:59.999`).getTime() : Number.POSITIVE_INFINITY;
  const classCode = text(filters.classCode);
  const insideRange = (row) => {
    const timestamp = dateValue(row?.created_at);
    return timestamp >= start && timestamp <= end;
  };
  return {
    events: (data?.events || []).filter(insideRange),
    results: (data?.results || []).filter((row) => insideRange(row) && (!classCode || row.class_code === classCode)),
    truncated: data?.truncated === true,
  };
}

function eventWeight(event) {
  const value = Number(event?.event_count || 1);
  return Number.isFinite(value) && value > 0 ? value : 1;
}

export function summarizeWeeklyPracticeStatistics(data) {
  const events = data?.events || [];
  const results = data?.results || [];
  const opens = events.filter((event) => event.event_type === 'open');
  const errors = events.filter((event) => event.event_type === 'error');
  const openedDevices = new Set(opens.map((event) => text(event.device_id)).filter(Boolean));
  const submittedDevices = new Set(results.map((result) => text(result.device_id)).filter(Boolean));
  const completionRate = openedDevices.size
    ? Math.min(100, (submittedDevices.size / openedDevices.size) * 100)
    : 0;
  const durationTotal = results.reduce((sum, row) => sum + Math.max(0, Number(row.duration_seconds || 0)), 0);
  const classCount = new Set(results.map((row) => text(row.class_code)).filter(Boolean)).size;

  return {
    openEventCount: opens.reduce((sum, event) => sum + eventWeight(event), 0),
    openedStudentEstimate: openedDevices.size,
    submittedCount: results.length,
    uniqueSubmittedDevices: submittedDevices.size,
    completionRate,
    averageDurationSeconds: results.length ? Math.round(durationTotal / results.length) : 0,
    classCount,
    errorCount: errors.reduce((sum, event) => sum + eventWeight(event), 0),
    truncated: data?.truncated === true,
  };
}

export function groupWeeklyPracticeEventsByDay(data) {
  const groups = new Map();
  (data?.events || []).forEach((event) => {
    if (event.event_type !== 'open') return;
    const key = localDateKey(event.created_at);
    if (!key) return;
    const group = groups.get(key) || { date: key, openEvents: 0, openedDevices: new Set(), submissions: 0, classes: new Set() };
    group.openEvents += eventWeight(event);
    if (event.device_id) group.openedDevices.add(event.device_id);
    groups.set(key, group);
  });
  (data?.results || []).forEach((result) => {
    const key = localDateKey(result.created_at);
    if (!key) return;
    const group = groups.get(key) || { date: key, openEvents: 0, openedDevices: new Set(), submissions: 0, classes: new Set() };
    group.submissions += 1;
    if(result.score!=null&&Number(result.max_score)>0)group.scoredCount=(group.scoredCount||0)+1;
    if (result.class_code) group.classes.add(result.class_code);
    groups.set(key, group);
  });
  return [...groups.values()].map((group) => ({
    date: group.date,
    openEvents: group.openEvents,
    openedStudentEstimate: group.openedDevices.size,
    submissions: group.submissions,
    scoredCount:group.scoredCount||0,
    classCount: group.classes.size,
    completionRate: group.openedDevices.size ? Math.min(100, (group.submissions / group.openedDevices.size) * 100) : 0,
  })).sort((a, b) => b.date.localeCompare(a.date));
}

export async function createWeeklyPracticeProofUrl(path) {
  const cleanPath = text(path);
  if (!cleanPath) throw new Error('Bài nộp chưa có ảnh xác nhận.');
  const client = requireClient();
  const { data, error } = await client.storage
    .from(WEEKLY_PRACTICE_PROOF_BUCKET)
    .createSignedUrl(cleanPath, 120);
  if (error) throw error;
  if (!data?.signedUrl) throw new Error('Không thể mở ảnh xác nhận.');
  return data.signedUrl;
}

export async function clearWeeklyPracticeStatistics(practiceId) {
  const client = requireClient();
  const { data: resultRows, error: resultReadError } = await client
    .from('weekly_practice_results')
    .select('proof_path')
    .eq('practice_id', practiceId);
  if (resultReadError) throw resultReadError;
  const proofPaths = (resultRows || []).map((row) => text(row.proof_path)).filter(Boolean);
  if (proofPaths.length) {
    const { error: removeError } = await client.storage.from(WEEKLY_PRACTICE_PROOF_BUCKET).remove(proofPaths);
    if (removeError) throw removeError;
  }
  const [resultsDelete, eventsDelete] = await Promise.all([
    client.from('weekly_practice_results').delete().eq('practice_id', practiceId),
    client.from('weekly_practice_events').delete().eq('practice_id', practiceId),
  ]);
  if (resultsDelete.error) throw resultsDelete.error;
  if (eventsDelete.error) throw eventsDelete.error;
  invalidateSupabaseReadCacheForTable('weekly_practice_results');
  invalidateSupabaseReadCacheForTable('weekly_practice_events');
}

function csvCell(value) {
  const normalized = value === null || value === undefined ? '' : String(value);
  return `"${normalized.replace(/"/g, '""')}"`;
}

export function buildWeeklyPracticeResultsCsv(item, results, itemMap = null) {
  const headings = [
    'Bài luyện tập', 'Họ và tên', 'Lớp', 'Thời điểm mở bài đầu tiên', 'Thời điểm mở bài gần nhất', 'Số lượt mở bài', 'Thời gian nộp', 'Thời lượng (giây)',
    'Hình thức ghi nhận', 'Số hoạt động đã theo dõi', 'Điểm', 'Điểm tối đa', 'Số câu đúng', 'Tổng số câu', 'Số lần nộp bài', 'Mã minh chứng', 'Đường dẫn ảnh xác nhận', 'Mã bài tập', 'Năm học', 'Ngày công bố', 'Nguồn dữ liệu', 'Ngày nhập CSV', 'Trạng thái thời điểm nộp', 'Thời điểm đưa vào thống kê',
  ];
  const dataRows = (results || []).map((row) => {const lesson=itemMap?.get(row.practice_id)||item;return [
    lesson?.title || '',
    row.student_name || '',
    row.class_code || '',
    row.source==='teacher_csv'?row.metadata?.first_open_at??'':'',
    row.source==='teacher_csv'?row.metadata?.last_open_at??'':'',
    row.source==='teacher_csv'?row.metadata?.open_count??'':'',
    row.created_at || '',
    row.duration_seconds ?? '',
    row.source==='teacher_csv'?(row.recognition||'Ghi nhận CSV'):row.metadata?.recognition_mode==='viewing'?'Đã theo dõi':row.metadata?.partial_submission?'Nộp sớm chưa chấm':row.score!=null?'Có điểm':'Xác nhận',
    row.source==='teacher_csv'?row.metadata?.viewed_count??'':row.metadata?.viewed_activities?.length??'',
    row.score ?? '',
    row.max_score ?? '',
    row.correct_count ?? '',
    row.question_count ?? '',
    row.source==='teacher_csv'?row.metadata?.submission_count??'':'',
    row.source==='teacher_csv'?row.metadata?.evidence_code??'':row.metadata?.proofCode||'',
    row.source==='teacher_csv'?row.metadata?.evidence_reference??'':row.proof_path||'',
    lesson?.id || row.practice_id || '', lesson?.school_year || '', lesson?.opens_at || '', row.source==='teacher_csv'?'CSV · TTCM':'Nộp trực tiếp', row.imported_at||'', row.future_at_import?'Ngày nộp sau ngày nhập':'', row.statistics_publish_at||'',
  ];});
  return `\uFEFF${[headings, ...dataRows].map((row) => row.map(csvCell).join(',')).join('\r\n')}`;
}

export async function loadWeeklySubmissionScope(ids,filters={},offset=0,limit=50){
 const {data,error}=await requireClient().rpc('bes_weekly_submission_scope',{p_ids:ids,p_class:filters.classCode||'',p_start:filters.start||null,p_end:filters.end||null,p_offset:offset,p_limit:limit});
 if(error)throw error;if(!data?.summary||!Array.isArray(data.rows))throw Error('Không thể tải dữ liệu thống kê.');return data;
}


export async function clearWeeklySubmissionScope(ids,filters={},source='csv',token=null){
  if(!Array.isArray(ids)||!ids.length||ids.length>3000||!['csv','all'].includes(source))throw Error('Phạm vi xóa không hợp lệ.');
  const {data,error}=await requireClient().rpc('bes_weekly_clear_submission_scope',{
    p_ids:ids,p_class:filters.classCode||'',p_start:filters.start||null,p_end:filters.end||null,p_source:source,p_token:token
  });
  if(error)throw error;
  if(!data||!Number.isInteger(data.total)||!Number.isInteger(data.csv)||!Number.isInteger(data.direct)||data.total!==data.csv+data.direct||typeof data.token!=='string')throw Error('Không nhận được xác nhận xóa hợp lệ.');
  if(token!==null){
    invalidateSupabaseReadCacheForTable('weekly_practice_csv_imports');
    invalidateSupabaseReadCacheForTable('weekly_practice_results');
  }
  return data;
}
