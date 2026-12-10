import React from 'react';

const COLORS={
  10:{ink:'#63366e',edge:'#866195',paper:'#ead9ee',flower:'#93629e',light:'#e9c4ec'},
  11:{ink:'#a61e29',edge:'#b52c2c',paper:'#f7dfca',flower:'#c73c36',light:'#ffd5a8'},
  12:{ink:'#245e48',edge:'#447b62',paper:'#dce9d7',flower:'#427d60',light:'#cce9d0'}
};
const pivot=[180,218],r=179,inner=57,half=70;
const point=(radius,angle)=>[pivot[0]+radius*Math.sin(angle*Math.PI/180),pivot[1]-radius*Math.cos(angle*Math.PI/180)];
const xy=p=>p.map(n=>n.toFixed(2)).join(' ');
const arc=radius=>`M ${xy(point(radius,-half))} A ${radius} ${radius} 0 0 1 ${xy(point(radius,half))}`;
const paperPath=`${arc(r)} L ${xy(point(inner,half))} A ${inner} ${inner} 0 0 0 ${xy(point(inner,-half))} Z`;
const fullPath=`${arc(r)} L 180 218 Z`;
const ribs=Array.from({length:19},(_,i)=>-half+i*140/18);
const leaf=(x,y,a,l=18)=>`M ${x} ${y} q ${l*.48} ${-l*.44} ${l} 0 q ${-l*.52} ${l*.3} ${-l} 0 Z`;
const shade=(hex,f)=>'#'+[1,3,5].map(i=>Math.round(Math.min(255,parseInt(hex.slice(i,i+2),16)*f)).toString(16).padStart(2,'0')).join('');
function Flower({x,y,s=1,color,rotate=0}){
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${s})`}>
    {Array.from({length:5},(_,i)=><g key={i} transform={`rotate(${i*72})`}><path d="M0 0C-2.3 -1.3 -5.2 -4.1 -3.9 -6.9C-2.9 -9.5 -.5 -8.3 0 -7.3C1.2 -9.7 4.6 -8.6 4.6 -5.8C4.6 -3.1 1.8 -1.1 0 0Z" fill={shade(color,.83+i*.08)}/><path d="M0 -.6Q-2.5 -3.6 -2 -6.7M.4 -1.1Q2.7 -4.1 2.4 -6" fill="none" stroke="#ffe8d0" strokeWidth=".37" opacity=".65"/><path d="M-3.5 -6.8Q-2.8 -8.9 -.3 -7.5" stroke="#fff5db" strokeWidth=".6" opacity=".75"/></g>)}
    <circle r="2.2" fill="#805134"/>{Array.from({length:8},(_,i)=><circle key={i} cx={Math.cos(i*Math.PI/4)*2.4} cy={Math.sin(i*Math.PI/4)*2.4} r=".62" fill="#f7cd75"/>)}<circle r=".8" fill="#fff5cd"/>
  </g>;
}
function Botanical({grade,color}){
  if(grade===12)return <g opacity=".87">
    <g fill="none" stroke="#4c795d" strokeLinecap="round">
      <path d="M42 157 Q70 107 77 61 M55 167 Q94 118 97 74 M39 143 Q49 113 44 86" strokeWidth="2.5"/>
      <path d="M67 112L52 106 M79 87L91 81 M86 124L104 113 M49 118L38 108" strokeWidth="1.15"/>
    </g>
    {[[64,109,-145,19],[67,108,-40,25],[78,88,-145,19],[80,87,-38,22],[88,122,18,23],[91,120,-46,21],[49,116,-138,18],[48,106,30,17],[94,95,12,20],[97,80,-48,16]].map(([x,y,a,l],i)=><path key={i} d={leaf(x,y,a,l)} transform={`rotate(${a} ${x} ${y})`} fill={color} opacity={.55+i%3*.18}/>)}
  </g>;
  const isRed=grade===11;
  const blossoms=isRed?[[52,83,1],[69,87,.7],[83,71,.9],[92,95,1.1],[113,68,.7],[60,113,.85],[77,121,.75],[40,104,.9],[101,113,.65],[118,92,.7],[52,139,.65]]:[[45,105,.9],[63,82,.8],[78,86,.8],[82,104,1],[104,74,.8],[109,90,.7],[53,126,.9],[67,140,.85],[92,126,.8],[76,151,.65],[114,112,.65],[42,145,.6]];
  return <g transform={isRed?'translate(360 0) scale(-1 1)':undefined}>
    <g fill="none" stroke={isRed?'#855039':'#795e69'} strokeLinecap="round" strokeLinejoin="round">
      <path d="M25 159 Q48 121 63 110 T99 82 L119 61" strokeWidth="3.3"/>
      <path d="M52 126 Q49 105 40 96 M65 109 Q81 118 97 119 M80 96 Q78 81 66 72 M98 82 L116 90 M52 128 Q65 143 79 151" strokeWidth="1.5"/>
    </g>
    {blossoms.map(([x,y,s],i)=><Flower key={i} x={x} y={y} s={s*.9} color={color} rotate={i*31}/>)}
    {blossoms.flatMap(([x,y,s],i)=>i%2===0?[<Flower key={'a'+i} x={x-8} y={y+9} s={s*.62} color={shade(color,1.15)} rotate={i*43}/>,<Flower key={'b'+i} x={x+10} y={y-5} s={s*.48} color={shade(color,1.24)} rotate={i*23}/>]:[])}
    {blossoms.slice(0,7).map(([x,y],i)=><circle key={i} cx={x+7} cy={y-5} r="1.8" fill={color} opacity=".7"/>)}
  </g>;
}
function Landscape({color,grade}){
  return <g transform={grade===11?'translate(360 0) scale(-1 1)':undefined} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
    <path d="M205 160 Q230 142 249 148 L270 124 Q277 120 283 129L297 145 L315 131 Q320 130 350 158 L350 181H205Z" fill={color} stroke="none" opacity=".10"/>
    <path d="M219 162 Q242 153 259 156 L280 145 L296 159 L315 149 L350 168V184H219Z" fill={color} opacity=".15" stroke="none"/>
    <path d="M222 154 Q244 135 258 145 L278 125 L298 140 L317 131 L350 156 M233 161 Q256 151 274 158 L292 148 L324 163" strokeWidth=".8" opacity=".44"/>
    <g opacity=".62" strokeWidth=".8"><path d="M317 158Q316 145 325 137M325 137Q316 132 309 140M325 137Q337 133 342 140M322 145Q310 140 305 148"/><path d="M230 163q2-9 5-12m-5 10q-7-6-10-4m14 4q5-6 10-5"/><path d="M228 174H334M239 178H320" opacity=".4"/></g>
    <g transform="translate(274 137)" opacity=".68">
      <path d="M-22 22H23V8H-22Z" fill={color} fillOpacity=".18" strokeWidth=".8"/>
      <path d="M-29 8Q-13 5 0 -3Q16 5 29 8L26 10H-27Z M-21 -5Q-8 -8 0 -14Q9 -8 21 -5L18 -3H-18Z" fill={color} fillOpacity=".45" strokeWidth="1"/>
      <path d="M-16 3V-5H16V3 M-11 22V11H-4V22 M4 22V11H11V22 M-27 25H30 M-25 27H28" strokeWidth="1"/>
      {Array.from({length:9},(_,i)=><path key={i} d={`M${-20+i*5} 9l-1 12`} strokeWidth=".5" opacity=".65/>)} 
      <path d="M-30 29H34 M-17 12H-16 M18 12H19" strokeWidth=".8"/>
    </g>
    <path d="M302 102q-7-8-15 0q-12-5-15 4h32m-74-9q8-7 15 0q11-5 16 3h-33" stroke="#bb914e" strokeWidth=".85" opacity=".7"/>
  </g>;
}
export default function ImperialGradeFan({grade}){
  const c=COLORS[grade]||COLORS[10],id='av-fan-'+grade;
  return <svg className="av-fan-svg" viewBox="0 0 360 300" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <linearGradient id={id+'-paper'} x1="0" y1="0" x2=".22" y2="1">
        <stop stopColor="#fff9e9"/><stop offset=".25" stopColor="#fff4dd"/><stop offset=".64" stopColor="#f7e9d1"/><stop offset="1" stopColor={c.paper}/>
      </linearGradient>
      <linearGradient id={id+'-gold'} x1="0" y1="0" x2="1" y2=".6">
        <stop stopColor="#855023"/><stop offset=".23" stopColor="#f8d48a"/><stop offset=".48" stopColor="#be8b40"/><stop offset=".74" stopColor="#fff0bd"/><stop offset="1" stopColor="#94602b"/>
      </linearGradient>
      <radialGradient id={id+'-reflection'}>
        <stop stopColor={c.light} stopOpacity=".73"/><stop offset="1" stopColor={c.light} stopOpacity="0"/>
      </radialGradient>
      <clipPath id={id+'-clip'}><path d={paperPath}/></clipPath>
      <pattern id={id+'-silk'} patternUnits="userSpaceOnUse" width="128" height="128"><image href="/assets/home/imperial-fan-silk-v2.png" width="128" height="128" preserveAspectRatio="none"/></pattern>
      {ribs.slice(0,-1).map((a,i)=>{const [x1,y1]=point(r,a),[x2,y2]=point(r,ribs[i+1]);return <linearGradient key={i} id={id+'-pleat-'+i} gradientUnits="userSpaceOnUse" x1={x1} y1={y1} x2={x2} y2={y2}><stop stopColor="#886440" stopOpacity=".20"/><stop offset=".18" stopColor="#b69368" stopOpacity=".075"/><stop offset=".48" stopColor="#fffdf6" stopOpacity=".53"/><stop offset=".77" stopColor="#fffdf4" stopOpacity=".15"/><stop offset="1" stopColor="#7c583d" stopOpacity=".15"/></linearGradient>;})}
      <linearGradient id={id+'-rim'} x1="0" y1="0" x2="0" y2="1"><stop stopColor={shade(c.edge,.68)}/><stop offset=".4" stopColor={shade(c.edge,1.16)}/><stop offset="1" stopColor={shade(c.edge,.78)}/></linearGradient>
      <linearGradient id={id+'-tassel'}><stop stopColor={shade(c.ink,.70)}/><stop offset=".28" stopColor={c.edge}/><stop offset=".46" stopColor={c.light}/><stop offset=".61" stopColor={c.edge}/><stop offset="1" stopColor={shade(c.ink,.65)}/></linearGradient>
      <radialGradient id={id+'-bead'} cx=".3" cy=".25" r=".75"><stop stopColor="#fff9e0"/><stop offset=".29" stopColor={c.light}/><stop offset=".62" stopColor={c.edge}/><stop offset="1" stopColor={c.ink}/></radialGradient>
    </defs>
    <g className="av-fan-water" opacity=".68">
      {Array.from({length:15},(_,i)=><path key={i} d={`M${180-(77-i*2.4)} ${246+i*3.1} Q180 ${250+i*3.1} ${180+(77-i*2.4)} ${246+i*3.1}`} stroke={i%3===0?'#fff5d0':c.light} strokeWidth={1.8-i*.075} opacity={.31*(1-i/16)}/>)} 
      <ellipse cx="180" cy="253" rx="133" ry="12" fill={`url(#${id}-reflection)`}/>
      <ellipse cx="180" cy="251" rx="116" ry="6" stroke="#fff0bf" strokeWidth="1.25" opacity=".66"/>
      <path d="M74 261Q180 267 285 261 M108 270Q180 274 251 270" stroke={c.light} strokeWidth="1.2" opacity=".57"/>
    </g>
    <g className="av-fan-craft">
      <path d={fullPath} fill={c.ink} opacity=".21" transform="translate(0 3)"/>
      {ribs.map((a,i)=><g key={i}><path d={`M180 218 L${xy(point(r-1,a))}`} stroke="#795027" strokeWidth={i===0||i===18?4.8:2.7}/><path d={`M180 218 L${xy(point(r-1,a))}`} stroke={`url(#${id}-gold)`} strokeWidth={i===0||i===18?3.3:1.6}/></g>)}
      <path d={paperPath} fill={`url(#${id}-paper)`} fillOpacity="1" stroke={c.edge} strokeWidth="2.3"/>
      <g clipPath={`url(#${id}-clip)`}>
        {ribs.slice(0,-1).map((a,i)=><path key={i} d={`M180 218 L${xy(point(r,a))} A ${r} ${r} 0 0 1 ${xy(point(r,ribs[i+1]))} Z`} fill={`url(#${id}-pleat-${i})`}/>)}
        {ribs.map((a,i)=><path key={i} d={`M${xy(point(inner,a))} L${xy(point(r,a))}`} stroke="#b69a70" strokeWidth=".65" opacity=".38"/>)}
        <path d={paperPath} fill={`url(#${id}-silk)`} opacity=".22"/>
        <Botanical grade={grade} color={c.flower}/><Landscape color={c.edge} grade={grade}/>
        {ribs.map((a,i)=><g key={i} opacity=".27"><path d={`M${xy(point(inner,a+.3))} L${xy(point(r,a+.3))}`} stroke="#fffef8" strokeWidth="1.1"/><path d={`M${xy(point(inner,a-.25))} L${xy(point(r,a-.25))}`} stroke="#95724c" strokeWidth=".55"/></g>)}
        <path d={arc(r-9)} stroke="#6e4929" strokeWidth="12"/>
        <path d={arc(r-9)} stroke={`url(#${id}-rim)`} strokeWidth="10.3"/>
        <path d={arc(r-3)} stroke={`url(#${id}-gold)`} strokeWidth="2.4"/>
        <path d={arc(r-15)} stroke={`url(#${id}-gold)`} strokeWidth="2.1"/>
        <path d={arc(r-4)} stroke="#f6dba0" strokeWidth="1.2"/>
        <path d={arc(r-14)} stroke="#c49b57" strokeWidth="1"/>
        {Array.from({length:33},(_,i)=>{const a=-67+i*134/32,p=point(r-9,a);return <g key={i} transform={`translate(${xy(p)}) rotate(${a})`} stroke="#ffe1a1" strokeWidth=".65"><path d="M-6 1Q-4 -3 0 0Q4 3 6 -1M-4 -2Q0 -4 4 -2M-4 2Q0 4 4 2"/><circle r=".7" fill="#ffefc2" stroke="none"/></g>;})}
        <path d={arc(inner+3)} stroke="#ac793a" strokeWidth="1.5"/>
        <path d={arc(inner+8)} stroke="#d9ad64" strokeWidth=".65"/>
      </g>
      <path d={`${arc(r)} L180 218 L${xy(point(r,-half))}`} stroke={`url(#${id}-gold)`} strokeWidth="2.5" strokeLinejoin="round"/>
      <path d={`M${xy(point(r,-half))} L180 218 L${xy(point(r,half))}`} stroke={c.edge} strokeWidth="3.8" strokeLinejoin="round"/>
      <path d={`M${xy(point(r-3,-half))} L180 216 L${xy(point(r-3,half))}`} stroke="#edc77a" strokeWidth="1.15"/>
      <g className="av-fan-tassel">
        <path d="M180 225q-3 10 0 18" stroke="#9b7138" strokeWidth="1.6"/>
        <circle cx="180" cy="237" r="5" fill={`url(#${id}-bead)`} stroke="#e8c681" strokeWidth="1.15"/><circle cx="178.5" cy="235.6" r="1.1" fill="#fff4cd" opacity=".86"/>
        <path d="M176 242Q180 239 184 242L187 247H173Z" fill={`url(#${id}-gold)`}/>
        <path d="M173 247Q173 263 166 283Q180 288 194 283Q187 263 187 247Z" fill={`url(#${id}-tassel)`} stroke={c.ink} strokeWidth=".6"/>
        {Array.from({length:23},(_,i)=><path key={i} d={`M${173+i*14/22} 248 Q${173+i*14/22} 266 ${166+i*28/22} ${283+Math.sin(i/22*Math.PI)*3}`} stroke={i%3?c.ink:c.light} strokeWidth=".43" opacity={i%3?.6:.9}/>)}
        <path d="M173 250H187M173 252H187" stroke="#e3ba70" strokeWidth="1"/>
      </g>
      <circle cx="180" cy="218" r="14.3" fill="#62401f" opacity=".65" transform="translate(0 1.3)"/><circle cx="180" cy="218" r="13.8" fill={`url(#${id}-gold)`} stroke="#774b25" strokeWidth=".9"/><circle cx="180" cy="218" r="11.8" stroke="#fff0b9" strokeWidth="1"/><circle cx="180" cy="218" r="10.5" fill="#bd8b3e" stroke="#8d602c" strokeWidth=".55"/>
      <circle cx="180" cy="218" r="9.3" stroke="#fff0b9" strokeWidth="1"/>
      {Array.from({length:8},(_,i)=><ellipse key={i} cx="180" cy="213.8" rx="2.2" ry="3.7" transform={`rotate(${i*45} 180 218)`} fill="#d6a34f" stroke="#fff1b8" strokeWidth=".55"/>)}
      <circle cx="180" cy="218" r="2.3" fill="#fff0b1"/>
    </g>
    <path className="av-fan-hit" d={fullPath} fill="transparent"/>
  </svg>;
}
