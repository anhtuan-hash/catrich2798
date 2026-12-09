import React, { forwardRef, useId } from 'react';
import { Search, X, Bookmark, Download, Check, Folder } from 'lucide-react';
import './AugustverseUI.css';
import metal from './uiverse-switch.module.css';
import slide from './uiverse-segment.module.css';
import bookmark from './uiverse-bookmark.module.css';
import book from './uiverse-book.module.css';
import download from './uiverse-download.module.css';

const cx = (...parts) => parts.filter(Boolean).join(' ');

export const QuickSearch = forwardRef(function QuickSearch({value = '', onValueChange, label = 'Tìm kiếm', placeholder, clearLabel = 'Xóa tìm kiếm', className, ...props}, ref) {
  return <div className={cx('avui-search', className)}>
    <span aria-hidden="true"><Search size={18}/></span>
    <input {...props} ref={ref} type="search" value={value} onChange={event => onValueChange?.(event.target.value)} placeholder={placeholder} aria-label={label}/>
    {value ? <button type="button" onClick={() => onValueChange?.('')} aria-label={clearLabel}><X size={16}/></button> : null}
  </div>;
});

export function SegmentedControl({items = [], value, onChange, label = 'Options', className}) {
  const id = useId();
  return <div className={cx(slide.body, className)} role="group" aria-label={label}><div className={slide.tabs}>
    {items.map((item,index) => <React.Fragment key={item.value}><input type="radio" className={slide.input} name={id} id={id+'-'+index} value={item.value} checked={item.value === value} disabled={item.disabled} onChange={()=>onChange?.(item.value)}/><label className={slide.label} htmlFor={id+'-'+index} title={item.label}>{item.iconOnly ? <>{item.icon}<span className="avui-sr-only">{item.label}</span></> : <>{item.icon}{item.label}</>}</label></React.Fragment>)}
  </div></div>;
}

export function CompactSwitch({checked, onChange, label, disabled, className}) {
  const id = useId();
  return <span className={className} style={{display:'inline-flex',position:'relative'}}><input id={id} type="checkbox" role="switch" className={metal.checkboxInput} checked={Boolean(checked)} aria-label={label} disabled={disabled} onChange={e=>onChange?.(e.target.checked)}/><label className={metal.toggleSwitch} htmlFor={id} aria-hidden="true"/></span>;
}

export function BookmarkButton({checked, onClick, label, children, className, disabled}) {
  return <button type="button" className={cx(bookmark.bookmarkBtn, checked && 'active', className)} aria-pressed={Boolean(checked)} aria-label={label} title={label} onClick={onClick} disabled={disabled}><span className={bookmark.IconContainer}><svg viewBox="0 0 384 512" height="0.9em" className={bookmark.icon} aria-hidden="true"><path d="M0 48V487.7C0 501.1 10.9 512 24.3 512c5 0 9.9-1.5 14-4.4L192 400 345.7 507.6c4.1 2.9 9 4.4 14 4.4c13.4 0 24.3-10.9 24.3-24.3V48c0-26.5-21.5-48-48-48H48C21.5 0 0 21.5 0 48z"/></svg></span><span className={bookmark.text}>{children || label}</span></button>;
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

// Uiverse.io by vinodjangid07 — original CSS from Galaxy, MIT.
export function BookLoader({label = 'Đang tải'}) {
  return <span className={book.loader} role="status" aria-label={label}><span className={book.book}><span className={book.page}/><span className={cx(book.page,book.page2)}/></span></span>;
}
export function UiverseDownloadButton({onClick,label,disabled}) {
  return <button type="button" className={download.Btn} aria-label={label} onClick={onClick} disabled={disabled}><svg className={download.svgIcon} viewBox="0 0 384 512" height="1em" aria-hidden="true"><path d="M169.4 470.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 370.8 224 64c0-17.7-14.3-32-32-32s-32 14.3-32 32l0 306.7L54.6 265.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z"/></svg><span className={download.icon2} aria-hidden="true"/><span className={download.tooltip} aria-hidden="true">{label}</span></button>;
}
