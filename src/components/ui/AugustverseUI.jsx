import React, { forwardRef } from 'react';
import { Search, X, Bookmark, Download, Check, Folder } from 'lucide-react';
import './AugustverseUI.css';

const cx = (...parts) => parts.filter(Boolean).join(' ');

export const QuickSearch = forwardRef(function QuickSearch({value = '', onValueChange, label = 'Tìm kiếm', placeholder, clearLabel = 'Xóa tìm kiếm', className, ...props}, ref) {
  return <div className={cx('avui-search', className)}>
    <span aria-hidden="true"><Search size={18}/></span>
    <input {...props} ref={ref} type="search" value={value} onChange={event => onValueChange?.(event.target.value)} placeholder={placeholder} aria-label={label}/>
    {value ? <button type="button" onClick={() => onValueChange?.('')} aria-label={clearLabel}><X size={16}/></button> : null}
  </div>;
});

export function SegmentedControl({items = [], value, onChange, label = 'Options', className}) {
  return <div className={cx('avui-segment', className)} role="group" aria-label={label}>
    {items.map(item => <button key={item.value} type="button" className={item.value === value ? 'active' : undefined} aria-pressed={item.value === value} disabled={item.disabled} title={item.label} aria-label={item.label} onClick={() => onChange?.(item.value)}>{item.icon}<span className={item.iconOnly ? 'avui-sr-only' : undefined}>{item.label}</span></button>)}
  </div>;
}

export function CompactSwitch({checked, onChange, label, disabled, className}) {
  return <button type="button" role="switch" aria-checked={Boolean(checked)} aria-label={label} disabled={disabled} className={cx('avui-switch', className)} onClick={() => onChange?.(!checked)}><span aria-hidden="true"/></button>;
}

export function BookmarkButton({checked, onClick, label, children, className, disabled}) {
  return <button type="button" className={cx('avui-bookmark', checked && 'active', className)} aria-pressed={Boolean(checked)} aria-label={label} title={label} onClick={onClick} disabled={disabled}><Bookmark aria-hidden="true" fill={checked ? 'currentColor' : 'none'} size={17}/>{children}</button>;
}

export function FolderGlyph({className}) {
  return <svg className={cx('avui-folder', className)} viewBox="0 0 48 42" width="28" height="25" fill="none" aria-hidden="true">
    <path d="M3 8a3 3 0 0 1 3-3h12l5 6h19a3 3 0 0 1 3 3v22H3z" fill="#bc9b64" stroke="#9a7948"/>
    <g className="avui-folder-paper"><rect x="12" y="11" width="24" height="24" rx="2" fill="#fffaf0" stroke="#b19a73"/><path d="M17 17h14m-14 5h14m-14 5h9" stroke="#486675" strokeWidth="1.4" strokeLinecap="round"/></g>
    <path className="avui-folder-front" d="M4 19h40l-3 19H7z" fill="#d8bd8f" stroke="#a98a59" strokeLinejoin="round"/>
  </svg>;
}

export function SignatureLoader({label, className, decorative = false}) {
  return <span className={cx('avui-signature-loader', className)} role={decorative ? undefined : 'status'} aria-label={decorative ? undefined : label || 'Đang tải'} aria-hidden={decorative || undefined}><img src="/augustverse-mark.svg" alt=""/><span aria-hidden="true"/></span>;
}

export function DownloadGlyph({busy = false}) {
  return <span className="avui-download-glyph" aria-hidden="true">{busy ? <SignatureLoader decorative/> : <Download size={17}/>}</span>;
}

export function ProgressStepper({steps = [], current = 0, label = 'Tiến độ'}) {
  return <ol className="avui-stepper" aria-label={label}>{steps.map((step,index) => <li key={index} data-state={index < current ? 'done' : index === current ? 'current' : 'pending'} aria-current={index === current ? 'step' : undefined}><span className="avui-stepper-dot" aria-hidden="true">{index < current ? <Check size={13}/> : index+1}</span><span>{step}</span></li>)}</ol>;
}
