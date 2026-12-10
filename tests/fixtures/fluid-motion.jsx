import React,{useLayoutEffect,useEffect} from 'react';
import {createRoot} from 'react-dom/client';
import Footer from '../../src/components/Footer.jsx';
import {installMorphingHeroes} from '../../src/features/hue-editorial/morphingHeroRuntime.mjs';
import {installHeaderStability} from '../../src/features/fluid-motion/headerStabilityController.mjs';
import '../../src/features/gradebook/design-system/shell.css';
import '../../src/features/hue-editorial/morphing-hero.css';
const native=new URLSearchParams(location.search).get('variant')==='native',route=native?'gradebook':'dashboard';
function App(){
 useLayoutEffect(()=>installHeaderStability({route}),[]);
 useEffect(()=>installMorphingHeroes(),[]);
 const controls=<select id="fixture-select" defaultValue="12.6"><option>12.6</option><option>12.3</option></select>;
 return <div className="app-shell" data-route={route}><div className="bes-top-chrome"><nav className="brian-nav">@augustverse · Dashboard · Sổ điểm</nav></div><main id="bes-main-content">
 {native?<section className="august-gradebook"><header className="aug-hero"><div className="aug-hero-art" aria-hidden="true"><div style={{width:100,height:100,background:'#a52323',borderRadius:'50%'}}/></div><div className="aug-hero-content"><h1>Tổng quan</h1><div className="aug-hero-selectors"><label><span>Lớp</span>{controls}</label><label><span>Học kỳ</span><select defaultValue="I"><option>I</option><option>II</option></select></label></div><div className="aug-meta"><span>114 học sinh</span></div></div></header></section>:<header className="fixture-hero" data-av-dashboard-size="true"><div><h1>Tổng quan</h1>{controls}</div><div className="fixture-art" aria-hidden="true"/></header>}
 <section className="fixture-work">{Array.from({length:20},(_,i)=><article key={i}>Synthetic activity {i+1}</article>)}</section></main><Footer language="vi" interactive routeKey={route}/></div>;
}
createRoot(document.getElementById('root')).render(<App/>);