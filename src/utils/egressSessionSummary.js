const MEDIA_TYPES = new Set(['img', 'css', 'video', 'audio', 'image', 'font']);
const PROJECT_HOST = 'xpkbgqdlfonsinriggmj.supabase.co';

// Resource timing includes cached assets and may hide cross-origin sizes.
// Count only direct media initiators, never the SDK fetches counted elsewhere.
export function summarizeDirectStorageMedia(entries = []) {
  const result = { entries: 0, knownTransferBytes: 0, zeroOrUnavailable: 0 };
  for (const entry of entries) {
    if (!MEDIA_TYPES.has(entry?.initiatorType)) continue;
    let url;
    try { url = new URL(entry.name); } catch { continue; }
    if (url.hostname !== PROJECT_HOST || !url.pathname.startsWith('/storage/v1/')) continue;
    result.entries++;
    const bytes = Number(entry.transferSize);
    if (Number.isFinite(bytes) && bytes > 0) result.knownTransferBytes += bytes;
    else result.zeroOrUnavailable++;
  }
  return result;
}
export function summarizeEgressSession(sdk = {}, media = {}) {
  const count = key => Math.max(0, Number(sdk[key]) || 0);
  const avoided = count('cacheHits') + count('coalescedReads');
  const total = count('networkRequests') + avoided;
  return {
    ...sdk,
    avoidedReads: avoided,
    avoidancePercent: total ? Math.round(100 * avoided / total) : null,
    directMedia: media,
    rateLimitObserved: count('rateLimitedResponses') > 0,
  };
}
