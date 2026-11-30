import EgressQuotaPanel from './EgressQuotaPanel.jsx';
import { optimizedFontAssets } from '../../utils/generatedEgressFonts.js';
import { optimizedMediaAssets } from '../../utils/generatedEgressMedia.js';
import { summarizeVerifiedAssets } from '../../utils/verifiedAssetSummary.js';
import React, { useEffect, useState } from 'react';
import { getEgressDiagnostics } from '../../utils/supabase.js';
import { summarizeDirectStorageMedia, summarizeEgressSession } from '../../utils/egressSessionSummary.js';
import './EgressGuardianPanel.css';

const usageUrl = 'https://supabase.com/dashboard/org/rsxupvbrpaofoxrwbbwz/usage';
function snapshot() {
  return {...summarizeEgressSession(getEgressDiagnostics(), summarizeDirectStorageMedia(
    typeof performance !== 'undefined' ? performance.getEntriesByType?.('resource') || [] : []
  )), verifiedAssets:summarizeVerifiedAssets(optimizedFontAssets,optimizedMediaAssets)};
}
function formatBytes(value, language) {
  return new Intl.NumberFormat(language === 'vi' ? 'vi-VN' : 'en-US', { maximumFractionDigits: 2 }).format(Number(value || 0) / 1000000) + ' MB';
}
export default function EgressGuardianPanel({ language = 'vi' }) {
  const vi = language === 'vi';
  const [data, setData] = useState(snapshot);
  useEffect(() => {
    const refresh = () => { if (!document.hidden) setData(snapshot()); };
    refresh();
    const timer = window.setInterval(refresh, 5000);
    document.addEventListener('visibilitychange', refresh);
    return () => { window.clearInterval(timer); document.removeEventListener('visibilitychange', refresh); };
  }, []);
  const metrics = [
    [vi ? 'Request SDK thực tế' : 'SDK network requests', data.networkRequests],
    [vi ? 'Lượt đọc tránh được' : 'Reads avoided', data.avoidedReads],
    ['Cache hit', data.cacheHits],
    [vi ? 'Request được gộp' : 'Coalesced reads', data.coalescedReads],
    [vi ? 'Response có kích thước' : 'Known response bytes', formatBytes(data.knownResponseBytes, language)],
    [vi ? 'Response chưa rõ kích thước' : 'Unknown response sizes', data.unknownResponseSizes],
    [vi ? 'Media trực tiếp đo được' : 'Measured direct media', formatBytes(data.directMedia.knownTransferBytes, language)],
    [vi ? 'Media cache / chưa đo được' : 'Media cached / unavailable', data.directMedia.zeroOrUnavailable],
    [vi ? 'HTTP 429' : 'HTTP 429', data.rateLimitedResponses],
    [vi ? 'Request đã chặn' : 'Blocked requests', data.blockedRequests],
  ];
  function download() {
    const url = URL.createObjectURL(new Blob([JSON.stringify(snapshot(), null, 2)], {type:'application/json'}));
    const link = document.createElement('a');
    link.href = url; link.download = 'brian-egress-session.json'; link.click();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
  return <section className="metro-panel beg-panel" id="admin-egress-guardian" aria-labelledby="beg-title">
    <header className="beg-header"><div><span className="beg-kicker">BRIANVERSE / OPERATIONS</span>
      <h2 id="beg-title">Egress Guardian</h2>
      <p>{vi ? 'Chẩn đoán phiên trình duyệt hiện tại · không gọi API giám sát' : 'Current browser session diagnostics · no monitoring API calls'}</p>
    </div><div className="beg-actions">
      <button type="button" className="metro-small-btn" onClick={() => setData(snapshot())}>{vi ? 'Làm mới' : 'Refresh'}</button>
      <button type="button" className="metro-small-btn" onClick={download}>{vi ? 'Xuất JSON' : 'Export JSON'}</button>
      <a href={usageUrl} target="_blank" rel="noopener noreferrer">{vi ? 'Quota chính thức ↗' : 'Official usage ↗'}</a>
    </div></header>
    <div className={'beg-status' + (data.rateLimitObserved ? ' beg-warn' : '')} role="status">
      {data.rateLimitObserved ? (vi ? 'Đã ghi nhận HTTP 429 trong phiên này. Kiểm tra Usage và Logs trước khi thay đổi cấu hình.' : 'HTTP 429 observed in this session. Check Usage and Logs before changing settings.') : (vi ? 'Chưa ghi nhận HTTP 429 trong phiên này.' : 'No HTTP 429 observed in this session.')}
    </div>
    <div className="beg-metrics">{metrics.map(([label,value]) => <div className="beg-metric" key={label}><span>{label}</span><strong>{value ?? '—'}</strong></div>)}</div>
    <EgressQuotaPanel language={language}/>
    <h3>{vi?'Tài nguyên đã xác minh trong bản build':'Build-verified assets'}</h3>
    <div className="beg-metrics">{Object.entries(data.verifiedAssets).filter(([key])=>key==='fonts'||key==='media').map(([key,stat])=><div className="beg-metric" key={key}><span>{key==='fonts'?'WOFF2':'WebP Lossless'} · {stat.count} {vi?'tài nguyên':'assets'}</span><strong>{stat.savedPercent===null?'—':stat.savedPercent+'%'}</strong><span>{formatBytes(stat.originalBytes,language)} → {formatBytes(stat.optimizedBytes,language)}</span></div>)}</div>
    <p className="beg-note">{vi?'Tỷ lệ trên là mức giảm kích thước file đã kiểm chứng, không phải mức giảm quota hay hóa đơn.':'These are verified file-size savings, not quota or billing reductions.'}</p>
    <p className="beg-note">{vi ? 'Số liệu SDK và media trực tiếp được hiển thị riêng; dữ liệu Resource Timing có thể thiếu do cache hoặc CORS. Không cộng các số này thành hóa đơn, không đại diện cho toàn bộ dự án hay quota còn lại.' : 'SDK and direct media are reported separately; resource timing can be incomplete due to cache or CORS. These are not billing totals or remaining project quota.'}</p>
  </section>;
}
