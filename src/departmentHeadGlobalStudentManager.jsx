import React, { useEffect, useMemo, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { RotateCcw, Search, ShieldCheck, Trash2, UsersRound, X, Plus, RefreshCw } from 'lucide-react';
import { getCurrentUser } from './utils/auth.js';
import { isDepartmentLeaderRole } from './utils/roles.js';
import { isSupabaseConfigured, supabase } from './utils/supabase.js';
import { currentSchoolYear } from './utils/gradebookAssignmentLifecycle.js';
import {
  loadMasterRosters, commitMasterMutation, masterStudentActive, masterActiveCount, masterStudentId,
} from './utils/schoolMasterRoster.js';
import './styles/DepartmentHeadGlobalStudentManager.css';

const HOST_ID = 'bes-department-head-global-student-manager';
const emptyForm = () => ({ code:'', fullName:'', birthDate:'', gender:'' });
const fold = value => String(value ?? '').normalize('NFD').replace(/[\u0300-\u036f]/g,'').replace(/đ/g,'d').replace(/Đ/g,'D').toLowerCase();

function StudentManagerPanel() {
  const [user,setUser] = useState(null);
  const [snapshot,setSnapshot] = useState(new Map());
  const [className,setClassName] = useState('');
  const [mode,setMode] = useState('active');
  const [query,setQuery] = useState('');
  const [selected,setSelected] = useState([]);
  const [message,setMessage] = useState('');
  const [warning,setWarning] = useState('');
  const [busy,setBusy] = useState(false);
  const [loaded,setLoaded] = useState(false);
  const [open,setOpen] = useState(false);
  const [adding,setAdding] = useState(false);
  const [form,setForm] = useState(emptyForm);
  const aliveRef = useRef(true);
  const year = currentSchoolYear();

  useEffect(() => {
    aliveRef.current = true;
    getCurrentUser().then(current => {
      if (aliveRef.current && current && isDepartmentLeaderRole(current.role)) setUser(current);
    }).catch(() => {});
    return () => { aliveRef.current = false; };
  }, []);

  async function refresh() {
    setLoaded(false); setBusy(true); setWarning(''); setSelected([]);
    try {
      const result = await loadMasterRosters(isSupabaseConfigured ? supabase : null,year);
      setSnapshot(result);
      setClassName(previous => result.has(previous) ? previous : [...result.keys()].sort((a,b)=>a.localeCompare(b,'vi',{numeric:true}))[0] || '');
      setLoaded(true);
      if (result.size !== 27) setWarning('Chưa đọc đủ 27 lớp chuẩn. Kiểm tra quyền và danh sách trước khi thêm học sinh.');
    } catch(error) {
      setSnapshot(new Map()); setClassName('');
      setWarning(error.message || 'Không đọc được danh sách chuẩn.');
    } finally { setBusy(false); }
  }

  const currentClass = snapshot.get(className);
  const students = currentClass?.students || [];
  const visible = useMemo(() => students.filter(student => {
    if ((mode === 'active') !== masterStudentActive(student)) return false;
    return fold([student.fullName,student.code].join(' ')).includes(fold(query));
  }), [currentClass,mode,query]);
  useEffect(() => { setSelected([]); setAdding(false); }, [className,mode,query]);

  if (!user || !isDepartmentLeaderRole(user.role)) return null;

  async function commit(operation) {
    if (!loaded || !currentClass || busy) return;
    setBusy(true); setWarning(''); setMessage('');
    try {
      const result = await commitMasterMutation(supabase,user,year,snapshot,className,operation);
      setSnapshot(result.snapshot); setSelected([]); setAdding(false); setForm(emptyForm());
      const label = {add:'thêm',delete:'xóa khỏi danh sách',restore:'khôi phục'}[operation.type];
      setMessage('Đã '+label+' '+result.changed+' học sinh lớp '+className+' trên danh sách chuẩn.');
      window.dispatchEvent(new CustomEvent('bes-class-roster-updated',{detail:{className,schoolYear:year}}));
      window.dispatchEvent(new CustomEvent('bes-school-class-registry-updated',{detail:{className,action:operation.type}}));
    } catch(error) {
      setWarning(error.message || 'Không thể lưu danh sách chuẩn.');
      setLoaded(false);
    } finally { setBusy(false); }
  }

  const allSelected = visible.length > 0 && visible.every(row => selected.includes(masterStudentId(row)));
  const toggleAll = () => setSelected(allSelected ? [] : visible.map(masterStudentId).filter(Boolean));
  const inactiveCount = rows => rows.filter(row => !masterStudentActive(row)).length;
  const patchForm = (field,value) => setForm(previous => ({...previous,[field]:value}));
  const selectedValid = loaded && !busy && selected.length > 0;
  const changeStatus = () => {
    const type = mode === 'active' ? 'delete' : 'restore';
    if (!selectedValid || !window.confirm((type === 'delete'?'Xóa khỏi danh sách đang học':'Khôi phục vào danh sách đang học')+' '+selected.length+' học sinh lớp '+className+'? Dữ liệu lịch sử không bị xóa.')) return;
    commit({type,ids:selected});
  };

  return <section className="dhsm-shell" aria-label="Quản lý học sinh toàn trường cho TTCM">
    <header className="dhsm-header">
      <div><span><ShieldCheck /> QUYỀN TTCM</span><h2>Quản lý học sinh toàn trường</h2><p>Thêm, xóa mềm và khôi phục từ danh sách chuẩn dùng chung; không xóa điểm hay lịch sử học tập.</p></div>
      <button type="button" className="dhsm-open" onClick={() => {setOpen(true);refresh();}}><UsersRound /> Quản lý học sinh toàn trường</button>
    </header>
    {open && <div className="dhsm-backdrop" role="presentation" onMouseDown={event=>{if(event.target===event.currentTarget&&!busy)setOpen(false);}}>
      <section className="dhsm-dialog" role="dialog" aria-modal="true" aria-label="Quản lý học sinh toàn trường">
        <header><div><span>DANH SÁCH CHUẨN · {year}</span><h3>{className ? 'Lớp '+className : 'Quản lý học sinh'}</h3></div><button type="button" className="dhsm-close" disabled={busy} onClick={()=>setOpen(false)} aria-label="Đóng"><X /></button></header>
        {message && <div className="dhsm-message" role="status">{message}</div>}
        {warning && <div className="dhsm-warning" role="alert">{warning}</div>}
        <div className="dhsm-controls">
          <label><span>Lớp</span><select value={className} disabled={!loaded||busy} onChange={event=>setClassName(event.target.value)}>
            {[...snapshot.values()].sort((a,b)=>a.class_name.localeCompare(b.class_name,'vi',{numeric:true})).map(row=><option key={row.class_name} value={row.class_name}>{row.class_name} · {masterActiveCount(row.students)} đang học · {inactiveCount(row.students)} ngừng học</option>)}
          </select></label>
          <label className="dhsm-search"><Search /><input value={query} disabled={busy} onChange={event=>setQuery(event.target.value)} placeholder="Tìm theo họ tên, mã học sinh…" /></label>
          <button type="button" disabled={busy} onClick={refresh}><RefreshCw /> Tải lại</button>
        </div>
        <div className="dhsm-tabs">
          <button type="button" disabled={busy} className={mode==='active'?'is-active':''} onClick={()=>setMode('active')}>Đang học ({masterActiveCount(students)})</button>
          <button type="button" disabled={busy} className={mode==='deleted'?'is-active':''} onClick={()=>setMode('deleted')}>Ngừng học / đã xóa ({inactiveCount(students)})</button>
        </div>
        <div className="dhsm-bulk">
          <label><input type="checkbox" checked={allSelected} disabled={!loaded||!visible.length||busy} onChange={toggleAll}/> Chọn tất cả đang hiển thị</label>
          <span>Đã chọn <b>{selected.length}</b></span>
          <button type="button" disabled={!selected.length||busy} onClick={()=>setSelected([])}>Bỏ chọn</button>
          <button type="button" disabled={!loaded||busy||snapshot.size!==27||!className} onClick={()=>setAdding(value=>!value)}><Plus /> Thêm học sinh</button>
          <button type="button" className={mode==='active'?'danger':'restore'} disabled={!selectedValid} onClick={changeStatus}>{mode==='active'?<Trash2/>:<RotateCcw/>} {mode==='active'?'Xóa khỏi lớp':'Khôi phục'} ({selected.length})</button>
        </div>
        {adding && <form className="dhsm-controls" onSubmit={event=>{event.preventDefault();commit({type:'add',student:form});}}>
          <label><span>Mã học sinh *</span><input required disabled={busy} value={form.code} onChange={event=>patchForm('code',event.target.value)}/></label>
          <label><span>Họ và tên *</span><input required disabled={busy} value={form.fullName} onChange={event=>patchForm('fullName',event.target.value)}/></label>
          <label><span>Ngày sinh</span><input type="date" disabled={busy} value={form.birthDate} onChange={event=>patchForm('birthDate',event.target.value)}/></label>
          <label><span>Giới tính</span><select disabled={busy} value={form.gender} onChange={event=>patchForm('gender',event.target.value)}><option value="">Chưa khai báo</option><option>Nam</option><option>Nữ</option></select></label>
          <button type="submit" disabled={!loaded||busy||!form.code.trim()||!form.fullName.trim()}>Lưu học sinh</button>
          <button type="button" disabled={busy} onClick={()=>setAdding(false)}>Hủy</button>
        </form>}
        <div className="dhsm-table-wrap"><table className="dhsm-table">
          <thead><tr><th>Chọn</th><th>Học sinh</th><th>Mã HS</th><th>Ngày sinh</th><th>Trạng thái</th></tr></thead>
          <tbody>{visible.map((student,index)=>{
            const id = masterStudentId(student);
            return <tr key={id||index} className={selected.includes(id)?'is-selected':''}>
              <td><input type="checkbox" aria-label={'Chọn '+student.fullName} checked={selected.includes(id)} disabled={!loaded||busy||!id} onChange={()=>setSelected(current=>current.includes(id)?current.filter(value=>value!==id):[...current,id])}/></td>
              <td><b>{student.fullName}</b><small>{student.gender||''}</small></td><td>{student.code||'—'}</td><td>{student.birthDate||'—'}</td>
              <td>{masterStudentActive(student)?<em className="is-active">Đang học</em>:<em className="is-deleted">Ngừng học</em>}</td>
            </tr>;
          })}{!visible.length&&<tr><td colSpan="5" className="dhsm-empty">{busy?'Đang tải…':!loaded?'Chưa đọc được danh sách chuẩn.':'Không có học sinh phù hợp.'}</td></tr>}</tbody>
        </table></div>
        <footer><span>{busy?'Đang xử lý…':'Chỉ cập nhật danh sách chuẩn; không xóa điểm số, rèn luyện hay điểm danh.'}</span><button type="button" disabled={busy} onClick={()=>setOpen(false)}>Đóng</button></footer>
      </section>
    </div>}
  </section>;
}

let host = null;
let root = null;
let scheduled = false;

function isOverviewActive(shell) {
  const active = shell?.querySelector('.bt-tabs button.is-active');
  return !active || /tổng quan/i.test(active.textContent || '');
}

function ensureHost() {
  scheduled = false;
  const shell = document.querySelector('.bt-shell');
  if (!shell) {
    if (host) host.hidden = true;
    return;
  }
  const registryHost = document.getElementById('bes-school-class-registry-host');
  const content = shell.querySelector('.bt-content');
  const anchor = registryHost || content;
  if (!anchor) return;
  if (!host) {
    host = document.createElement('div');
    host.id = HOST_ID;
    root = createRoot(host);
    root.render(<StudentManagerPanel />);
  }
  if (host.parentElement !== shell || host.previousElementSibling !== anchor) {
    anchor.insertAdjacentElement('afterend', host);
  }
  host.hidden = !isOverviewActive(shell);
}

function scheduleEnsure() {
  if (scheduled) return;
  scheduled = true;
  requestAnimationFrame(ensureHost);
}

const observer = new MutationObserver(scheduleEnsure);
observer.observe(document.documentElement, { childList: true, subtree: true, attributes: true, attributeFilter: ['class'] });
window.addEventListener('hashchange', scheduleEnsure);
document.addEventListener('click', scheduleEnsure, true);
window.setInterval(scheduleEnsure, 1200);
scheduleEnsure();

