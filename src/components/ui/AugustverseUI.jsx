import React, { forwardRef, useId } from 'react';
import { Search, X, Bookmark, Download, Check, Folder } from 'lucide-react';
import './AugustverseUI.css';
import focusSearch from './uiverse-focus-search.module.css';
import exportSlide from './uiverse-export-slide.module.css';
import shimmer from './uiverse-shimmer.module.css';
import animatedCheck from './uiverse-animated-check.module.css';
import metal from './uiverse-switch.module.css';
import slide from './uiverse-segment.module.css';
import bookmark from './uiverse-bookmark.module.css';
import book from './uiverse-book.module.css';
import download from './uiverse-download.module.css';

const cx = (...parts) => parts.filter(Boolean).join(' ');

export const QuickSearch = forwardRef(function QuickSearch({value='',onValueChange,label='Tìm kiếm',placeholder,clearLabel='Xóa tìm kiếm',className,...props},ref){
  return <div className={cx(focusSearch.form,'av-search-control',className)} role="search">
    <span aria-hidden="true"><svg width="17" height="16" fill="none" viewBox="0 0 17 16"><path d="M7.667 12.667A5.333 5.333 0 107.667 2a5.333 5.333 0 000 10.667zM14.334 14l-2.9-2.9" stroke="currentColor" strokeWidth="1.333" strokeLinecap="round" strokeLinejoin="round"/></svg></span>
    <input {...props} ref={ref} type="search" className={focusSearch.input} placeholder={placeholder||'Tìm kiếm…'} value={value} onChange={e=>onValueChange?.(e.target.value)} aria-label={label}/>
    <button type="button" className={focusSearch.reset} onClick={()=>onValueChange?.('')} aria-label={clearLabel} disabled={!value}><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" aria-hidden="true"><path strokeLinecap="round" strokeLinejoin="round" d="M6 18L18 6M6 6l12 12"/></svg></button>
  </div>;
});

export function SegmentedControl({items = [], value, onChange, label = 'Options', className}) {
  const id = useId();
  return <div className={cx(slide.body,'av-segment-control',className)} role="group" aria-label={label}><div className={slide.tabs}>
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

// Original Uiverse animation sources retained in /uiverse-studio/original.
export function SlidingExportButton({onClick,label,tooltip,disabled,busy}) {
  return <button type="button" className={cx(exportSlide.button,'gbmac-save','av-export-primary')} data-tooltip={tooltip||label} aria-label={label} aria-busy={busy||undefined} disabled={disabled||busy} onClick={onClick}><span className={exportSlide['button-wrapper']}><span className={exportSlide.text}>{label}</span><span className={exportSlide.icon} aria-hidden="true"><svg width="24" height="24" viewBox="0 0 24 24"><path fill="none" stroke="currentColor" strokeLinecap="round" strokeLinejoin="round" strokeWidth="2" d="M12 15V3m0 12l-4-4m4 4l4-4M2 17l.621 2.485A2 2 0 0 0 4.561 21h14.878a2 2 0 0 0 1.94-1.515L22 17"/></svg></span></span></button>;
}
export function ShimmerRows(){return <div className={shimmer.card} aria-hidden="true"><span className={cx(shimmer.card__skeleton,shimmer.card__title)}/>{Array.from({length:4},(_,i)=><span key={i} className={cx(shimmer.card__skeleton,shimmer.card__description)}/>)}</div>;}
export function AnimatedCheck({checked,onChange,disabled,label}){return <span className={cx(animatedCheck.container,'av-export-check')}><input type="checkbox" checked={checked} onChange={onChange} disabled={disabled} aria-label={label}/><span className={animatedCheck.checkmark} aria-hidden="true"/></span>;}
