// Local test fixture only. Never added to the production Vite entry.
import React,{lazy,Suspense,useState} from 'react';
import {createRoot} from 'react-dom/client';
import '../../src/index.css';
import BrianOS3Workspace from '../../src/features/brian-os/BrianOS3Workspace.jsx';
const Board=lazy(()=>import('../../src/components/BrianBoard/BrianBoard.jsx'));
const Focus=lazy(()=>import('../../src/components/BrianFocus/BrianFocus.jsx'));
const user={id:'bos3-local-qa',name:'Kiểm thử cục bộ',role:'admin',provider:'supabase',approved:true,permissions:{mode:'all',allowed:[]}};
function Fixture(){const [classic,setClassic]=useState(false);return <>{classic?<div style={{padding:20}}>Bản QA cục bộ · giao diện Brian OS gốc không được mô phỏng tại đây. <button onClick={()=>setClassic(false)}>Trở lại 3.0</button></div>:<BrianOS3Workspace currentUser={user} language="vi" appVisibility={{snapshot:null}} now={Date.now()} weather={{city:'Huế',temp:null}} onClassic={()=>setClassic(true)} onLogout={()=>{}}/>}<Suspense fallback={null}><Board currentUser={user} language="vi"/><Focus currentUser={user} language="vi" dockManaged/></Suspense></>}
createRoot(document.getElementById('root')).render(<Fixture/>);
