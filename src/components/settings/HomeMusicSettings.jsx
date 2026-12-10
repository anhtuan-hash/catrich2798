import React,{useEffect,useRef,useState} from 'react';
import {isAdminRole} from '../../utils/roles.js';
import {supabase} from '../../utils/supabase.js';
import {DEFAULT_MUSIC,loadMusic,acceptMusicConfig,parseDriveTrack,driveAudioSource,drivePublicDownloadSource,normalizeMusic,DRIVE_MUSIC_API_KEY} from '../../utils/homeMusicConfig.js';
import {loadDriveAudioBlob,describeDriveAudioError} from '../../utils/driveAudioFallback.js';
const fieldStyle={padding:10,border:'1px solid #a8a8a8',borderRadius:8,background:'transparent',color:'inherit',width:'100%',minWidth:0};
export default function HomeMusicSettings({currentUser,language='vi'}){
  const vi=language!=='en';
  const [config,setConfig]=useState(DEFAULT_MUSIC),[rows,setRows]=useState(['']),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[test,setTest]=useState(null);
  const tester=useRef(null),testSession=useRef(null),testId=useRef(0);
  function releaseTest(){const session=testSession.current;testSession.current=null;if(session){session.controller.abort();if(session.blobUrl)URL.revokeObjectURL(session.blobUrl);}if(tester.current){tester.current.pause();tester.current.removeAttribute('src');tester.current.load();}}
  useEffect(()=>{let alive=true;loadMusic().then(c=>{if(alive){setConfig(c);setRows(c.tracks.length?c.tracks:['']);setReady(true)}}).catch(()=>{if(alive)setStatus(vi?'Không tải được cấu hình. Hãy tải lại trang.':'Configuration unavailable. Reload the page.')});return()=>{alive=false}},[vi]);
  useEffect(()=>()=>releaseTest(),[]);
  if(!isAdminRole(currentUser?.role))return null;
  const change=(key,value)=>setConfig(old=>({...old,[key]:value}));
  const stopTest=()=>{releaseTest();setTest(null);};
  const checkTrack=(row,i)=>{
    const source=driveAudioSource(row);
    if(!source){setStatus(!DRIVE_MUSIC_API_KEY?(vi?'Chưa cấu hình Google Drive API cho website.':'Google Drive API key not configured.'):(vi?'Link này cần resource key hoặc không hợp lệ; hãy dùng file công khai không cần resource key.':'Invalid or resource-key-protected file.'));return;}
    stopTest();const id=++testId.current;testSession.current={id,controller:new AbortController(),fallback:0,blobUrl:null,track:row,expectedSource:source};setTest({id,row:i,source,state:'loading'});
  };
  async function testFailed(id,source){
    const session=testSession.current;
    if(!session||session.id!==id||session.expectedSource!==source)return;
    if(session.fallback===0){
      session.fallback=1;
      const alternate=drivePublicDownloadSource(session.track);
      if(alternate){session.expectedSource=alternate;setTest(old=>old?.id===id?{...old,source:alternate,state:'loading'}:old);return;}
    }
    if(session.fallback===2){if(session.blobUrl)setTest(old=>old?.id===id?{...old,state:'error',code:'decode'}:old);return;}
    session.fallback=2;
    setTest(old=>old?.id===id?{...old,state:'fallback'}:old);
    try{
      const blob=await loadDriveAudioBlob(session.track,session.controller.signal);
      if(testSession.current!==session)return;
      session.blobUrl=URL.createObjectURL(blob);session.expectedSource=session.blobUrl;
      setTest(old=>old?.id===id?{...old,source:session.blobUrl,state:'loading'}:old);
    }catch(error){if(testSession.current===session)setTest(old=>old?.id===id?{...old,state:'error',code:error.code||'network'}:old);}
  }
  const save=async(e)=>{
    e.preventDefault();if(!ready||busy)return;
    const tracks=rows.map(x=>x.trim()).filter(Boolean);
    if(tracks.some(x=>!parseDriveTrack(x)||parseDriveTrack(x).resourcekey)){setStatus(vi?'Vui lòng nhập link chia sẻ file Google Drive hợp lệ.':'Enter valid Google Drive file links.');return;}
    stopTest();setBusy(true);setStatus('');
    try{
      const {data,error}=await supabase.auth.getSession();
      if(error||!data?.session?.access_token)throw Error(vi?'Cần đăng nhập lại.':'Please sign in again.');
      const r=await fetch('/api/homepage-hero-gateway?handler=music-publish',{method:'POST',headers:{'Content-Type':'application/json',Authorization:'Bearer '+data.session.access_token},body:JSON.stringify({config:normalizeMusic({...config,tracks})})});
      const result=await r.json();
      if(!r.ok)throw Error(result.error||'Publish failed');
      acceptMusicConfig(result.config);setConfig(result.config);setRows(result.config.tracks.length?result.config.tracks:['']);
      setStatus(vi?'Đã lưu và đồng bộ. Không cần triển khai lại website.':'Saved and synced. No redeployment required.');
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
        {test.state!=='error'&&<audio key={test.id+'-'+test.source} ref={tester} src={test.source} preload="metadata" controls onLoadedMetadata={()=>setTest(old=>old?.id===test.id&&old.source===test.source?{...old,state:'ready'}:old)} onError={()=>testFailed(test.id,test.source)}/>}
        {test.state==='error'&&<a href={parseDriveTrack(rows[test.row])?.url} target="_blank" rel="noopener noreferrer">{vi?'Mở file gốc trên Google Drive để kiểm tra quyền truy cập':'Open original Drive file to verify access'}</a>}
        <small role="status">{test.state==='ready'?(vi?'Đã đọc được âm thanh. Nhấn phát để thử.':'Audio metadata loaded. Press play to test.'):test.state==='error'?describeDriveAudioError(test.code,vi):test.state==='fallback'?(vi?'Đang thử tải trực tiếp từ Google Drive…':'Trying direct Google Drive download…'):(vi?'Đang kiểm tra file…':'Checking file…')}</small>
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
    <div style={{position:'sticky',bottom:0,zIndex:2,display:'grid',gap:8,padding:'10px 0',background:'var(--settings-surface, #f8f5ee)'}}>
    <button type="submit" disabled={!ready||busy} style={{padding:12,border:0,borderRadius:8,background:'#9d2831',color:'#fff',fontWeight:600}}>{busy?(vi?'Đang đồng bộ…':'Syncing…'):(vi?'Lưu và đồng bộ':'Save and sync')}</button>
    {status&&<p role="status" style={{overflowWrap:'anywhere',margin:0}}>{status}</p>}
    </div>
  </form>;
}
