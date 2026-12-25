import React, {useEffect,useMemo,useRef,useState} from 'react';
import {supabase} from '../../utils/supabase.js';
import {validateSnapshot,slotsFor,teachersFor,displayPeriods} from './model.mjs';
import './timetable.css';

export default function TimetablePage({currentUser,language='vi'}) {
  const vi=language==='vi',t=(a,b)=>vi?a:b;
  const [data,setData]=useState(null),[kind,setKind]=useState('teacher'),[entity,setEntity]=useState(''),[day,setDay]=useState('all'),[history,setHistory]=useState([]),[saved,setSaved]=useState(''),[busy,setBusy]=useState(false),[notice,setNotice]=useState('');
  const input=useRef(null), alive=useRef(true);
  async function refreshHistory(){
    if(!supabase)return;
    const {data:rows,error}=await supabase.from('pek_timetable_snapshots').select('id,week_id,week_label,exported_at').order('exported_at',{ascending:false}).limit(30);
    if(!alive.current)return;
    if(error){setNotice(t('Chưa truy cập được lịch sử Supabase; vẫn có thể mở JSON trên máy.','Cloud history unavailable; local JSON import still works.'));return;}
    setHistory(rows||[]);
  }
  useEffect(()=>{alive.current=true;refreshHistory();return()=>{alive.current=false;};},[currentUser?.id]);
  const entities=useMemo(()=>data?.entities.filter(e=>e.kind===kind)||[],[data,kind]);
  const current=entities.find(e=>e.id===entity)||entities[0],days=day==='all'?[2,3,4,5,6,7]:[Number(day)];
  const slots=useMemo(()=>data&&current?slotsFor(data,kind,current.id):[],[data,kind,current?.id]);
  const lookup=useMemo(()=>new Map(slots.map(r=>[`${r.day}:${r.session}:${r.period}`,r])),[slots]);
  const active=slots.filter(r=>!r.empty&&days.includes(r.day));
  function open(d){const valid=validateSnapshot(d);setData(valid);setKind(valid.scope.includes('teacher')?'teacher':'class');setEntity('');setDay('all');}
  async function importFile(event){
    const file=event.target.files?.[0];event.target.value='';
    if(!file)return;
    try{if(file.size>8000000)throw new Error('File vượt 8 MB.');open(JSON.parse(await file.text()));setSaved('');setNotice(t('Đã kiểm tra dữ liệu. Chưa gửi lên Supabase.','Validated locally. Not uploaded yet.'));}
    catch(error){setNotice(error.message);}
  }
  async function save(){
    if(!supabase||!data||busy)return;
    setBusy(true);setNotice('');
    try {
      const {data:auth,error:authError}=await supabase.auth.getUser();
      if(authError||!auth?.user||auth.user.id!==currentUser?.id)throw new Error(t('Phiên đăng nhập đã thay đổi; hãy tải lại trang.','Your session changed; reload the page.'));
      const {error}=await supabase.from('pek_timetable_snapshots').insert({owner_id:auth.user.id,week_id:data.week.id,week_label:data.week.name,exported_at:data.exportedAt,payload:data});
      if(error&&error.code!=='23505')throw error;
      if(!alive.current)return;
      setSaved(data.exportedAt);setNotice(t('Đã lưu vào lịch sử riêng của tài khoản.','Saved to your private account history.'));await refreshHistory();
    }catch(error){if(alive.current)setNotice(error.message||t('Không thể lưu.','Could not save.'));}
    finally{if(alive.current)setBusy(false);}
  }
  async function load(id){
    if(!id||!supabase||busy)return;
    setBusy(true);setNotice('');
    try{const {data:row,error}=await supabase.from('pek_timetable_snapshots').select('id,payload').eq('id',id).single();if(error)throw error;if(alive.current){open(row.payload);setSaved(row.payload.exportedAt);}}
    catch(error){if(alive.current)setNotice(error.message);}
    finally{if(alive.current)setBusy(false);}
  }
  return <section className="pek-timetable" aria-label={t('Thời khóa biểu PEK','PEK timetable')}>
    <header className="pek-timetable-heading"><div><a href="#/dashboard">{t('← Bảng điều khiển','← Dashboard')}</a><h1>{t('Thời khóa biểu','Timetable')}</h1><p>BRIAN SYNC · PEK</p></div><div className="pek-timetable-actions">
      <a href="https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3" target="_blank" rel="noreferrer">{t('Nguồn VietSchool','VietSchool source')} ↗</a>
      <button className="pek-primary" onClick={()=>input.current?.click()} disabled={busy}>{t('Nhập JSON','Import JSON')}</button><input hidden ref={input} type="file" accept=".json,application/json" onChange={importFile}/>
      {data&&<button onClick={save} disabled={busy||!supabase||saved===data.exportedAt}>{saved===data.exportedAt?t('Đã lưu','Saved'):t('Lưu lịch sử','Save history')}</button>}
    </div></header>
    <div className="pek-timetable-toolbar">
      <label>{t('Lịch sử đã lưu','Saved history')}<select disabled={busy} onChange={e=>load(e.target.value)} value={history.find(h=>h.exported_at===saved)?.id||''}><option value="">{t('Chọn bản TKB','Select a snapshot')}</option>{history.map(h=><option value={h.id} key={h.id}>{h.week_label} · {new Date(h.exported_at).toLocaleString(language==='vi'?'vi-VN':'en-GB',{timeZone:'Asia/Ho_Chi_Minh'})}</option>)}</select></label>
      {data&&<><label>{t('Xem theo','View by')}<select value={kind} onChange={e=>{setKind(e.target.value);setEntity('');}}>{data.scope.map(k=><option key={k} value={k}>{k==='teacher'?t('Giáo viên','Teacher'):t('Lớp học','Class')}</option>)}</select></label>
      <label>{kind==='teacher'?t('Giáo viên','Teacher'):t('Lớp học','Class')}<select value={current?.id||''} onChange={e=>setEntity(e.target.value)}>{entities.map(e=><option value={e.id} key={e.id}>{e.name}</option>)}</select></label>
      <label>{t('Thời gian','Time')}<select value={day} onChange={e=>setDay(e.target.value)}><option value="all">{t('Cả tuần','Whole week')}</option>{[2,3,4,5,6,7].map(d=><option key={d} value={d}>{t('Thứ','Day')} {d}</option>)}</select></label></>}
    </div>
    {notice&&<p className="pek-timetable-notice" role="status">{notice}</p>}
    {!data?<div className="pek-timetable-empty"><h2>{t('Chưa chọn thời khóa biểu','No timetable selected')}</h2><p>{t('Xuất JSON trên VietSchool bằng Brian Sync rồi nhập tại đây. Chỉ bản xuất đầy đủ mới được chấp nhận.','Export JSON from VietSchool with Brian Sync, then import it here. Only complete snapshots are accepted.')}</p></div>:<>
      <div className="pek-timetable-summary"><div><span>{data.week.name}</span><h2>{current?.name}</h2></div><div><strong>{active.length}</strong><small>{t('tiết có lịch','scheduled periods')}</small></div></div>
      <div className="pek-timetable-grid" style={{'--days':days.length}}>
      {days.map(d=><article key={d} className="pek-day"><h3>{t('Thứ','Day')} {d}</h3>
        {['S','C'].map(session=><section key={session} className="pek-session"><h4>{session==='S'?t('Sáng','Morning'):t('Chiều','Afternoon')}</h4>
        {displayPeriods(slots,session).map(period=>{const slot=lookup.get(`${d}:${session}:${period}`);const names=slot?teachersFor(data,slot):[];return <div key={period} className={'pek-period'+(slot&&!slot.empty?' has-lesson':'')}><span>{period}</span><div>{slot&&!slot.empty?<><strong>{slot.raw}</strong>{names.length>0&&<small>{names.join(' · ')}</small>}</>:<small>—</small>}</div></div>;})}</section>)}
      </article>)}
      </div>
      <p className="pek-timetable-footnote">{t('Hiển thị 4 tiết sáng và 3 tiết chiều; các tiết phát sinh có dữ liệu vẫn được giữ. Tên giáo viên chỉ hiển thị khi đối chiếu khớp chính xác với lịch giáo viên.','Four morning and three afternoon periods are shown; non-empty extra periods are retained. Teacher names appear only when an exact match exists.')}</p>
    </>}
  </section>;
}
