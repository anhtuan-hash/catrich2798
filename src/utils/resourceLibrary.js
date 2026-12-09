import { mainSiteModulesDisabled } from '../data/mainSiteModulePolicy.js';
import { createResourceRefreshCoordinator } from './resourceRefreshCoordinator.js';
import { supabase, isSupabaseConfigured, invalidateSupabaseReadCacheForTable } from './supabase.js';
import { RESOURCE_CATEGORY_FALLBACK, normaliseResourceCategory } from '../features/resource-library/resourceCategories.js';

const KEY = 'bes-resource-library-v10-81';
export const RESOURCE_EVENT = 'bes-resource-library-updated';

const RESOURCE_LIST_COLUMNS = [
  'id',
  'title',
  'description',
  'category',
  'grade',
  'school_year',
  'unit_name',
  'cefr',
  'skills',
  'tags',
  'source',
  'copyright_status',
  'visibility',
  'allow_download',
  'status',
  'is_featured',
  'uploader_id',
  'uploader_name',
  'mime_type',
  'file_name',
  'file_size',
  'drive_file_id',
  'drive_web_view_link',
  'drive_download_link',
  'ai_summary',
  'ai_uses',
  'checksum',
  'version_number',
  'parent_resource_id',
  'created_at',
  'updated_at',
  'approved_at',
  'approved_by',
  'views',
  'downloads',
  'deleted_at',
].join(',');

let resourceSyncPromise = null;
let lastResourceSyncAt = 0;
const RESOURCE_SYNC_BURST_WINDOW_MS = 2000;
const scopedRefresh=createResourceRefreshCoordinator({ttl:RESOURCE_SYNC_BURST_WINDOW_MS});
let lastSessionToken=null;
if(mainSiteModulesDisabled && supabase) {
  supabase.auth.onAuthStateChange((event,session)=>{
    const token=session?.access_token||null;
    if(event==='SIGNED_OUT'||token!==lastSessionToken){scopedRefresh.invalidate();lastSessionToken=token;}
  });
}
export function invalidateResourceRefresh(){
  if(!mainSiteModulesDisabled)return;
  scopedRefresh.invalidate();
  invalidateSupabaseReadCacheForTable('resource_items');
  invalidateSupabaseReadCacheForTable('resource_category_overview');
}
export function seedSandboxResources(rows){applyCloudSnapshot((rows||[]).map(fromCloudRow));}
function applyCloudSnapshot(cloudItems){
  updateResourceLibrary(store=>{
    const driveIds=new Set(cloudItems.map(item=>item.driveFileId).filter(Boolean));
    const checksums=new Set(cloudItems.map(item=>item.checksum).filter(Boolean));
    const localOnly=store.items.filter(item=>!item.cloudId
      && !(item.driveFileId && driveIds.has(item.driveFileId))
      && !(item.checksum && checksums.has(item.checksum)));
    store.items=[...cloudItems,...localOnly];
  });
}
async function syncScopedResources(){
  const {data}=await supabase.auth.getSession();
  const scope=data?.session?.access_token;
  return scopedRefresh.run(scope,async()=>{
    const {data:rows,error}=await supabase.from('resource_items').select(RESOURCE_LIST_COLUMNS)
      .is('deleted_at',null).order('created_at',{ascending:false});
    if(error)return {ok:false,reason:error.message};
    const {data:latest}=await supabase.auth.getSession();
    if(latest?.session?.access_token!==scope)return {ok:false,reason:'Phiên đăng nhập đã thay đổi'};
    const items=(rows||[]).map(fromCloudRow);
    return {ok:true,count:items.length,rows:items};
  },result=>applyCloudSnapshot(result.rows));
}

const seedCategories = RESOURCE_CATEGORY_FALLBACK.map((category) => ({
  id: category.slug,
  slug: category.slug,
  nameVi: category.name_vi,
  name: category.name_en,
  folder: category.drive_folder_name,
  icon: category.icon,
  tone: category.tone,
  sortOrder: category.sort_order,
}));

function fresh() {
  return {
    version: 2,
    categories: seedCategories,
    items: [],
    collections: [],
    comments: [],
    favorites: [],
    activity: [],
    drive: { connected: false, rootFolderName: 'BRIAN ENGLISH – KHO HỌC LIỆU TỔ TIẾNG ANH' },
  };
}

function resolveStoredCategory(primary, legacy) {
  const primaryValue = String(primary || '').trim().toLowerCase();
  const legacyValue = String(legacy || '').trim();
  return normaliseResourceCategory(primaryValue && primaryValue !== 'other' ? primaryValue : legacyValue || primaryValue);
}

