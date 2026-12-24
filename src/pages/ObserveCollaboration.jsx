import React,{useState} from 'react';
const BUCKET='observe-preview-evidence',SHARES='observe_preview_shared_reports';
const safeId=x=>typeof x==='string'&&/^[A-Za-z0-9-]{1,80}$/.test(x);
const uuid=x=>/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(x);
const enc=x=>btoa(String.fromCharCode(...new TextEncoder().encode(x))).replace(/=/g,'').replace(/\+/g,'-').replace(/\//g,'_');
const dec=x=>new TextDecoder('utf-8',{fatal:true}).decode(Uint8Array.from(atob(x.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0)));
function objectName(f){if(!safeId(f.id)||typeof f.name!=='string'||f.name.length>180)throw Error('Invalid file metadata');const name=f.id+'~'+enc(f.code||'')+'~'+enc(f.name);if(name.length>850)throw Error('File name is too long');return name;}
function parseName(name){try{const [id,c,n,...rest]=name.split('~');if(rest.length||!safeId(id)||!n)return null;const code=c?dec(c):'',original=dec(n);if(original.length>180)return null;return {id,code,name:original};}catch{return null;}}
export default function ObserveCollaboration({client,session,frame,requestFrame,language='vi'}){
 const tr=(vi,en)=>language==='en'?en:vi;
 const [busy,setBusy]=useState(false),[msg,setMsg]=useState(''),[active,setActive]=useState(null),[items,setItems]=useState([]),[recipient,setRecipient]=useState(''),[shares,setShares]=useState([]);
 const uid=session.user.id,storage=client.storage.from(BUCKET);
 async function run(fn){setBusy(true);setMsg('');try{await fn();}catch(e){setMsg(e.message||tr('Thao tác thất bại.','Operation failed.'));}finally{setBusy(false);}}
 async function pick(){const s=await requestFrame(frame,'observe-evidence-list');if(!safeId(s.sessionId))throw Error('Invalid session ID');return s;}
 async function list(s){const {data,error}=await storage.list(uid+'/'+s.sessionId,{limit:100,sortBy:{column:'name',order:'asc'}});if(error)throw error;const result=(data||[]).map(x=>({...x,meta:parseName(x.name)})).filter(x=>x.meta);setActive(s);setItems(result);return result;}
 async function backup(){const s=await pick(),existing=await list(s),names=new Set(existing.map(x=>x.name));let saved=0;
  if(!window.confirm(tr('Sao lưu minh chứng của phiên đang chọn lên kho riêng?','Back up attachments for the selected session to private storage?')))return;
  for(const f of s.files){const name=objectName(f);if(names.has(name))continue;const result=await requestFrame(frame,'observe-evidence-read',{sessionId:s.sessionId,fileId:f.id});
   const {error}=await storage.upload(uid+'/'+s.sessionId+'/'+name,result.blob,{contentType:f.type,upsert:false});if(error)throw error;saved++;
  }
  await list(s);setMsg(tr('Đã sao lưu tệp mới: ','New files backed up: ')+saved);
 }
 async function restore(item,downloadOnly){const s=await pick();if(s.sessionId!==active?.sessionId)throw Error(tr('Phiên đã đổi. Hãy tải lại danh sách.','Session changed. Refresh the list.'));const {data,error}=await storage.download(uid+'/'+s.sessionId+'/'+item.name);if(error)throw error;
  if(downloadOnly){const url=URL.createObjectURL(data),a=document.createElement('a');a.href=url;a.download=item.meta.name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);return;}
  const result=await requestFrame(frame,'observe-evidence-restore',{sessionId:s.sessionId,meta:item.meta,blob:data});
  setMsg(result.existing?tr('Tệp đã có trên thiết bị.','File already exists locally.'):tr('Đã khôi phục tệp minh chứng.','Attachment restored.'));
 }
 async function loadShares(){const {data,error}=await client.from(SHARES).select('id,owner_id,recipient_id,report,created_at').order('created_at',{ascending:false}).limit(50);if(error)throw error;setShares(data||[]);}
 async function share(){const target=recipient.trim();if(!uuid(target)||target.toLowerCase()===uid.toLowerCase())throw Error(tr('Nhập ID tài khoản Observe khác của người nhận.','Enter another Observe account ID.'));const snapshot=await requestFrame(frame,'observe-cloud-read'),report=snapshot.sessions.find(x=>x.id===snapshot.active);if(!report)throw Error('No active observation');
  if(!window.confirm(tr('Chia sẻ bản sao chỉ đọc của phiếu đang chọn với ID này?','Share a read-only copy of this observation with this account ID?')+' '+target))return;
  const {error}=await client.from(SHARES).insert({owner_id:uid,recipient_id:target,report});if(error)throw error;setRecipient('');await loadShares();setMsg(tr('Đã chia sẻ bản sao phiếu.','Read-only report shared.'));
 }
 return <section style={{borderTop:'1px solid #ddd7ca',marginTop:18,paddingTop:12,display:'grid',gap:10}}>
  <h3>{tr('Kho minh chứng riêng','Private evidence storage')}</h3><p>{tr('Sao lưu và khôi phục từng phiên; tệp không được chia sẻ cùng phiếu.','Back up and restore by session; attachments are not shared with reports.')}</p>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button disabled={busy} onClick={()=>run(async()=>{const s=await pick();await list(s);})}>{tr('Tải danh sách tệp','List cloud files')}</button><button disabled={busy} onClick={()=>run(backup)}>{tr('Sao lưu minh chứng','Back up attachments')}</button></div>
  {active&&<small>{active.title} · {items.length}</small>}{items.map(item=><div key={item.name} style={{display:'flex',gap:8,flexWrap:'wrap',alignItems:'center',overflowWrap:'anywhere'}}><span>{item.meta.name}</span><button disabled={busy} onClick={()=>run(()=>restore(item,false))}>{tr('Khôi phục','Restore')}</button><button disabled={busy} onClick={()=>run(()=>restore(item,true))}>{tr('Tải xuống','Download')}</button><button disabled={busy} onClick={()=>run(async()=>{const s=await pick();if(s.sessionId!==active?.sessionId)throw Error('Refresh the list');if(!window.confirm(tr('Xóa bản lưu cloud của tệp này?','Delete this cloud backup?')))return;const {error}=await storage.remove([uid+'/'+s.sessionId+'/'+item.name]);if(error)throw error;await list(s);})}>{tr('Xóa bản cloud','Remove cloud copy')}</button></div>)}
  <h3>{tr('Chia sẻ phiếu dự giờ riêng tư','Private observation sharing')}</h3><p>{tr('Bản sao chỉ đọc cho một tài khoản đích danh. Không chia sẻ toàn bộ hồ sơ hoặc tệp minh chứng.','A read-only copy for a named account. The full archive and attachments are not shared.')}</p>
  <label>{tr('ID tài khoản Observe của bạn','Your Observe account ID')}<input readOnly value={uid}/></label>
  <label>{tr('ID người nhận','Recipient account ID')}<input value={recipient} onChange={e=>setRecipient(e.target.value)} placeholder="UUID"/></label>
  <div style={{display:'flex',gap:8,flexWrap:'wrap'}}><button disabled={busy} onClick={()=>run(share)}>{tr('Chia sẻ phiếu đang chọn','Share selected observation')}</button><button disabled={busy} onClick={()=>run(loadShares)}>{tr('Tải phiếu gửi và nhận','Load shared reports')}</button></div>
  {shares.map(x=><details key={x.id} style={{border:'1px solid #ddd7ca',borderRadius:6,padding:12}}><summary>{(typeof x.report?.title==='string'&&x.report.title)||tr('Phiếu dự giờ','Observation')} · {x.owner_id===uid?tr('Đã gửi','Sent'):tr('Đã nhận','Received')}</summary>
   <p>{[x.report?.date,x.report?.className,x.report?.teacher,x.report?.status].map(v=>typeof v==='string'?v:'').join(' · ')}</p>
   <h4>{tr('Nhận xét','Feedback')}</h4><p style={{whiteSpace:'pre-wrap'}}>{typeof x.report?.feedback==='string'?x.report.feedback:''}</p><h4>{tr('Tự phản tư','Reflection')}</h4><p style={{whiteSpace:'pre-wrap'}}>{typeof x.report?.reflection==='string'?x.report.reflection:''}</p>
   <h4>{tr('Tiêu chí','Criteria')}</h4><p>{Object.entries(x.report?.ratings||{}).filter(([k,v])=>typeof v==='string'||typeof v==='number').map(([k,v])=>k+': '+v).join(' · ')}</p>
   {(Array.isArray(x.report?.events)?x.report.events:[]).map((v,i)=><p key={i}>{typeof v?.note==='string'?v.note:''}</p>)}
   {x.owner_id===uid&&<button disabled={busy} onClick={()=>run(async()=>{if(!window.confirm(tr('Thu hồi quyền xem bản sao này?','Revoke access to this copy?')))return;const {error}=await client.from(SHARES).delete().eq('id',x.id);if(error)throw error;await loadShares();})}>{tr('Thu hồi chia sẻ','Revoke share')}</button>}
  </details>)}
  <p role="status" aria-live="polite">{msg}</p>
 </section>;
}
