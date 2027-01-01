import '../../src/index.css';
import '../../src/styles/GlobalDocumentFlow.css';
import '../../src/styles/v1093.css';
import '../../src/styles/v1095.css';
import '../../src/styles/v1096.css';
import '../../src/styles/v1097.css';
import '../../src/styles/v1098.css';
import '../../src/styles/v1099.css';
import '../../src/styles/v1120.css';
import '../../src/styles/v1131.css';
import '../../src/styles/v1132.css';
import '../../src/styles/v1133.css';
import '../../src/styles/v1136.css';
import '../../src/styles/v1137.css';
import '../../src/styles/v1154.css';
import '../../src/styles/v1158.css';
import '../../src/styles/v1159.css';
import '../../src/styles/GlobalMotionSystem.css';
import '../../src/styles/GlobalFontSystem.css';
import '../../src/styles/GlobalRegionalFontSystem.css';
import '../../src/styles/GlobalOuterHorizontalAlignment.css';
import '../../src/styles/ThreeFloatingActions.css';
import '../../src/styles/UnifiedBubbleMotion.css';
import '../../src/styles/BrianFloatingGlow.css';
import '../../src/features/christmas/christmas.css';
import '../../src/features/christmas/christmas-layout.css';
import '../../src/features/hue-editorial/shell.css';
import '../../src/features/hue-editorial/surfaces.css';
import '../../src/features/hue-editorial/workspaces.css';
import '../../src/features/hue-editorial/heroes.css';
import '../../src/features/hue-editorial/full-frame-heroes.css';
import '../../src/features/hue-editorial/dashboard-hero-geometry.css';
import '../../src/features/hue-editorial/morphing-hero.css';
import '../../src/styles/hide-conduct-period.css';
import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrianOSSurface} from '../../src/features/brian-os/BrianOS.jsx';
import BrianOSThemeSettings from '../../src/features/brian-os/BrianOSThemeSettings.jsx';
import {useBrianOSTheme} from '../../src/features/brian-os/useBrianOSTheme.js';
import {applyRegionalFontSettings} from '../../src/utils/globalRegionalFontSystem.js';
import {writeBrianOSTheme} from '../../src/features/brian-os/theme.mjs';
const params=new URLSearchParams(location.search);
const user={id:params.get('user')||'qa-user',name:params.get('name')||'Nguyễn Minh An',provider:'supabase',approved:true,role:'admin'};
const hidden=new Set((params.get('hide')||'').split(',').filter(Boolean));
const allowed=id=>!hidden.has(id);
const language=params.get('lang')==='en'?'en':'vi';
if(params.has('theme'))writeBrianOSTheme(user.id,{theme:params.get('theme'),motion:params.get('motion')!=='off'},localStorage);
if(params.has('font'))applyRegionalFontSettings({brianOs:params.get('font')},{persist:false,broadcast:false});
const activate=(id)=>{document.documentElement.dataset.lastAction=id;};
function Fixture(){
 const [preference,setTheme]=useBrianOSTheme(user.id);
 return <div className="app-shell metro-shell metro-clean-system" data-route="brian-os" data-brian-os-active="true" data-page-flow="specialized">
  {params.has('font')?<p data-font-probe style={{fontFamily:'monospace'}}>Unrelated text</p>:null}
  {params.has('settings')?<BrianOSThemeSettings currentUser={user} language={language}/>:null}
  <main id="bes-main-content" className="wp8-page-stage"><div className="bqa-content-safe-frame"><BrianOSSurface currentUser={user} setTheme={setTheme} loadSnapshot={async()=>({generatedAt:"2027-01-01T02:33:00Z",timeline:[{id:"event",mine:true,route:"work-hub",title:"Họp chuyên môn",date:"2027-01-01T10:00:00+07:00"}],attention:[{id:"task",mine:true,route:"work-hub",title:"Báo cáo tổ tháng 1",date:"2027-01-01T12:00:00+07:00",priority:"high"},{id:"other",mine:false,route:"work-hub",title:"Other account task",date:"2027-01-01"}],notifications:[{id:"note",user_id:user.id,item_id:"task",title:"Nhắc báo cáo",body:"Nguồn thử nghiệm",created_at:"2027-01-01T02:00:00Z"},{id:"private",user_id:"other-private",title:"Other account notification"}],continueItems:[{id:"continue",target:"#/homeroom",title:"Bản nháp chủ nhiệm"}]})} canOpenItem={item=>item.route==="work-hub"?allowed("team"):item.target==="#/homeroom"?allowed("homeroom"):false} openItem={item=>activate(item.route||item.target)} preference={preference} language={language} now={Date.UTC(2027,0,1,2,33)} weather={{city:'Huế',temp:params.has('noWeather')?null:24}} allowed={allowed} activate={activate} onLogout={()=>activate('logout')}/></div></main>
 </div>
}
createRoot(document.getElementById('root')).render(<Fixture/>);
