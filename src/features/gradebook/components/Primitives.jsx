import React, {forwardRef} from 'react';
const join=(a,b)=>[a,b].filter(Boolean).join(' ');
export const DataTable=forwardRef(function DataTable({className,children,...props},ref){
 return <div ref={ref} className={join('aug-data-scroll',className)} {...props}>{children}</div>;
});
export const ScoreField=forwardRef(function ScoreField({className,...props},ref){
 return <input ref={ref} className={join('aug-score-field',className)} {...props}/>;
});
export function WorkspaceToolbar({className,children,...props}){
 return <div className={join('aug-toolbar',className)} {...props}>{children}</div>;
}
export function SectionPanel({className,children,...props}){
 return <section className={join('aug-panel',className)} {...props}>{children}</section>;
}
export function MetricCard({icon:Icon,value,label}){
 return <article className="aug-metric">{Icon?<Icon size={21} aria-hidden="true"/>:null}<div><strong>{value}</strong><span>{label}</span></div></article>;
}
export const PrimaryButton=forwardRef(function PrimaryButton({className,children,...props},ref){
 return <button ref={ref} className={join('aug-button aug-button-primary',className)} {...props}>{children}</button>;
});
export const SecondaryButton=forwardRef(function SecondaryButton({className,children,...props},ref){
 return <button ref={ref} className={join('aug-button',className)} {...props}>{children}</button>;
});
