import React,{useId,useMemo,useState} from 'react';
import {Sparkles,Search,X,Plus} from 'lucide-react';
import {getReportSuggestions,appendReportSuggestions} from '../utils/monthlyReportSuggestions.js';
import './MonthlyReportSuggestions.css';
const UI={
 open:['Chọn gợi ý','Choose suggestions'], close:['Đóng gợi ý','Close suggestions'], month:['Theo tháng','By month'], year:['Cả năm học','Full school year'], search:['Tìm nội dung gợi ý…','Search suggestions…'], add:['Chèn nội dung đã chọn','Insert selected suggestions'], clear:['Bỏ chọn','Clear selection'], empty:['Không có gợi ý phù hợp','No matching suggestions'], info:['Chỉ chọn nội dung đúng với công việc thực tế hoặc kế hoạch của bạn. Có thể chỉnh sửa sau khi chèn.','Choose only items matching your actual work or plans. Edit them after insertion.'], general:['Cả năm','Year-round'], label:['Thư viện gợi ý','Suggestion library'], selected:['Đã chọn','Selected'], result:['gợi ý','suggestions']
};
const fold=s=>String(s||'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();
export default function MonthlyReportSuggestions({field,month,schoolYear,value,onChange,locked=false}){
 const id=useId(),en=typeof document!=='undefined'&&document.documentElement.lang==='en';
 const t=k=>UI[k][en?1:0];
 const [open,setOpen]=useState(false),[scope,setScope]=useState('month'),[query,setQuery]=useState(''),[selected,setSelected]=useState([]);
 const rows=useMemo(()=>getReportSuggestions(field,month,scope),[field,month,scope]);
 const visible=useMemo(()=>rows.filter(r=>fold(r.text).includes(fold(query.trim()))),[rows,query]);
 const chosen=useMemo(()=>getReportSuggestions(field,month,'year').filter(r=>selected.includes(r.id)),[field,month,selected]);
 const toggle=id=>setSelected(current=>current.includes(id)?current.filter(x=>x!==id):[...current,id]);
 if(locked)return null;
 const insert=()=>{if(locked||!chosen.length)return;onChange(appendReportSuggestions(value,chosen));setSelected([]);setOpen(false);setQuery('');};
 return <div className="mr-suggest" data-i18n-ignore>
  <button type="button" className="mr-suggest-trigger" aria-expanded={open} aria-controls={id} onClick={()=>setOpen(v=>!v)}><Sparkles/><span>{t('open')}</span><small>50</small></button>
  {open&&<section className="mr-suggest-panel" id={id} aria-label={t('label')}>
    <div className="mr-suggest-head"><strong>{t('label')} · {schoolYear}</strong><button type="button" aria-label={t('close')} onClick={()=>setOpen(false)}><X/></button></div>
    <div className="mr-suggest-tools"><div className="mr-suggest-scopes"><button type="button" aria-pressed={scope==='month'} onClick={()=>setScope('month')}>{t('month')}</button><button type="button" aria-pressed={scope==='year'} onClick={()=>setScope('year')}>{t('year')}</button></div><label className="mr-suggest-search"><Search/><input type="search" value={query} placeholder={t('search')} aria-label={t('search')} onChange={e=>setQuery(e.target.value)}/></label></div>
    <p className="mr-suggest-note">{t('info')}</p>
    <div className="mr-suggest-count">{visible.length}/{rows.length} {t('result')} · {t('selected')}: {selected.length}</div>
    <div className="mr-suggest-list">
      {visible.map(item=><label key={item.id} className={selected.includes(item.id)?'is-selected':''}><input type="checkbox" checked={selected.includes(item.id)} onChange={()=>toggle(item.id)}/><span><small>{item.month?(en?'Month ':'Tháng ')+item.month:t('general')}</small><span lang="vi">{item.text}</span></span></label>)}
      {!visible.length&&<p>{t('empty')}</p>}
    </div>
    <div className="mr-suggest-actions"><button type="button" disabled={!selected.length} onClick={()=>setSelected([])}>{t('clear')}</button><button type="button" className="mr-suggest-add" disabled={!chosen.length} onClick={insert}><Plus/>{t('add')} ({chosen.length})</button></div>
  </section>}
 </div>;
}
