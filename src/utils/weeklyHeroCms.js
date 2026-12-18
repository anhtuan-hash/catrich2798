
import {
  normalizeGradebookHero
} from './gradebookHeroCms.js';

const PUBLISHED_KEY = 'bes-weekly-hero-published-v1';
const DRAFT_KEY = 'bes-weekly-hero-draft-v1';

export const WEEKLY_HERO_CHANGED_EVENT =
  'bes-weekly-hero-updated';

export function normalizeWeeklyHero(config) {
  return normalizeGradebookHero(config);
}

function readConfig(key) {
  try {
    const raw = localStorage.getItem(key);
    return raw
      ? normalizeWeeklyHero(JSON.parse(raw))
      : null;
  } catch {
    return null;
  }
}

export async function readWeeklyHero({
  includeDraft = false,
  onPublished
} = {}) {
  const published =
    readConfig(PUBLISHED_KEY) ||
    normalizeWeeklyHero();

  onPublished?.(published);

  return {
    published,
    draft: includeDraft
      ? readConfig(DRAFT_KEY) || published
      : published,
    databaseReady: false
  };
}

function validateConfig(config, currentUser) {
  if (!currentUser?.id) {
    throw new Error('Bạn cần đăng nhập để lưu Hero.');
  }

  const normalized = normalizeWeeklyHero(config);

  if (normalized.backgroundUrl?.startsWith('blob:')) {
    throw new Error('Vui lòng tải hình nền lên Storage trước khi lưu.');
  }

  return normalized;
}

export async function saveWeeklyHeroDraft(config, currentUser) {
  const normalized = validateConfig(config, currentUser);

  localStorage.setItem(
    DRAFT_KEY,
    JSON.stringify(normalized)
  );

  return normalized;
}

export async function publishWeeklyHero(config, currentUser) {
  const normalized = validateConfig(config, currentUser);

  localStorage.setItem(
    PUBLISHED_KEY,
    JSON.stringify(normalized)
  );

  window.dispatchEvent(
    new CustomEvent(WEEKLY_HERO_CHANGED_EVENT, {
      detail: { published: normalized }
    })
  );

  return normalized;
}
