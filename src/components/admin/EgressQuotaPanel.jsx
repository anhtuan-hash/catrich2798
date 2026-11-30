import React,{useState} from 'react';
import { summarizeQuotaInput } from '../../utils/egressQuota.js';
const defaults={cachedUsed:'',cachedLimit:'5',uncachedUsed:'',uncachedLimit:'5',vercelUsed:'',vercelLimit:''};
const labels={normal:['Bình thường','Normal'],watch:['Theo dõi','Watch'],warning:['Cảnh báo','Warning'],critical:['Sắp hết quota','Critical'],exceeded:['Đạt hoặc vượt quota','At or above quota']};
export default function EgressQuotaPanel({language='vi'}) {
  const vi=language==='vi';
  const [values,setValues]=useState(defaults);
  const [period,setPeriod]=useState('');
  const report=summarizeQuotaInput(values,period);
  const format=n=>new Intl.NumberFormat(vi?'vi-VN':'en-US',{maximumFractionDigits:2}).format(n);
  const rows=[['cached','Supabase · Cached Egress'],['uncached','Supabase · Uncached Egress'],['vercel','Vercel · Fast Data Transfer']];
  return <section className="beg-quota" aria-label={vi?'Kiểm soát quota':'Quota check'}>
    <h3>{vi?'Kiểm soát quota chính thức (nhập tay)':'Official quota check (manual)'}</h3>
    <p className="beg-note">{vi?'Sao chép số đã dùng và giới hạn theo GB từ trang Usage của từng nền tảng. Mỗi quota được tính riêng; mặc định Supabase Free là 5 GB mỗi loại, hãy sửa nếu gói của bạn khác. Không tự động đọc tài khoản, không khóa tính năng.':'Copy usage and limit in GB from each official Usage page. Quotas are separate; Supabase Free defaults to 5 GB each, editable if your plan differs. No account polling or feature blocking.'}</p>
    <div className="beg-actions"><a href="https://supabase.com/dashboard/org/rsxupvbrpaofoxrwbbwz/usage" target="_blank" rel="noopener noreferrer">Supabase Usage ↗</a><a href="https://vercel.com/abc-721c" target="_blank" rel="noopener noreferrer">Vercel Dashboard ↗</a></div>
    <label className="beg-quota-field">{vi?'Kỳ tính phí / ngày ghi nhận':'Billing period / reading date'}<input value={period} onChange={e=>setPeriod(e.target.value)} placeholder={vi?'VD: 01–30/12/2026':'e.g. Dec 1–30, 2026'} maxLength={100}/></label>
    <div className="beg-quota-grid">{rows.map(([key,title])=>{
      const result=report[key];
      return <div className="beg-metric" key={key}><strong className="beg-quota-title">{title}</strong>
        <div className="beg-quota-inputs">{[['Used',vi?'Đã dùng (GB)':'Used (GB)'],['Limit',vi?'Giới hạn (GB)':'Limit (GB)']].map(([suffix,label])=><label key={suffix} className="beg-quota-field">{label}<input inputMode="decimal" value={values[key+suffix]} onChange={e=>setValues(old=>({...old,[key+suffix]:e.target.value}))} placeholder="—"/></label>)}</div>
        {result?<><progress max={100} value={Math.min(100,result.percent)} aria-label={title}/><span className={'beg-quota-status beg-quota-'+result.status}>{format(result.percent)}% · {labels[result.status][vi?0:1]}</span><span>{vi?'Còn lại':'Remaining'}: {format(result.remaining)} GB</span></>:<span>{vi?'Chưa có số liệu hợp lệ':'No valid reading'}</span>}
      </div>;
    })}</div>
    <p className="beg-note">{vi?'Ngưỡng cảnh báo 50 / 70 / 90 / 100%. Số liệu nhập tay chỉ tồn tại khi bảng này đang mở; không phải số liệu cập nhật tự động.':'Thresholds 50 / 70 / 90 / 100%. Manual values are held only while this panel is open; not automatically refreshed.'}</p>
    <button type="button" className="metro-small-btn" onClick={()=>{setValues(defaults);setPeriod('');}}>{vi?'Xóa số liệu nhập':'Reset readings'}</button>
  </section>;
}
