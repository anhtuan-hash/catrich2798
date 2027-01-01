import React from 'react';
import {createRoot} from 'react-dom/client';
import {BrianOSSurface} from '../../src/features/brian-os/BrianOS.jsx';
const params=new URLSearchParams(location.search);
const hidden=new Set((params.get('hide')||'').split(',').filter(Boolean));
const allowed=id=>!hidden.has(id);
const language=params.get('lang')==='en'?'en':'vi';
const activate=(id)=>{document.documentElement.dataset.lastAction=id;};
createRoot(document.getElementById('root')).render(
 <div className="app-shell" data-route="brian-os" data-brian-os-active="true">
  <BrianOSSurface language={language} now={Date.UTC(2027,0,1,2,33)}
    weather={{city:'Huế',temp:params.has('noWeather')?null:24}} allowed={allowed}
    activate={activate} onLogout={()=>activate('logout')}/>
 </div>
);
