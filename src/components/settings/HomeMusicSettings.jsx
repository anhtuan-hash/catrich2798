import React,{useEffect,useState} from 'react';
import {isAdminRole} from '../../utils/roles.js';
import {supabase} from '../../utils/supabase.js';
import {DEFAULT_MUSIC,loadMusic,parseAudioUrl,normalizeMusic} from '../../utils/homeMusicConfig.js';
export default function HomeMusicSettings({currentUser,language='vi'}){
  const vi=language!=='en';
  const [config,setConfig]=useState(DEFAULT_MUSIC),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false);
  useEffect(()=>{let alive=true;loadMusic().then(c=>{if(alive){setConfig(c);setReady(true)}}).catch(()=>{if(alive)setStatus(vi?'Không tải được cấu hình. Hãy tải lại trang.':'Configuration unavailable. Reload the page.')});return()=>{alive=false}},[vi]);
  if(!isAdminRole(currentUser?.role))return null;
  const change=(key,value)=>setConfig(old=>({...old,[key]:value}));
  const save=async(e)=>{
    e.preventDefault();if(!ready||busy)return;
    if(config.audioUrl&&!parseAudioUrl(config.audioUrl)){setStatus(vi?'Cần link HTTPS trực tiếp tới file âm thanh hợp lệ, không phải YouTube.':'Enter a valid direct HTTPS audio file URL, not YouTube.');return;}
    setBusy(true);setStatus('');
    try{
      const {data,error}=await supabase.auth.getSession();
      if(error||!data?.session?.access_token)throw Error(vi?'Cần đăng nhập lại.':'Please sign in again.');
      const r=await fetch('/api/homepage-hero-gateway?handler=music-publish',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({config:normalizeMusic(config)})});
      const result=await r.json();
      if(!r.ok)throw Error(result.error||'Publish failed');
      setConfig(result.config);
      setStatus(vi?'Đã gửi cấu hình lên GitHub ('+result.commitSha.slice(0,7)+'). Thay đổi có hiệu lực sau khi Vercel triển khai thành công.':'Configuration committed ('+result.commitSha.slice(0,7)+'). Changes take effect after successful Vercel deployment.');
    }catch(e){setStatus(e.message||'Publish failed');}finally{setBusy(false);}
  };
  return <form onSubmit={save} className="settings-m3-card" style={{display:'grid',gap:16,padding:20}}>
    <div><small>AUGUSTVERSE MUSIC</small><h3>{vi?'Nhạc nền toàn website':'Sitewide background music'}</h3></div>
    <label style={{display:'grid',gap:6}}>{vi?'Link file nhạc trực tiếp (MP3, AAC, M4A)':'Direct audio file URL (MP3, AAC, M4A)'}<input type="url" value={config.audioUrl} onChange={e=>change('audioUrl',e.target.value)} placeholder="https://cdn.example.com/music.mp3" style={{padding:10,border:'1px solid #a8a8a8',borderRadius:8,background:'transparent',color:'inherit',width:'100%'}}/></label>
    {[
      ['enabled',vi?'Kích hoạt âm nhạc':'Enable music'],
      ['guest',vi?'Áp dụng cho khách chưa đăng nhập':'Allow guests'],
      ['autoplay',vi?'Tự phát khi trình duyệt cho phép':'Autoplay when allowed'],
      ['loop',vi?'Phát lặp lại':'Loop']
    ].map(([key,label])=><label key={key} style={{display:'flex',gap:10,alignItems:'center'}}><input type="checkbox" checked={config[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
    <label style={{display:'grid',gap:6}}>{vi?'Âm lượng mặc định':'Default volume'} · {config.volume}%<input type="range" min="0" max="100" step="5" value={config.volume} onChange={e=>change('volume',Number(e.target.value))}/></label>
    {config.url&&<p style={{fontSize:12}}>{vi?'Link YouTube cũ được giữ để tham chiếu, không phát ngầm.':'Previous YouTube link retained for reference, not played in the background.'}</p>}
    <p style={{fontSize:12}}>{vi?'Phát xuyên suốt toàn web, điều khiển trên Dynamic Island. Chỉ dùng nguồn âm thanh có quyền phát; không lưu nhạc trên Supabase hoặc Vercel.':'Sitewide audio with Dynamic Island control. Use only authorized audio sources; no Supabase or Vercel audio storage.'}</p>
    <button type="submit" disabled={!ready||busy} style={{padding:12,border:0,borderRadius:8,background:'#9d2831',color:'#fff',fontWeight:600}}>{busy?(vi?'Đang công bố…':'Publishing…'):(vi?'Công bố cấu hình':'Publish configuration')}</button>
    {status&&<p role="status" style={{overflowWrap:'anywhere'}}>{status}</p>}
  </form>;
}