function normaliseStoredItem(item) {
  return {
    ...item,
    category: resolveStoredCategory(item?.category, item?.categoryId || item?.category_id),
    schoolYear: item?.schoolYear || item?.school_year || '',
    unitName: item?.unitName || item?.unit_name || '',
    featured: Boolean(item?.featured || item?.is_featured),
  };
}

export function loadResourceLibrary() {
  try {
    const parsed = JSON.parse(localStorage.getItem(KEY) || 'null');
    if (parsed && Array.isArray(parsed.items)) {
      return {
        ...fresh(),
        ...parsed,
        version: 2,
        categories: seedCategories,
        items: parsed.items.map(normaliseStoredItem),
      };
    }

    // One-time migration from the V10.80 local key.
    const legacy = JSON.parse(localStorage.getItem('bes-resource-library-v10-80') || 'null');
    if (legacy && Array.isArray(legacy.items)) {
      const migrated = {
        ...fresh(),
        ...legacy,
        version: 2,
        categories: seedCategories,
        items: legacy.items.map(normaliseStoredItem),
      };
      localStorage.setItem(KEY, JSON.stringify(migrated));
      return migrated;
    }

    return fresh();
  } catch {
    return fresh();
  }
}

export function saveResourceLibrary(data) {
  const next = {
    ...fresh(),
    ...data,
    version: 2,
    categories: seedCategories,
    items: Array.isArray(data?.items) ? data.items.map(normaliseStoredItem) : [],
  };
  localStorage.setItem(KEY, JSON.stringify(next));
  window.dispatchEvent(new CustomEvent(RESOURCE_EVENT, { detail: next }));
  return next;
}

export function updateResourceLibrary(mutator) {
  const next = structuredClone(loadResourceLibrary());
  mutator(next);
  return saveResourceLibrary(next);
}

export function resourceId(prefix = 'res') {
  return `${prefix}-${Date.now()}-${Math.random().toString(36).slice(2, 9)}`;
}

export async function syncResourcesFromCloud({force=false}={}) {
  if(typeof window!=='undefined'&&window.location.origin==='https://augustverse-admin-sandbox.vercel.app')return {ok:true,count:loadResourceLibrary().items.length,rows:loadResourceLibrary().items,simulated:true};
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'Supabase chưa cấu hình' };
  if(mainSiteModulesDisabled){if(force)invalidateResourceRefresh();return syncScopedResources();}
  if (resourceSyncPromise) return resourceSyncPromise;

  const local = loadResourceLibrary();
  if (lastResourceSyncAt && Date.now() - lastResourceSyncAt < RESOURCE_SYNC_BURST_WINDOW_MS) {
    return { ok: true, cached: true, count: local.items.length, rows: local.items };
  }

  resourceSyncPromise = (async () => {
    const { data: sessionData } = await supabase.auth.getSession();
    if (!sessionData?.session?.user) return { ok: false, reason: 'Chưa đăng nhập' };

    const { data, error } = await supabase
      .from('resource_items')
      .select(RESOURCE_LIST_COLUMNS)
      .is('deleted_at', null)
      .order('created_at', { ascending: false });
    if (error) return { ok: false, reason: error.message };

    const cloudItems = (data || []).map(fromCloudRow);
    updateResourceLibrary((store) => {
      const cloudIds = new Set(cloudItems.map((item) => item.cloudId).filter(Boolean));
      const driveIds = new Set(cloudItems.map((item) => item.driveFileId).filter(Boolean));
      const checksums = new Set(cloudItems.map((item) => item.checksum).filter(Boolean));
      const localOnly = store.items.filter((item) => {
        if (item.cloudId && cloudIds.has(item.cloudId)) return false;
        if (item.driveFileId && driveIds.has(item.driveFileId)) return false;
        if (item.checksum && checksums.has(item.checksum)) return false;
        return !item.cloudId;
      });
      store.items = [...cloudItems, ...localOnly];
    });
    lastResourceSyncAt = Date.now();
    return { ok: true, count: data?.length || 0, rows: cloudItems };
  })();

  try {
    return await resourceSyncPromise;
  } finally {
    resourceSyncPromise = null;
  }
}

export async function fetchResourceCategoryOverview() {
  if (!isSupabaseConfigured || !supabase) return { ok: false, rows: [], reason: 'Supabase chưa cấu hình' };
  const { data, error } = await supabase
    .from('resource_category_overview')
    .select('*')
    .order('sort_order', { ascending: true });
  return error ? { ok: false, rows: [], reason: error.message } : { ok: true, rows: data || [] };
}

