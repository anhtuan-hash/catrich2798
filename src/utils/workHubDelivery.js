import { getRuntimeClient, subscribeTable } from '../services/runtime/core.js';
import { getAccessToken } from './resourceLibrary.js';

// Files added during practice stay in the isolated document's memory.
const simulationFiles=new Map();
const SIMULATED_FILES_MAX=150*1024*1024;
export const WORK_HUB_DELIVERY_EVENT = 'bes-work-hub-delivery-updated';
export const WORK_HUB_BUCKET = 'work-hub-submissions';
export const WORK_HUB_DRIVE_PROVIDER = 'google-drive';
export const WORK_HUB_MAX_FILE_BYTES = 50 * 1024 * 1024;
export const WORK_HUB_MAX_ATTACHMENTS = 10;
export const WORK_HUB_ALLOWED_EXTENSIONS = Object.freeze([
  'pdf', 'doc', 'docx', 'xls', 'xlsx', 'csv', 'ppt', 'pptx', 'txt', 'rtf',
  'odt', 'ods', 'odp',
  'jpg', 'jpeg', 'png', 'webp', 'gif', 'svg',
  'zip', 'rar', '7z', 'tar', 'gz', 'tgz', 'bz2', 'xz',
  'mp3', 'wav', 'ogg', 'm4a',
  'mp4', 'webm', 'mov',
]);
export const WORK_HUB_ATTACHMENT_ACCEPT = WORK_HUB_ALLOWED_EXTENSIONS.map((extension) => `.${extension}`).join(',');

const NOTIFICATION_CACHE_MAX_AGE = 30 * 60 * 1000;
const SIGNED_URL_CACHE_MAX_AGE = 50 * 60 * 1000;
const notificationCache = new Map();
const notificationPromises = new Map();
const signedUrlCache = new Map();

const ALLOWED_EXTENSIONS = new Set(WORK_HUB_ALLOWED_EXTENSIONS);

function cleanText(value) {
  return String(value || '').trim();
}

function fileExtension(name) {
  const normalized = cleanText(name).toLowerCase();
  const index = normalized.lastIndexOf('.');
  return index >= 0 ? normalized.slice(index + 1) : '';
}

function safeFileName(name) {
  const ext = fileExtension(name);
  const base = cleanText(name)
    .replace(/\.[^.]+$/, '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-zA-Z0-9_-]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, 80) || 'submission';
  return ext ? `${base}.${ext}` : base;
}

function isDriveFileId(value) {
  const raw = cleanText(value);
  return raw.length >= 10 && !raw.includes('/') && /^[A-Za-z0-9_-]+$/.test(raw);
}

function driveFileId(attachment = {}) {
  return cleanText(attachment.drive_file_id || attachment.fileId || (
    attachment.provider === WORK_HUB_DRIVE_PROVIDER || attachment.bucket === WORK_HUB_DRIVE_PROVIDER
      ? attachment.path
      : ''
  ));
}

function isDriveAttachment(attachment = {}) {
  const fileId = driveFileId(attachment);
  return Boolean(fileId && isDriveFileId(fileId));
}

function signedUrlCacheKey(bucket, path) {
  return `${bucket}:${path}`;
}

function attachmentCacheKey(attachment = {}) {
  if (isDriveAttachment(attachment)) return signedUrlCacheKey(WORK_HUB_DRIVE_PROVIDER, driveFileId(attachment));
  return signedUrlCacheKey(attachment.bucket || WORK_HUB_BUCKET, attachment.path || '');
}

function invalidateSignedUrl(bucket, path) {
  if (!path) return;
  signedUrlCache.delete(signedUrlCacheKey(bucket || WORK_HUB_BUCKET, path));
}

async function authenticatedJson(url, options = {}) {
  const token = await getAccessToken();
  if (!token) throw new Error('Phiên đăng nhập đã hết hạn. Hãy đăng nhập lại.');
  const response = await fetch(url, {
    ...options,
    headers: {
      Authorization: `Bearer ${token}`,
      ...(options.body && !(options.body instanceof Blob) && !(options.body instanceof File)
        ? { 'Content-Type': 'application/json' }
        : {}),
      ...(options.headers || {}),
    },
  });
  let data = {};
  try { data = await response.json(); } catch { /* keep fallback */ }
  if (!response.ok) throw new Error(data.error || 'Không thể kết nối kho tệp Google Drive.');
  return data;
}

export function validateWorkHubFile(file) {
  if (!file) return { ok: false, message: 'Vui lòng chọn một tệp để tải lên.' };
  if (Number(file.size || 0) <= 0) return { ok: false, message: 'Tệp đã chọn không có dữ liệu.' };
  if (Number(file.size || 0) > WORK_HUB_MAX_FILE_BYTES) {
    return { ok: false, message: 'Tệp vượt quá giới hạn 50 MB.' };
  }
  const ext = fileExtension(file.name);
  if (!ext || !ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, message: 'Định dạng tệp chưa được hỗ trợ.' };
  }
  return { ok: true };
}

