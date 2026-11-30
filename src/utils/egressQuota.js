// Values are copied manually from official provider Usage pages.
// Never interpret local SDK counters as billable usage.
export function parseQuotaNumber(value) {
  if(typeof value!=='string' && typeof value!=='number')return null;
  const raw=String(value).trim().replace(',','.');
  if(!/^\d+(?:\.\d+)?$/.test(raw))return null;
  const n=Number(raw);
  return Number.isFinite(n)&&n>=0?n:null;
}
export function evaluateQuota(used,limit) {
  const u=parseQuotaNumber(used), l=parseQuotaNumber(limit);
  if(u===null || l===null || l<=0)return null;
  const percent=u/l*100;
  const status=percent>=100?'exceeded':percent>=90?'critical':percent>=70?'warning':percent>=50?'watch':'normal';
  return {used:u,limit:l,percent:Math.round(percent*100)/100,remaining:Math.max(0,l-u),status};
}
export function summarizeQuotaInput(values,period) {
  return {
    source:'manual-official-usage-entry',
    period:String(period||'').trim().slice(0,100),
    cached:evaluateQuota(values.cachedUsed,values.cachedLimit),
    uncached:evaluateQuota(values.uncachedUsed,values.uncachedLimit),
    vercel:evaluateQuota(values.vercelUsed,values.vercelLimit),
  };
}
