import React,{useRef,useState} from 'react';
import {importSelectedExports,sourceFor} from './exportBridge.js';
export default function WorkspaceExportEntry({currentUser,route,tool,language='vi'}){
 const input=useRef(null);const [busy,setBusy]=useState(false),[message,setMessage]=useState(''),[count,setCount]=useState(0);
 const source=sourceFor(route,tool);
 const tr=(vi,en)=>language==='en'?en:vi;
 if(!source||!currentUser||currentUser.approved===false)return null;
 const choose=async e=>{
  const files=[...e.target.files];e.target.value='';if(!files.length||busy)return;
  if(!window.confirm(tr('Nhập các tệp đã chọn vào Workspace riêng trên thiết bị này? Các tệp xuất từ ứng dụng không được tự động sao lưu lên Drive.','Import selected files into your private Workspace on this device? App exports are not automatically backed up to Drive.')))return;
  setBusy(true);setMessage('');setCount(0);
  try{const result=await importSelectedExports(currentUser,source,files);setCount(result.added.length);setMessage(tr('Đã nhập: ','Imported: ')+result.added.length+' · '+tr('Bỏ qua: ','Skipped: ')+result.skipped.length);}
  catch(e){setMessage(e.message||String(e));}finally{setBusy(false);}
 };
 return <div className="av-workspace-export-entry" style={{display:'flex',justifyContent:'flex-end',alignItems:'center',flexWrap:'wrap',gap:8,padding:'5px 12px',fontSize:12}}>
 <input ref={input} type="file" multiple hidden onChange={choose}/>
 <button type="button" disabled={busy} onClick={()=>input.current?.click()} style={{font:'inherit',border:'1px solid #d8d1c3',borderRadius:5,background:'#fffdf7',color:'#173644',padding:'6px 10px',cursor:'pointer'}}>{tr('Nhập tệp xuất vào Workspace','Import exports to Workspace')}</button>
 {message&&<span role="status">{message}</span>}{count>0&&<a href="#/workspace">{tr('Mở Workspace','Open Workspace')}</a>}
 </div>;
}
