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
function Flower({x,y,s=1,color,rotate=0}){
  return <g transform={`translate(${x} ${y}) rotate(${rotate}) scale(${s})`}>
    {Array.from({length:5},(_,i)=><ellipse key={i} cx="0" cy="-3.5" rx="3.15" ry="4.6" transform={`rotate(${i*72})`} fill={color} stroke="#fff4df" strokeWidth=".38"/>)}
    <circle r="1.65" fill="#b88b43"/><circle r=".64" fill="#fff5cd"/>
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
    {blossoms.map(([x,y,s],i)=><Flower key={i} x={x} y={y} s={s} color={color} rotate={i*31}/>)}
    {blossoms.slice(0,7).map(([x,y],i)=><circle key={i} cx={x+7} cy={y-5} r="1.8" fill={color} opacity=".7"/>)}
  </g>;
}
function Landscape({color,grade}){
  return <g transform={grade===11?'translate(360 0) scale(-1 1)':undefined} fill="none" stroke={color} strokeLinecap="round" strokeLinejoin="round">
    <path d="M222 154 Q244 135 258 145 L278 125 L298 140 L317 131 L350 156 M233 161 Q256 151 274 158 L292 148 L324 163" strokeWidth="1" opacity=".43"/>
    <g transform="translate(274 137)" opacity=".68">
      <path d="M-27 25H30 M-22 22H23V8H-22Z M-28 8 Q-15 4 0 -3 Q16 4 29 8Z M-16 3V-5H16V3 M-21 -5 Q-8 -8 0 -14 Q9 -8 21 -5Z M-11 22V11H-4V22 M4 22V11H11V22" strokeWidth="1.1"/>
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
        <stop stopColor="#fffaf0"/><stop offset=".54" stopColor="#fff4e0"/><stop offset="1" stopColor={c.paper}/>
      </linearGradient>
      <linearGradient id={id+'-gold'} x1="0" y1="0" x2="1" y2=".6">
        <stop stopColor="#855023"/><stop offset=".23" stopColor="#f8d48a"/><stop offset=".48" stopColor="#be8b40"/><stop offset=".74" stopColor="#fff0bd"/><stop offset="1" stopColor="#94602b"/>
      </linearGradient>
      <radialGradient id={id+'-reflection'}>
        <stop stopColor={c.light} stopOpacity=".73"/><stop offset="1" stopColor={c.light} stopOpacity="0"/>
      </radialGradient>
      <clipPath id={id+'-clip'}><path d={paperPath}/></clipPath>
    </defs>
    <g className="av-fan-water" opacity=".68">
      <ellipse cx="180" cy="253" rx="133" ry="12" fill={`url(#${id}-reflection)`}/>
      <ellipse cx="180" cy="251" rx="116" ry="6" stroke="#fff0bf" strokeWidth="1.25" opacity=".66"/>
      <path d="M74 261Q180 267 285 261 M108 270Q180 274 251 270" stroke={c.light} strokeWidth="1.2" opacity=".57"/>
    </g>
    <g className="av-fan-craft">
      <path d={fullPath} fill={c.ink} opacity=".21" transform="translate(0 3)"/>
      {ribs.map((a,i)=><g key={i}><path d={`M180 218 L${xy(point(r-1,a))}`} stroke="#795027" strokeWidth={i===0||i===18?4.8:2.7}/><path d={`M180 218 L${xy(point(r-1,a))}`} stroke={`url(#${id}-gold)`} strokeWidth={i===0||i===18?3.3:1.6}/></g>)}
      <path d={paperPath} fill={`url(#${id}-paper)`} fillOpacity=".97" stroke={c.edge} strokeWidth="2.3"/>
      <g clipPath={`url(#${id}-clip)`}>
        {ribs.slice(0,-1).map((a,i)=><path key={i} d={`M180 218 L${xy(point(r,a))} A ${r} ${r} 0 0 1 ${xy(point(r,ribs[i+1]))} Z`} fill={i%2?'#b88d5e':'#ffffff'} opacity={i%2?.065:.25}/>)}
        {ribs.map((a,i)=><path key={i} d={`M${xy(point(inner,a))} L${xy(point(r,a))}`} stroke="#b69a70" strokeWidth=".65" opacity=".38"/>)}
        <Botanical grade={grade} color={c.flower}/><Landscape color={c.edge} grade={grade}/>
        <path d={arc(r-9)} stroke={c.edge} strokeWidth="9" opacity=".92"/>
        <path d={arc(r-4)} stroke="#f6dba0" strokeWidth="1.2"/>
        <path d={arc(r-14)} stroke="#c49b57" strokeWidth="1"/>
        {Array.from({length:33},(_,i)=>{const a=-67+i*134/32,p=point(r-9,a);return <path key={i} d="M-3 0L0 -2.5 3 0 0 2.5Z" transform={`translate(${xy(p)}) rotate(${a})`} stroke="#ffe6af" strokeWidth=".65"/>;})}
        <path d={arc(inner+3)} stroke="#ac793a" strokeWidth="1.5"/>
        <path d={arc(inner+8)} stroke="#d9ad64" strokeWidth=".65"/>
      </g>
      <path d={`${arc(r)} L180 218 L${xy(point(r,-half))}`} stroke={`url(#${id}-gold)`} strokeWidth="2.5" strokeLinejoin="round"/>
      <path d={`M${xy(point(r,-half))} L180 218 L${xy(point(r,half))}`} stroke={c.edge} strokeWidth="3.8" strokeLinejoin="round"/>
      <path d={`M${xy(point(r-3,-half))} L180 216 L${xy(point(r-3,half))}`} stroke="#edc77a" strokeWidth="1.15"/>
      <g className="av-fan-tassel">
        <path d="M180 225q-3 10 0 18" stroke="#9b7138" strokeWidth="1.6"/>
        <circle cx="180" cy="237" r="3.8" fill={c.edge} stroke="#e8c681" strokeWidth="1.1"/>
        <path d="M176 242Q180 239 184 242L187 247H173Z" fill={`url(#${id}-gold)`}/>
        <path d="M174 247Q174 262 169 279Q180 283 191 279Q186 262 186 247Z" fill={c.edge} stroke={c.ink} strokeWidth=".6"/>
        {Array.from({length:9},(_,i)=><path key={i} d={`M${174+i*1.5} 248 Q${174+i*1.5} 265 ${170+i*2.5} 279`} stroke={i%2?c.ink:c.light} strokeWidth=".65" opacity=".8"/>)}
        <path d="M173 250H187M173 252H187" stroke="#e3ba70" strokeWidth="1"/>
      </g>
      <circle cx="180" cy="218" r="12.6" fill={`url(#${id}-gold)`} stroke="#774b25" strokeWidth=".9"/>
      <circle cx="180" cy="218" r="9.3" stroke="#fff0b9" strokeWidth="1"/>
      {Array.from({length:8},(_,i)=><ellipse key={i} cx="180" cy="213.8" rx="2.2" ry="3.7" transform={`rotate(${i*45} 180 218)`} fill="#d6a34f" stroke="#fff1b8" strokeWidth=".55"/>)}
      <circle cx="180" cy="218" r="2.3" fill="#fff0b1"/>
    </g>
    <path className="av-fan-hit" d={fullPath} fill="transparent"/>
  </svg>;
}
