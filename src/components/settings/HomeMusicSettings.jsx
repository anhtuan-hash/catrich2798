import React,{useEffect,useMemo,useRef,useState} from 'react';
import {isAdminRole} from '../../utils/roles.js';
import {supabase} from '../../utils/supabase.js';
import {DEFAULT_MUSIC,loadMusic,acceptMusicConfig,parseDriveTrack,driveNativeAudioSources,normalizeMusic,DRIVE_MUSIC_API_KEY,previewMusicLinkImport,MAX_MUSIC_TRACKS} from '../../utils/homeMusicConfig.js';
import {loadDriveAudioBlob,describeDriveAudioError} from '../../utils/driveAudioFallback.js';
const fieldStyle={padding:10,border:'1px solid #a8a8a8',borderRadius:8,background:'transparent',color:'inherit',width:'100%',minWidth:0};
export default function HomeMusicSettings({currentUser,language='vi'}){
  const vi=language!=='en';
  const [config,setConfig]=useState(DEFAULT_MUSIC),[rows,setRows]=useState(['']),[status,setStatus]=useState(''),[ready,setReady]=useState(false),[busy,setBusy]=useState(false),[test,setTest]=useState(null);
  const [bulkOpen,setBulkOpen]=useState(false),[bulkText,setBulkText]=useState(''),[bulkNotice,setBulkNotice]=useState('');
  const bulkPreview=useMemo(()=>previewMusicLinkImport(bulkText,rows),[bulkText,rows]);
  const tester=useRef(null),testSession=useRef(null),testId=useRef(0);
  const draftKey='av-music-draft-v1:'+String(currentUser?.id||currentUser?.email||'admin');
  const dirty=useRef(false);
  const [restored,setRestored]=useState(false);
  const [resultByTrack,setResultByTrack]=useState({});
  function recordTest(track,result){setResultByTrack(old=>({...old,[track]:result}));}
  function readDraft(){try{const d=JSON.parse(sessionStorage.getItem(draftKey)||'null');return d&&Array.isArray(d.rows)?d:null;}catch{return null;}}
  function markDirty(){dirty.current=true;setStatus('');}
  useEffect(()=>{if(ready&&dirty.current&&isAdminRole(currentUser?.role)){try{sessionStorage.setItem(draftKey,JSON.stringify({rows,config}));}catch{}}},[ready,rows,config,draftKey,currentUser?.role]);
  function releaseTest(){const session=testSession.current;testSession.current=null;if(session){session.controller.abort();if(session.blobUrl)URL.revokeObjectURL(session.blobUrl);}if(tester.current){tester.current.pause();tester.current.removeAttribute('src');tester.current.load();}}
  useEffect(()=>{let alive=true;loadMusic().then(c=>{if(alive){const d=readDraft();if(d&&isAdminRole(currentUser?.role)){dirty.current=true;setConfig({...c,...d.config});setRows(d.rows.length?d.rows:['']);setRestored(true);}else{setConfig(c);setRows(c.tracks.length?c.tracks:['']);}setReady(true)}}).catch(()=>{if(alive)setStatus(vi?'Không tải được cấu hình. Hãy tải lại trang.':'Configuration unavailable. Reload the page.')});return()=>{alive=false}},[vi]);
  useEffect(()=>()=>releaseTest(),[]);
  const change=(key,value)=>{markDirty();setConfig(old=>({...old,[key]:value}));};
  const stopTest=()=>{releaseTest();setTest(null);};
  const checkTrack=(row,i)=>{
    const sources=driveNativeAudioSources(row),source=sources[0];
    if(!source){setStatus(!DRIVE_MUSIC_API_KEY?(vi?'Chưa cấu hình Google Drive API cho website.':'Google Drive API key not configured.'):(vi?'Link Google Drive không hợp lệ.':'Invalid Google Drive file link.'));return;}
    stopTest();const id=++testId.current;testSession.current={id,controller:new AbortController(),fallback:0,sources,blobUrl:null,track:row,expectedSource:source};setTest({id,row:i,source,state:'loading'});
  };
  async function testFailed(id,source){
    const session=testSession.current;
    if(!session||session.id!==id||session.expectedSource!==source)return;
    if(session.fallback+1<session.sources.length){
      const alternate=session.sources[++session.fallback];
      session.expectedSource=alternate;setTest(old=>old?.id===id?{...old,source:alternate,state:'loading'}:old);return;
    }
    if(session.fallback===session.sources.length){if(session.blobUrl){recordTest(session.track,'decode');setTest(old=>old?.id===id?{...old,state:'error',code:'decode'}:old);}return;}
    session.fallback=session.sources.length;
    setTest(old=>old?.id===id?{...old,state:'fallback'}:old);
    try{
      const blob=await loadDriveAudioBlob(session.track,session.controller.signal);
      if(testSession.current!==session)return;
      session.blobUrl=URL.createObjectURL(blob);session.expectedSource=session.blobUrl;
      setTest(old=>old?.id===id?{...old,source:session.blobUrl,state:'loading'}:old);
    }catch(error){if(testSession.current===session){recordTest(session.track,error.code||'network');setTest(old=>old?.id===id?{...old,state:'error',code:error.code||'network'}:old);}}
  }
  useEffect(()=>{
    if(test?.state!=='loading')return;
    const timer=setTimeout(()=>testFailed(test.id,test.source),15000);
    return()=>clearTimeout(timer);
  },[test?.id,test?.source,test?.state]);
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
      dirty.current=false;try{sessionStorage.removeItem(draftKey);}catch{}setRestored(false);acceptMusicConfig(result.config);setConfig(result.config);setRows(result.config.tracks.length?result.config.tracks:['']);
      setStatus(vi?'Đã lưu và đồng bộ. Không cần triển khai lại website.':'Saved and synced. No redeployment required.');
    }catch(e){setStatus(e.message||'Publish failed');}finally{setBusy(false);}
  };
  function importLinks(){
    if(!ready||busy||!bulkText.trim())return;
    const result=previewMusicLinkImport(bulkText,rows);
    if(result.added||result.upgraded){
      markDirty();stopTest();setRows(result.rows.length?result.rows:['']);
    }
    setBulkText([...result.invalid,...result.overflow].join('\n'));
    setBulkNotice(vi?`Đã thêm ${result.added} bài · Bổ sung khóa truy cập ${result.upgraded} · Bỏ qua ${result.duplicates} link trùng.`:`Added ${result.added} tracks · Updated ${result.upgraded} access keys · Skipped ${result.duplicates} duplicates.`);
  }
  if(!isAdminRole(currentUser?.role))return null;
  return <form onSubmit={save} className="settings-m3-card" style={{display:'grid',gap:16,padding:20}}>
    <div><small>AUGUSTVERSE MUSIC</small><h3>{vi?'Nhạc nền toàn website':'Sitewide background music'}</h3></div>
    <div style={{display:'grid',gap:8}}>
      <div style={{display:'flex',alignItems:'center',justifyContent:'space-between',gap:8,flexWrap:'wrap'}}>
        <strong>{vi?'Danh sách phát Google Drive':'Google Drive playlist'}</strong>
        <button type="button" aria-expanded={bulkOpen} aria-controls="av-music-bulk" disabled={!ready||busy} onClick={()=>setBulkOpen(v=>!v)} style={{padding:'8px 12px',border:'1px solid #d8c5bc',borderRadius:7,background:'#f5eae5',color:'#9d2831',fontWeight:650}}>{vi?'Nhập nhiều link':'Import multiple links'}</button>
      </div>
      {bulkOpen&&<section id="av-music-bulk" style={{display:'grid',gap:10,padding:12,border:'1px solid #d9d0c2',borderRadius:8,background:'var(--settings-surface,#fffdf8)'}}>
        <label htmlFor="av-music-bulk-text" style={{fontWeight:650}}>{vi?'Dán danh sách link Google Drive':'Paste Google Drive links'}</label>
        <textarea id="av-music-bulk-text" rows={6} value={bulkText} onChange={e=>{setBulkText(e.target.value);setBulkNotice('')}} disabled={!ready||busy} placeholder={vi?'Mỗi dòng một link, hoặc cách nhau bằng khoảng trắng.':'One link per line, or separated by spaces.'} style={{...fieldStyle,resize:'vertical',font:'inherit',lineHeight:1.5}}/>
        <small>{vi?`Tối đa ${MAX_MUSIC_TRACKS} bài. Chỉ thêm vào danh sách nháp; nhấn Lưu và đồng bộ để áp dụng.`:`Up to ${MAX_MUSIC_TRACKS} tracks. Adds to the draft only; select Save and sync to apply.`}</small>
        {bulkText.trim()&&<div role="status" style={{display:'flex',gap:8,flexWrap:'wrap',fontSize:12}}>
          <span style={{color:'#276348'}}>{vi?'Thêm mới':'New'}: {bulkPreview.added}</span>
          <span>{vi?'Trùng':'Duplicates'}: {bulkPreview.duplicates}</span>
          <span>{vi?'Bổ sung khóa':'Key updates'}: {bulkPreview.upgraded}</span>
          <span style={{color:'#9d2831'}}>{vi?'Không hợp lệ':'Invalid'}: {bulkPreview.invalid.length}</span>
          <span style={{color:'#9d2831'}}>{vi?'Vượt giới hạn':'Over limit'}: {bulkPreview.overflow.length}</span>
        </div>}
        <div style={{display:'flex',justifyContent:'flex-end',gap:8,flexWrap:'wrap'}}>
          <button type="button" onClick={()=>{setBulkText('');setBulkNotice('')}} disabled={busy||!bulkText} style={{padding:'8px 12px',border:'1px solid #d9d0c2',borderRadius:7,background:'transparent',color:'inherit'}}>{vi?'Xóa nội dung dán':'Clear paste'}</button>
          <button type="button" onClick={importLinks} disabled={!ready||busy||!(bulkPreview.added||bulkPreview.upgraded||bulkPreview.duplicates)} style={{padding:'8px 14px',border:0,borderRadius:7,background:'#9d2831',color:'#fff',fontWeight:650}}>{vi?'Thêm vào danh sách':'Add to playlist'}</button>
        </div>
        {bulkNotice&&<small role="status" style={{color:'#276348'}}>{bulkNotice}</small>}
        {(bulkPreview.invalid.length>0||bulkPreview.overflow.length>0)&&<small>{vi?'Link lỗi hoặc vượt giới hạn sẽ được giữ trong ô dán để chỉnh sửa.':'Invalid or over-limit links remain in the paste box for correction.'}</small>}
      </section>}
      {restored&&<small role="status">{vi?'Đã khôi phục bản nháp chưa lưu trên trình duyệt này.':'Recovered unsaved playlist draft on this browser.'}</small>}
      {!DRIVE_MUSIC_API_KEY&&<p role="status">{vi?'Chưa cấu hình API key Google Drive. Website sẽ thử phát qua đường tải công khai.':'Google Drive API key is not configured. Public download playback will be attempted.'}</p>}
      {rows.map((row,i)=><div key={i} style={{display:'flex',alignItems:'center',gap:6,flexWrap:'wrap'}}>
        <input style={{...fieldStyle,flex:'1 1 170px',width:'auto'}} type="url" aria-label={(vi?'Link bài ':'Track URL ')+(i+1)} placeholder="https://drive.google.com/file/d/…/view" value={row} onChange={e=>{markDirty();stopTest();setRows(old=>old.map((x,j)=>j===i?e.target.value:x))}}/>
        <button type="button" onClick={()=>checkTrack(row,i)} disabled={!parseDriveTrack(row)}>{vi?'Thử':'Test'}</button>
        {resultByTrack[row]&&<small style={{color:resultByTrack[row]==='ready'?'#276348':'#9d2831'}} title={resultByTrack[row]==='ready'?(vi?'Đọc được âm thanh':'Audio ready'):describeDriveAudioError(resultByTrack[row],vi)}>{resultByTrack[row]==='ready'?'✓':'!'}</small>}
        <button type="button" aria-label={vi?'Xóa bài':'Remove track'} onClick={()=>{markDirty();stopTest();setRows(old=>old.length===1?['']:old.filter((_,j)=>j!==i))}}>×</button>
      </div>)}
      <button type="button" disabled={rows.length>=MAX_MUSIC_TRACKS||busy||!ready} onClick={()=>{markDirty();setRows(old=>[...old,'']);}}>{vi?'+ Thêm bài hát':'+ Add track'}</button>
      {test&&<div style={{display:'grid',gap:5}}>
        {test.state!=='error'&&<audio key={test.id+'-'+test.source} ref={tester} src={test.source} preload="metadata" controls onLoadedMetadata={e=>{if(Number.isFinite(e.currentTarget.duration)&&e.currentTarget.duration>0){recordTest(rows[test.row],'ready');setTest(old=>old?.id===test.id&&old.source===test.source?{...old,state:'ready'}:old);}else testFailed(test.id,test.source);}} onError={()=>testFailed(test.id,test.source)}/>}
        {test.state==='error'&&<a href={parseDriveTrack(rows[test.row])?.url} target="_blank" rel="noopener noreferrer">{vi?'Mở file gốc trên Google Drive để kiểm tra quyền truy cập':'Open original Drive file to verify access'}</a>}
        <small role="status">{test.state==='ready'?(vi?'Đã đọc được âm thanh. Nhấn phát để thử.':'Audio metadata loaded. Press play to test.'):test.state==='error'?describeDriveAudioError(test.code,vi):test.state==='fallback'?(vi?'Đang thử tải trực tiếp từ Google Drive…':'Trying direct Google Drive download…'):(vi?'Đang kiểm tra file…':'Checking file…')}</small>
        <button type="button" onClick={stopTest}>{vi?'Đóng thử nhạc':'Close test'}</button>
      </div>}
    </div>
    {[
      ['enabled',vi?'Kích hoạt âm nhạc':'Enable music'],
      ['guest',vi?'Áp dụng cho khách chưa đăng nhập':'Allow guests'],
      ['shuffle',vi?'Phát ngẫu nhiên':'Shuffle'],
      ['loop',vi?'Lặp lại danh sách phát':'Repeat playlist']
    ].map(([key,label])=><label key={key} style={{display:'flex',gap:10,alignItems:'center'}}><input type="checkbox" checked={config[key]} onChange={e=>change(key,e.target.checked)}/>{label}</label>)}
    <p style={{fontSize:12}}>{vi?'Nhạc chỉ phát khi người dùng chủ động nhấn Phát.':'Music starts only after an explicit Play action.'}</p>
    <div style={{display:'grid',gap:6}}><strong>{vi?'Âm lượng theo trang':'Volume by page'}</strong><span>{vi?'Trang chủ: 100% · Trang làm việc: 25%':'Home: 100% · Work pages: 25%'}</span><small>{vi?'Tự chuyển âm lượng mượt trong 1,5 giây, không gián đoạn bài hát.':'Smooth 1.5-second volume transitions without interrupting the track.'}</small></div>
    <p style={{fontSize:12}}>{vi?'Chỉ nhập file nhạc bạn có quyền phát công khai, bật quyền Bất kỳ ai có đường liên kết và cho phép tải xuống. Dữ liệu nhạc truyền trực tiếp từ Google Drive, không qua máy chủ Augustverse.':'Use only audio you are authorized to share publicly. Enable Anyone with the link and downloads. Audio is delivered directly from Google Drive, not Augustverse servers.'}</p>
    <div style={{position:'sticky',bottom:0,zIndex:2,display:'grid',gap:8,padding:'10px 0',background:'var(--settings-surface, #f8f5ee)'}}>
    <button type="submit" disabled={!ready||busy} style={{padding:12,border:0,borderRadius:8,background:'#9d2831',color:'#fff',fontWeight:600}}>{busy?(vi?'Đang đồng bộ…':'Syncing…'):(vi?'Lưu và đồng bộ':'Save and sync')}</button>
    {status&&<p role="status" style={{overflowWrap:'anywhere',margin:0}}>{status}</p>}
    </div>
  </form>;
}