export function fromCloudRow(row) {
  return {
    id: row.id,
    cloudId: row.id,
    title: row.title,
    description: row.description || '',
    category: resolveStoredCategory(row.category, row.category_id),
    grade: row.grade || '',
    schoolYear: row.school_year || '',
    unitName: row.unit_name || '',
    cefr: row.cefr || '',
    skills: row.skills || [],
    tags: row.tags || [],
    source: row.source || '',
    copyright: row.copyright_status || 'internal',
    visibility: row.visibility || 'department',
    allowDownload: row.allow_download !== false,
    status: row.status || 'pending',
    featured: Boolean(row.is_featured),
    uploaderId: row.uploader_id,
    uploaderName: row.uploader_name || '',
    mimeType: row.mime_type || '',
    fileName: row.file_name || '',
    size: Number(row.file_size || 0),
    driveFileId: row.drive_file_id || '',
    driveWebViewLink: row.drive_web_view_link || '',
    driveDownloadLink: row.drive_download_link || '',
    aiSummary: row.ai_summary || '',
    aiUses: row.ai_uses || [],
    extractedText: row.extracted_text || '',
    checksum: row.checksum || '',
    version: row.version_number || 1,
    parentResourceId: row.parent_resource_id || null,
    createdAt: row.created_at,
    updatedAt: row.updated_at,
    approvedAt: row.approved_at,
    approvedBy: row.approved_by,
    views: Number(row.views || 0),
    downloads: Number(row.downloads || 0),
    deletedAt: row.deleted_at || null,
    deletedBy: row.deleted_by || null,
    storageMode: 'cloud',
  };
}

export async function upsertResourceCloud(item) {
  if (!isSupabaseConfigured || !supabase) return { ok: false, reason: 'local' };
  const { data: sessionData } = await supabase.auth.getSession();
  const authUser = sessionData?.session?.user;
  if (!authUser) return { ok: false, reason: 'auth' };
  const category = normaliseResourceCategory(item.category);
  const row = {
    id: item.cloudId || undefined,
    title: item.title,
    description: item.description || '',
    category,
    grade: item.grade || '',
    school_year: item.schoolYear || '',
    unit_name: item.unitName || '',
    cefr: item.cefr || '',
    skills: item.skills || [],
    tags: item.tags || [],
    source: item.source || '',
    copyright_status: item.copyright || 'internal',
    visibility: item.visibility || 'department',
    allow_download: item.allowDownload !== false,
    status: item.status || 'pending',
    is_featured: Boolean(item.featured),
    uploader_id: item.uploaderId || authUser.id,
    uploader_name: item.uploaderName || authUser.email || '',
    mime_type: item.mimeType || '',
    file_name: item.fileName || '',
    file_size: item.size || 0,
    drive_file_id: item.driveFileId || null,
    drive_web_view_link: item.driveWebViewLink || null,
    drive_download_link: item.driveDownloadLink || null,
    ai_summary: item.aiSummary || '',
    ai_uses: item.aiUses || [],
    extracted_text: String(item.extractedText || '').slice(0, 60000),
    checksum: item.checksum || '',
    version_number: item.version || 1,
    parent_resource_id: item.parentResourceId || null,
  };
  const { data, error } = await supabase.from('resource_items').upsert(row).select().single();
  return error ? { ok: false, reason: error.message } : { ok: true, item: fromCloudRow(data) };
}

export async function getAccessToken() {
  if (!supabase) return '';
  const { data } = await supabase.auth.getSession();
  return data?.session?.access_token || '';
}

export async function sha256(file) {
  const buffer = await file.arrayBuffer();
  const digest = await crypto.subtle.digest('SHA-256', buffer);
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, '0')).join('');
}


export async function syncResourceViaServer(item) {
  const token = await getAccessToken();
  if (!token) return { ok: false, reason: 'Phiên đăng nhập đã hết hạn' };
  try {
    const response = await fetch('/api/resource-sync', {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ item }),
    });
    const data = await response.json();
    if (!response.ok) return { ok: false, reason: data.error || 'Không thể đồng bộ Supabase' };
    return { ok: true, item: fromCloudRow(data.item), repaired: Boolean(data.repaired) };
  } catch (error) {
    return { ok: false, reason: error.message };
  }
}

export async function repairUnsyncedResources(items = []) {
  const repairedItems = [];
  const errors = [];
  for (const item of items.filter((entry) => !entry.cloudId)) {
    const result = await syncResourceViaServer(item);
    if (result.ok) repairedItems.push({ localId: item.id, item: result.item });
    else errors.push({ id: item.id, title: item.title || item.fileName, reason: result.reason });
  }
  return { ok: errors.length === 0, repairedItems, errors };
}