export function validateWorkHubFiles(files = [], { maxFiles = WORK_HUB_MAX_ATTACHMENTS } = {}) {
  const list = Array.from(files || []).filter(Boolean);
  if (list.length > maxFiles) {
    return { ok: false, message: `Mỗi nội dung chỉ được đính kèm tối đa ${maxFiles} tệp.` };
  }
  for (const file of list) {
    const validation = validateWorkHubFile(file);
    if (!validation.ok) {
      return { ok: false, message: `${file?.name || 'Tệp đã chọn'}: ${validation.message}` };
    }
  }
  return { ok: true };
}

export async function uploadWorkHubSubmissionFile({ file, itemId, userId }) {
  const validation = validateWorkHubFile(file);
  if (!validation.ok) return validation;
  if (!itemId || !userId) return { ok: false, message: 'Thiếu thông tin công việc hoặc người nộp.' };
  const bytes=[...simulationFiles.values()].reduce((sum,f)=>sum+f.size,0);
  if(bytes+file.size>SIMULATED_FILES_MAX)return {ok:false,message:'Bộ nhớ tệp mô phỏng đã đạt giới hạn 150 MB.'};
  const path=crypto.randomUUID();simulationFiles.set(path,file);
  return {ok:true,attachment:{provider:'sandbox-local',path,item_id:itemId,name:file.name,mime:file.type||'application/octet-stream',size:file.size,uploaded_at:new Date().toISOString(),uploaded_by:userId}};
}
export async function uploadWorkHubSubmissionFiles({ files = [], itemId, userId }) {
  const list = Array.from(files || []).filter(Boolean);
  const validation = validateWorkHubFiles(list);
  if (!validation.ok) return { ...validation, attachments: [] };
  if (!list.length) return { ok: true, attachments: [] };

  const attachments = [];
  for (const file of list) {
    const result = await uploadWorkHubSubmissionFile({ file, itemId, userId });
    if (!result.ok || !result.attachment) {
      if (attachments.length) await removeWorkHubSubmissionFiles(attachments).catch(() => {});
      return {
        ok: false,
        attachments: [],
        message: `${file?.name || 'Tệp'}: ${result.message || 'Không thể tải tệp lên Google Drive.'}`,
      };
    }
    attachments.push(result.attachment);
  }
  return { ok: true, attachments };
}

export async function removeWorkHubSubmissionFile(attachment) {
  if(attachment?.provider==='sandbox-local')simulationFiles.delete(attachment.path);
  return {ok:true};
}
export async function removeWorkHubSubmissionFiles(attachments=[]){
  for(const attachment of attachments||[])await removeWorkHubSubmissionFile(attachment);
  return {ok:true,removed:attachments.length};
}

export async function createWorkHubAttachmentUrl(){return '';}

export function getWorkHubAttachmentExtension(attachment = {}) {
  return fileExtension(attachment.name || attachment.fileName || attachment.path || '');
}

export async function fetchWorkHubAttachmentBlob(attachment){
  const file=attachment?.provider==='sandbox-local'?simulationFiles.get(attachment.path):null;
  if(!file)throw new Error('Tệp gốc chỉ có thông tin danh mục trong Sandbox. Bạn có thể thêm và xem tệp thực hành mới.');
  return file;
}

export async function downloadWorkHubAttachment(attachment, { itemId = '', fileName = '' } = {}) {
  try {
    const blob = await fetchWorkHubAttachmentBlob(attachment, { itemId, disposition: 'attachment' });
    const objectUrl = URL.createObjectURL(blob);
    const anchor = document.createElement('a');
    anchor.href = objectUrl;
    anchor.download = fileName || attachment?.name || 'tai-lieu';
    anchor.style.display = 'none';
    document.body.appendChild(anchor);
    anchor.click();
    anchor.remove();
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 1500);
    return { ok: true };
  } catch (error) {
    return { ok: false, message: error?.message || 'Không thể tải tệp về máy.' };
  }
}

export async function createWorkHubAttachmentEditUrl(){return {ok:false,message:'Chỉnh sửa trực tiếp Google Drive không nằm trong môi trường mô phỏng.'};}
export async function replaceSandboxAttachment(attachment,file){
  if(attachment?.provider!=='sandbox-local'||!simulationFiles.has(attachment.path))return {ok:false,message:'Chỉ có thể chỉnh sửa bản tệp đã tải vào phiên mô phỏng.'};
  const old=simulationFiles.get(attachment.path);
  const validation=validateWorkHubFile(file);
  if(!validation.ok)return validation;
  if(fileExtension(file.name)!==fileExtension(old.name))return {ok:false,message:'Tệp thay thế phải cùng định dạng.'};
  const bytes=[...simulationFiles.values()].reduce((sum,f)=>sum+f.size,0)-old.size+file.size;
  if(bytes>SIMULATED_FILES_MAX)return {ok:false,message:'Bộ nhớ tệp mô phỏng đã đạt giới hạn 150 MB.'};
  simulationFiles.set(attachment.path,new File([file],old.name,{type:file.type||old.type}));
  return {ok:true,simulated:true};
}

