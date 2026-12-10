// Run only on the authorized user's production browser. No network or cloud mutations.
(async()=>{
  'use strict';
  if(location.origin!=='https://esl-brian.vercel.app')throw Error('Open the official AUGUSTVERSE site first.');
  if(typeof indexedDB.databases!=='function')throw Error('Use a browser supporting indexedDB.databases().');
  const existing=await indexedDB.databases();
  if(!existing.some(db=>db.name==='bes-thpt-practice-hub-v1'))throw Error('No existing THPT cache on this device.');
  const db=await new Promise((resolve,reject)=>{
    const req=indexedDB.open('bes-thpt-practice-hub-v1');
    req.onupgradeneeded=()=>{req.transaction.abort();reject(Error('Cache absent; no new database created.'))};
    req.onerror=()=>reject(req.error);
    req.onsuccess=()=>resolve(req.result);
  });
  try{
    if(!db.objectStoreNames.contains('lessons'))throw Error('Lesson cache missing.');
    const rows=await new Promise((resolve,reject)=>{
      const req=db.transaction('lessons','readonly').objectStore('lessons').getAll();
      req.onsuccess=()=>resolve(req.result||[]);
      req.onerror=()=>reject(req.error);
    });
    const matches=rows.filter(row=>String(row.title||'').trim().toLowerCase()==='chuyên đề 1.'&&row.status==='approved'&&typeof row.html==='string'&&row.html.trim());
    if(matches.length!==1)throw Error('Expected exactly one approved cached Chuyên đề 1. with original HTML; found '+matches.length+'. No file exported.');
    const row=matches[0];
    if(!confirm('Xuất bản HTML gốc của Chuyên đề 1. từ bộ nhớ thiết bị? Không tải lên mạng.'))return;
    const content=new TextEncoder().encode(row.html);
    const checksum=Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',content)),b=>b.toString(16).padStart(2,'0')).join('');
    if(/^[a-f0-9]{64}$/i.test(row.checksum||'')&&checksum!==row.checksum.toLowerCase())throw Error('Cached HTML checksum mismatch.');
    const name=String(row.fileName||'chuyen-de-1.html').replace(/[^a-zA-Z0-9_.-]/g,'_');
    if(!/\.html?$/i.test(name))throw Error('Original filename is not HTML.');
    const url=URL.createObjectURL(new Blob([content],{type:'text/html;charset=utf-8'}));
    const anchor=document.createElement('a');anchor.href=url;anchor.download=name;
    anchor.click();setTimeout(()=>URL.revokeObjectURL(url),1500);
    console.info('Recovered one local HTML file; bytes:',content.length,'SHA-256:',checksum);
  }finally{db.close()}
})().catch(error=>console.error('THPT offline recovery:',error.message));
