import React,{useState} from 'react';

// Original full-resolution artwork remains the fallback; the release pipeline
// produces compact alpha-preserving WebP derivatives for normal browsing.
const TONES={10:'#d2a2db',11:'#ef9c6a',12:'#a6d7b2'};
export default function ImperialGradeFan({grade}){
  const id='av-royal-fan-'+grade, base='/assets/home/royal-fans-v3/fan-'+grade;
  const [fallback,setFallback]=useState(false);
  const url=base+(fallback?'.png':'.webp');
  const art={href:url,x:0,y:15,width:360,height:270,preserveAspectRatio:'xMidYMid meet',onError:()=>setFallback(true)};
  const light=TONES[grade]||TONES[10];
  return <svg className="av-fan-svg av-fan-artwork-v3" viewBox="0 0 360 300" fill="none" aria-hidden="true" focusable="false">
    <defs>
      <clipPath id={id+'-body'}><rect x="0" y="0" width="360" height="216"/></clipPath>
      <clipPath id={id+'-tassel'}><rect x="0" y="216" width="360" height="84"/></clipPath>
      <radialGradient id={id+'-light'}><stop stopColor={light} stopOpacity=".52"/><stop offset=".55" stopColor={light} stopOpacity=".19"/><stop offset="1" stopColor={light} stopOpacity="0"/></radialGradient>
      <radialGradient id={id+'-reading'}><stop stopColor="#fff8e6" stopOpacity=".96"/><stop offset=".48" stopColor="#fff8e6" stopOpacity=".88"/><stop offset="1" stopColor="#fff8e6" stopOpacity="0"/></radialGradient>
    </defs>
    <g className="av-fan-water" opacity=".76">
      <ellipse cx="180" cy="281" rx="146" ry="14" fill={`url(#${id}-light)`}/>
      <path d="M55 279Q180 290 305 279M91 289Q180 296 269 289" stroke={light} strokeWidth="1.2" opacity=".43"/>
    </g>
    <g className="av-fan-craft">
      <image {...art} clipPath={`url(#${id}-body)`}/>
      <g className="av-fan-tassel av-fan-tassel-v3"><image {...art} clipPath={`url(#${id}-tassel)`}/></g>
      {/* A feathered silk-coloured reading area keeps the live number legible
          without baking any text into the original illustration. */}
      <ellipse cx="180" cy="86" rx="80" ry="51" fill={`url(#${id}-reading)`}/>
    </g>
    <path className="av-fan-hit" d="M2 169 C24 94 93 16 180 15 C267 16 336 94 358 169 L358 179 Q285 195 196 211 Q180 225 164 211 Q75 195 2 179Z" fill="transparent"/>
  </svg>;
}