export async function resolveWorkHubCommentAttachments(comments = []) {
  return Promise.all((comments || []).map(async (comment) => {
    const attachments = Array.isArray(comment.attachments) ? comment.attachments : [];
    const resolved = await Promise.all(attachments.map(async (attachment) => ({
      ...attachment,
      signed_url: await createWorkHubAttachmentUrl(attachment),
    })));
    return { ...comment, attachments: resolved };
  }));
}

export async function listWorkHubNotifications(userId, limit = 30, { force = false } = {}) {
  const client = getRuntimeClient();
  if (!client || !userId) return [];
  const key = String(userId);
  const safeLimit = Math.max(1, Math.min(30, Number(limit) || 30));
  const cached = notificationCache.get(key);
  if (!force && cached && cached.limit >= safeLimit && Date.now() - cached.storedAt < NOTIFICATION_CACHE_MAX_AGE) {
    return cached.items.slice(0, safeLimit);
  }
  if (!force && notificationPromises.has(key)) {
    const items = await notificationPromises.get(key);
    return items.slice(0, safeLimit);
  }

  const task = (async () => {
    const { data, error } = await client
      .from('work_hub_notifications')
      .select('id,user_id,item_id,notification_type,title,body,read_at,created_at')
      .eq('user_id', userId)
      .is('read_at', null)
      .order('created_at', { ascending: false })
      .limit(safeLimit);
    if (error) return cached?.items || [];
    const items = data || [];
    notificationCache.set(key, { items, limit: safeLimit, storedAt: Date.now() });
    return items;
  })();
  notificationPromises.set(key, task);
  try { return (await task).slice(0, safeLimit); }
  finally { notificationPromises.delete(key); }
}

function updateNotificationCache(payload) {
  const row = payload?.new && Object.keys(payload.new).length ? payload.new : payload?.old;
  const userId = row?.user_id ? String(row.user_id) : '';
  if (!userId || !notificationCache.has(userId) || !row?.id) return;
  const cached = notificationCache.get(userId);
  const remove = payload?.eventType === 'DELETE' || Boolean(row.read_at);
  const items = remove
    ? cached.items.filter((item) => item.id !== row.id)
    : [row, ...cached.items.filter((item) => item.id !== row.id)]
      .sort((a, b) => new Date(b.created_at || 0) - new Date(a.created_at || 0))
      .slice(0, cached.limit);
  notificationCache.set(userId, { ...cached, items, storedAt: Date.now() });
}

export async function markWorkHubNotificationRead(notificationId) {
  const client = getRuntimeClient();
  if (!client || notificationId === undefined || notificationId === null) return { ok: false };
  const { error } = await client
    .from('work_hub_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('id', notificationId);
  if (error) return { ok: false, message: error.message };
  notificationCache.forEach((cached, userId) => {
    notificationCache.set(userId, { ...cached, items: cached.items.filter((item) => item.id !== notificationId), storedAt: Date.now() });
  });
  return { ok: true };
}

export async function markAllWorkHubNotificationsRead(userId) {
  const client = getRuntimeClient();
  if (!client || !userId) return { ok: false };
  const { error } = await client
    .from('work_hub_notifications')
    .update({ read_at: new Date().toISOString() })
    .eq('user_id', userId)
    .is('read_at', null);
  if (error) return { ok: false, message: error.message };
  notificationCache.set(String(userId), { items: [], limit: 30, storedAt: Date.now() });
  return { ok: true };
}

export function subscribeWorkHubNotifications(userId, onChange) {
  if (!userId) return () => {};
  return subscribeTable({
    key: `work-hub-notifications-${userId}`,
    table: 'work_hub_notifications',
    filter: `user_id=eq.${userId}`,
    onChange: (payload) => {
      updateNotificationCache(payload);
      onChange?.(payload);
    },
  });
}

export function rememberWorkHubItem(itemId) {
  if (!itemId || typeof window === 'undefined') return;
  try { window.sessionStorage.setItem('bes-work-hub-open-item', String(itemId)); } catch { /* optional */ }
}

export function consumeRememberedWorkHubItem() {
  if (typeof window === 'undefined') return '';
  try {
    const itemId = window.sessionStorage.getItem('bes-work-hub-open-item') || '';
    if (itemId) window.sessionStorage.removeItem('bes-work-hub-open-item');
    return itemId;
  } catch {
    return '';
  }
}

export function formatWorkHubFileSize(bytes) {
  const value = Number(bytes || 0);
  if (!value) return '0 KB';
  if (value < 1024 * 1024) return `${Math.max(1, Math.round(value / 1024))} KB`;
  return `${(value / (1024 * 1024)).toFixed(value >= 10 * 1024 * 1024 ? 0 : 1)} MB`;
}
