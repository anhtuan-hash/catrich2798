import React,{useEffect,useRef,useState} from 'react';
import {isAdminRole} from '../../utils/roles.js';
import {supabase} from '../../utils/supabase.js';
import {DEFAULT_MUSIC,loadMusic,parseDriveTrack,driveAudioSource,normalizeMusic,DRIVE_MUSIC_API_KEY} from '../../utils/homeMusicConfig.js';
const fieldStyle={padding:10,border:'1px solid #a8a8a8',borderRadius:8,background:'transparent',color:'inherit',width:'100%',minWidth:0};
export default function HomeMusicSettings({currentUser,language='vi'}){
  const vi=language!=='en';
  const [config,setConfig]=useState(DEFAULT_MUSIC),[rows,setRows]=useState(['']),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[test,setTest]=useState(null);
  const tester=useRef(null);
  useEffect(()=>{let alive=true;loadMusic().then(c=>{if(alive){setConfig(c);setRows(c.tracks.length?c.tracks:['']);setReady(true)}}).catch(()=>{if(alive)setStatus(vi?'Không tải được cấu hình. Hãy tải lại trang.':'Configuration unavailable. Reload the page.')});return()=>{alive=false}},[vi]);
  useEffect(()=>()=>{if(tester.current){tester.current.pause();tester.current.removeAttribute('src');tester.current.load();}},[]);
  if(!isAdminRole(currentUser?.role))return null;
  const change=(key,value)=>setConfig(old=>({...old,[key]:value}));
  const stopTest=()=>{if(tester.current){tester.current.pause();tester.current.removeAttribute('src');tester.current.load();}setTest(null);};
  const checkTrack=(row,i)=>{
    const source=driveAudioSource(row);
    if(!source){setStatus(!DRIVE_MUSIC_API_KEY?(vi?'Chưa cấu hình Google Drive API cho website.':'Google Drive API key not configured.'):(vi?'Link này cần resource key hoặc không hợp lệ; hãy dùng file công khai không cần resource key.':'Invalid or resource-key-protected file.'));return;}
    stopTest();setTest({row:i,source,state:'loading'});
  };
  const save=async(e)=>{
    e.preventDefault();if(!ready||busy)return;
    const tracks=rows.map(x=>x.trim()).filter(Boolean);
    if(tracks.some(x=>!parseDriveTrack(x))){setStatus(vi?'Vui lòng nhập link chia sẻ file Google Drive hợp lệ.':'Enter valid Google Drive file links.');return;}
    stopTest();setBusy(true);setStatus('');
    try{
      const {data,error}=await supabase.auth.getSession();
      if(error||!data?.session?.access_token)throw Error(vi?'Cần đăng nhập lại.':'Please sign in again.');
      const r=await fetch('/api/homepage-hero-gateway?handler=music-publish',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({config:normalizeMusic({...config,tracks})})});
      const result=await r.json();
      if(!r.ok)throw Error(result.error||'Publish failed');
      setConfig(result.config);setRows(result.config.tracks.length?result.config.tracks:['']);
      setStatus(vi?'Đã gửi cấu hình lên GitHub ('+result.commitSha.slice(0,7)+'). Có hiệu lực sau khi Vercel triển khai thành công.':'Configuration committed ('+result.commitSha.slice(0,7)+'). Effective after successful Vercel deployment.');
    }catch(e){setStatus(e.message||'Publish failed');}finally{setBusy(false);}
  };
  return <form onSubmit={save} className="settings-m3-card" style={{display:'grid',gap:16,padding:20}}>
    <div><small>AUGUSTVERSE MUSIC</small><h3>{vi?'Nhạc nền toàn website':'Sitewide background music'}</h3></div>
    <div style={{display:'grid',gap:8}}>
      <strong>{vi?'Danh sách phát Google Drive':'Google Drive playlist'}</strong>
      {!DRIVE_MUSIC_API_KEY&&<p role="status">{vi?'Chưa cấu hình API key Google Drive (VITE_GOOGLE_DRIVE_MUSIC_API_KEY) trên Vercel. Chưa thể phát thử.':'Google Drive API key is not configured on Vercel. Playback is unavailable.'}</p>}
      {rows.map((row,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
        <input style={{...fieldStyle,flex:'1 1 170px',width:'auto'}} type="url" aria-label={(vi?'Link bài ':'Track URL ')+(i+1)} placeholder="https://drive.google.com/file/d/…/view" value={row} onChange={e=>{stopTest();setRows(old=>old.map((x,j)=>j===i?e.target.value:x))}}/>
        <button type="button" onClick={()=>checkTrack(row,i)} disabled={!parseDriveTrack(row)}>{vi?'Thử':'Test'}</button>
        <button type="button" aria-label={vi?'Xóa bài':'Remove track'} onClick={()=>{stopTest();setRows(old=>old.length===1?['']:old.filter((_,j)=>j!==i))}}>×</button>
      </div>)}
      <button type="button" disabled={rows.length>=100} onClick={()=>setRows(old=>[...old,''])}>{vi?'+ Thêm bài hát':'+ Add track'}</button>
      {test&&<div style={{display:'grid',gap:5}}>
        <audio key={test.source} ref={tester} src={test.source} preload="metadata" controls onLoadedMetadata={()=>setTest(old=>old?{...old,state:'ready'}:old)} onError={()=>setTest(old=>old?{...old,state:'error'}:old)}/>
        <small role="status">{test.state==='ready'?(vi?'Đã đọc được âm thanh. Nhấn phát để thử.':'Audio metadata loaded. Press play to test.'):test.state==='error'?(vi?'Không phát được qua Drive API. Kiểm tra quyền tải xuống, API key, giới hạn API hoặc định dạng âm thanh.':'Drive API playback failed. Check download permission, API key, quota or audio format.'):(vi?'Đang kiểm tra file…':'Checking file…')}</small>
        <button type="button" onClick={stopTest}>{vi?'Đóng thử nhạc':'Close test'}</button>
      </div>}
    </div>
    {[
      ['enabled',vi?'Kích hoạt âm nhạc':'Enable music'],
      ['guest',vi?'Áp dụng cho khách chưa đăng nhập':'Allow guests'],
      ['autoplay',vi?'Tự phát khi trình duyệt cho phép':'Autoplay when allowed'],
      ['shuffle',vi?'Phát ngẫu nhiên':'Shuffle'],
      ['loop',vi?'Lặp lại danh sách phát':'Repeat playlist']
    ].map(([key,label])=><label key={key} style={{display:'flex',gap:10,alignItems:'center'}}><input type="checkbox" checked={config[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
    <div style={{display:'grid',gap:6}}><strong>{vi?'Âm lượng theo trang':'Volume by page'}</strong><span>{vi?'Trang chủ: 100% · Trang làm việc: 25%':'Home: 100% · Work pages: 25%'}</span><small>{vi?'Tự chuyển âm lượng mượt trong 1,5 giây, không gián đoạn bài hát.':'Smooth 1.5-second volume transitions without interrupting the track.'}</small></div>
    <p style={{fontSize:12}}>{vi?'Chỉ nhập file nhạc bạn có quyền phát công khai, bật quyền Bất kỳ ai có đường liên kết và cho phép tải xuống. Dữ liệu nhạc truyền trực tiếp từ Google Drive, không qua máy chủ Augustverse.':'Use only audio you are authorized to share publicly. Enable Anyone with the link and downloads. Audio is delivered directly from Google Drive, not Augustverse servers.'}</p>
    <button type="submit" disabled={!ready||busy} style={{padding:12,border:0,borderRadius:8,background:'#9d2831',color:'#fff',fontWeight:600}}>{busy?(vi?'Đang công bố…':'Publishing…'):(vi?'Công bố cấu hình':'Publish configuration')}</button>
    {status&&<p role="status" style={{overflowWrap:'anywhere'}}>{status}</p>}
  </form>;
}
