import React,{useEffect,useState,useRef} from 'react';
import {supabase} from '../../utils/supabase.js';
import {STATIC_HERO_SLOTS,staticHeroPath} from '../../utils/staticHeroSlots.js';

export default function StaticHeroManager({language='vi'}) {
  const vi=language!=='en';
  const [images,setImages]=useState({});
  const [ready,setReady]=useState(false);
  const [busy,setBusy]=useState('');
  const [selected,setSelected]=useState(null);
  const [preview,setPreview]=useState('');
  const [notice,setNotice]=useState('');
  const [error,setError]=useState('');
  const [pending,setPending]=useState({});
  const [query,setQuery]=useState('');
  const input=useRef(null);
  async function reload() {
    setError('');
    try{
      const r=await fetch('/hero/section-artwork.json',{cache:'no-cache'});
      if(!r.ok)throw Error('HTTP '+r.status);
      const doc=await r.json();
      setImages(doc.images||{});setReady(true);
      setPending(old=>Object.fromEntries(Object.entries(old).filter(([id,url])=>(doc.images?.[id]?.url||'')!==url)));
    }catch(e){setReady(false);setError(vi?'Không đọc được cấu hình đang công bố. '+e.message:'Cannot read published settings. '+e.message);}
  }
  useEffect(()=>{void reload();},[]);
  useEffect(()=>()=>{if(preview)URL.revokeObjectURL(preview);},[preview]);
  function choose(slot,file) {
    setError('');setNotice('');
    if(!file)return;
    if(!['image/jpeg','image/png','image/webp'].includes(file.type)||file.size>2.5*1024*1024){
      setError(vi?'Chọn JPG, PNG hoặc WebP tối đa 2,5 MB.':'Choose JPG, PNG or WebP up to 2.5 MB.');return;
    }
    setSelected({slot,file});setPreview(URL.createObjectURL(file));
  }
  async function publish(slot,action,file) {
    if(busy||!ready)return;
    if(action==='reset'&&!window.confirm(vi?'Khôi phục ảnh thiết kế mặc định cho khu vực này?':'Restore the default artwork for this area?'))return;
    setBusy(slot.id);setNotice('');setError('');
    try{
      const session=await supabase.auth.getSession();
      if(session.error||!session.data?.session?.access_token)throw Error(vi?'Cần đăng nhập lại.':'Sign in again.');
      const body={id:slot.id,action};
      if(file){
        body.mime=file.type;
        const bytes=new Uint8Array(await file.arrayBuffer());
        let raw='';for(let i=0;i<bytes.length;i+=8192)raw+=String.fromCharCode(...bytes.subarray(i,i+8192));
        body.data=btoa(raw);
      }
      const r=await fetch('/api/homepage-hero-gateway?handler=section-publish',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+session.data.session.access_token},body:JSON.stringify(body)});
      const result=await r.json();
      if(!r.ok||!result.ok)throw Error(result.error||('HTTP '+r.status));
      setPending(old=>({...old,[slot.id]:result.url||''}));setSelected(null);setPreview('');
      setNotice((vi?'Đã gửi bản công bố lên GitHub/Vercel. Ảnh hiện tại giữ nguyên đến khi deployment sẵn sàng. Commit: ':'Publication submitted. Current artwork remains until deployment is ready. Commit: ')+result.commitSha.slice(0,8));
    }catch(e){setError(e.message||String(e));}
    finally{setBusy('');}
  }
  const matches=STATIC_HERO_SLOTS.filter(s=>(s.vi+' '+s.en).toLowerCase().includes(query.toLowerCase()));
  return <section className="av-static-heroes">
    <header><h3>{vi?'Ảnh Hero các khu vực còn lại':'Artwork for other areas'}</h3><p>{vi?'Tải ảnh riêng cho từng khu vực. Ảnh được công bố dưới dạng tài nguyên tĩnh, không tải từ Supabase khi giáo viên truy cập. Các mục ghi “mẫu chung” áp dụng cho cả nhóm.':'Upload a separate image for each area, delivered as static assets. Shared slots apply to their group.'}</p></header>
    <div className="av-static-toolbar"><input aria-label={vi?'Tìm khu vực':'Search areas'} placeholder={vi?'Tìm khu vực…':'Search areas…'} value={query} onChange={e=>setQuery(e.target.value)}/><button type="button" onClick={reload} disabled={Boolean(busy)}>{vi?'Kiểm tra bản đang chạy':'Check live version'}</button></div>
    {notice&&<p role="status">{notice}</p>}{error&&<p role="alert">{error}</p>}
    {selected&&<div className="av-static-preview"><h4>{vi?'Xem trước ảnh: ':'Preview: '}{vi?selected.slot.vi:selected.slot.en}</h4><img src={preview} alt=""/><div><button type="button" disabled={Boolean(busy)} onClick={()=>publish(selected.slot,'publish',selected.file)}>{busy?(vi?'Đang gửi…':'Publishing…'):(vi?'Công bố ảnh':'Publish artwork')}</button><button type="button" disabled={Boolean(busy)} onClick={()=>{setSelected(null);setPreview('');}}>{vi?'Hủy':'Cancel'}</button></div></div>}
    <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" hidden onChange={e=>{const slot=STATIC_HERO_SLOTS.find(s=>s.id===e.target.dataset.slot);if(slot)choose(slot,e.target.files?.[0]);e.target.value='';}}/>
    <div className="settings-hero-manager-grid">{matches.map(slot=>{
      const url=staticHeroPath(images[slot.id]?.url);
      return <article key={slot.id}><div className="settings-hero-manager-image">{url?<img src={url} alt="" loading="lazy"/>:<span>{vi?'Ảnh thiết kế mặc định':'Default design artwork'}</span>}</div><div><h4>{vi?slot.vi:slot.en}</h4><small>{Object.hasOwn(pending,slot.id)?(vi?'Đã gửi công bố, chưa xác minh live':'Publication pending'):url?(vi?'Ảnh tùy chỉnh đang chạy':'Custom artwork live'):(vi?'Giữ nguyên thiết kế gốc':'Original design retained')}</small><button type="button" disabled={!ready||Boolean(busy)||Boolean(selected)} onClick={()=>{input.current.dataset.slot=slot.id;input.current.click();}}>{vi?'Tải ảnh lên':'Upload image'}</button>{url&&<button type="button" disabled={!ready||Boolean(busy)||Boolean(selected)} onClick={()=>publish(slot,'reset')}>{vi?'Khôi phục mặc định':'Restore default'}</button>}</div></article>;
    })}</div>
  </section>;
}
