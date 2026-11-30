// In-memory, per-tab counters only. No tokens, URLs, request bodies, user IDs,
// or network calls are collected. Content-Length is an estimate, not billing.
export function createEgressCounters() {
  const counters = { networkRequests: 0, networkResponses: 0, knownResponseBytes: 0,
    unknownResponseSizes: 0, cacheHits: 0, coalescedReads: 0, blockedRequests: 0, rateLimitedResponses: 0 };
  const startedAt = new Date().toISOString();
  return {
    increment(key) { if (Object.hasOwn(counters, key)) counters[key]++; },
    response(response) {
      counters.networkResponses++;
      if (response.status === 429) counters.rateLimitedResponses++;
      const value = response.headers?.get('content-length');
      if (value != null && /^\d+$/.test(value) && Number.isSafeInteger(Number(value))) {
        counters.knownResponseBytes += Number(value);
      } else counters.unknownResponseSizes++;
    },
    snapshot() { return { ...counters, startedAt, scope: 'current-browser-tab', billingEquivalent: false }; },
  };
}
