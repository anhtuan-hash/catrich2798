// Pure, local-only work memory and evidence helpers.
export function unionDuration(events){
 const intervals=events.filter(e=>e.action==='active.sample'&&Number(e.durationMs)>0).map(e=>{const end=Date.parse(e.createdAt);return [end-Math.min(Number(e.durationMs),15000),end];}).filter(([a,b])=>Number.isFinite(a)&&Number.isFinite(b)).sort((a,b)=>a[0]-b[0]);
 let total=0,start=null,end=null;
 for(const [a,b] of intervals){if(start===null){start=a;end=b;}else if(a<=end)end=Math.max(end,b);else{total+=end-start;start=a;end=b;}}
 return total+(start===null?0:end-start);
}
export function evidenceRows(rows,{from='',to='',projectId=''}={}){
 const docs=new Map(rows.filter(r=>r.kind==='document').map(r=>[r.id,r]));
 const projects=new Map(rows.filter(r=>r.kind==='project').map(r=>[r.id,r]));
 return rows.filter(r=>r.kind==='event').filter(r=>{
  const d=docs.get(r.documentId);const project=r.projectId||d?.projectId||'';
  const day=new Date(r.createdAt).toLocaleDateString('en-CA',{timeZone:'Asia/Ho_Chi_Minh'});
  return (!from||day>=from)&&(!to||day<=to)&&(!projectId||project===projectId);
 }).sort((a,b)=>String(a.createdAt).localeCompare(String(b.createdAt))).map(r=>{
  const d=docs.get(r.documentId);const project=r.projectId||d?.projectId||'';
  return {timestamp:r.createdAt,event:r.action,document:r.title||d?.name||'',project:projects.get(project)?.title||'',durationMs:Number(r.durationMs)||0,source:'observed',driveLink:d?.driveFileId?'https://drive.google.com/open?id='+encodeURIComponent(d.driveFileId):''};
 });
}
export function csvEvidence(rows){
 const cols=['timestamp','event','document','project','durationMs','source','driveLink'];
 const cell=v=>{let s=String(v??'');if(/^[\s]*[=+@-]/.test(s))s="'"+s;return '"'+s.replaceAll('"','""')+'"';};
 return '\ufeff'+[cols.join(','),...rows.map(r=>cols.map(k=>cell(r[k])).join(','))].join('\r\n');
}
export function searchRecords(rows,query){
 const norm=s=>String(s??'').normalize('NFD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/đ/g,'d');
 const terms=norm(query).trim().split(/\s+/).filter(Boolean);
 return rows.filter(r=>['document','project','note','task','snapshot'].includes(r.kind)&&terms.every(term=>norm([r.name,r.title,r.body,...(r.tags||[])].join(' ')).includes(term)));
}
