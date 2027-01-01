import React,{useEffect,useRef,useState} from 'react';
import {ArrowLeft,ArrowRight,Check,MapPin,Heart,Utensils,Sparkles,Moon,Sun,Droplets,Sprout,Flower2,Leaf,Gift,Lock,Play,Pause,RotateCcw,Cat,Wind} from 'lucide-react';
import {WORLD_PLACES} from './world-model.mjs';
const decor=new URL('./assets/decor.webp',import.meta.url).href;
const cat=new URL('./assets/world-cat.webp',import.meta.url).href;
export const places={
 citadel:{vi:'Tiểu kinh thành',en:'Little imperial city',desc:['Ngắm vẻ uy nghi của kiến trúc cung đình trong khu vườn tưởng tượng.','Admire the imperial architecture of this imagined garden.'],x:57,y:34,zoom:1.5},
 bridge:{vi:'Cầu đá',en:'Stone bridge',desc:['Dừng chân trên chiếc cầu, nhìn mặt nước và những gợn sóng.','Pause by the bridge and watch the rippling water.'],x:39,y:69,zoom:1.6},
 pavilion:{vi:'Thủy tạ',en:'Garden pavilion',desc:['Một góc hiên yên tĩnh bên hồ sen và mèo nhỏ.','A quiet veranda beside the lotus pond and little cat.'],x:85,y:66,zoom:1.55},
 lotus:{vi:'Hồ sen',en:'Lotus pond',desc:['Tản bộ bên những đóa sen và hồ cá Koi.','Stroll past the lotus blossoms and koi pond.'],x:20,y:80,zoom:1.55}
};
export const labelPlace=(id,vi)=>places[id][vi?'vi':'en'];
const plantName=(kind,vi)=>kind==='lotus'?(vi?'Sen hồng':'Pink lotus'):(vi?'Trúc xanh':'Green bamboo');
export function SceneCamera({place}){const p=places[place];return p?{width:p.zoom*100+'%',height:p.zoom*100+'%',left:-(p.zoom-1)*p.x+'%',top:-(p.zoom-1)*p.y+'%'}:{}}
export function ExploreStage({place,visit,tr,vi,state,stroll}){
 const index=WORLD_PLACES.indexOf(place),p=places[place];
 return <div className={'aw-explore-stage'+(stroll?' aw-stroll-stage':'')}>
  <div className="aw-landmarks" aria-label={tr('Các điểm tham quan','Landmarks')}>{WORLD_PLACES.map(id=><button className={'aw-landmark'+(id===place?' aw-landmark-active':'')} type="button" key={id} onClick={()=>visit(id)} aria-pressed={place===id}><MapPin size={15}/>{labelPlace(id,vi)}{state.visits.includes(id)&&<Check size={14}/>}</button>)}</div>
  {p&&<div className="aw-glass aw-place-info"><div className="aw-place-nav"><button aria-label={tr('Điểm trước','Previous landmark')} onClick={()=>visit(WORLD_PLACES[(index+3)%4])}><ArrowLeft/></button><strong>{labelPlace(place,vi)}</strong><button aria-label={tr('Điểm tiếp theo','Next landmark')} onClick={()=>visit(WORLD_PLACES[(index+1)%4])}><ArrowRight/></button></div><p>{p.desc[vi?0:1]}</p><small><Check size={14}/>{tr('Đã lưu dấu chân','Visit collected')} · {state.visits.length}/4</small></div>}
 </div>
}
export function CompanionStage({action,serial,tr,pet}){
 return <div className="aw-companion-stage aw-glass" data-cat-action={action||'idle'} key={serial}><div className="aw-cat-platform"/><button className={'aw-cat-sprite aw-cat-'+(action||'idle')} type="button" aria-label={tr('Vuốt ve mèo trực tiếp','Pet the cat directly')} onClick={pet}><img data-aw-motion src={cat} alt={tr('Mèo nhỏ màu kem','Little cream cat')}/></button>
 {action==='pet'&&<div data-aw-motion className="aw-cat-effect aw-cat-hearts" aria-hidden="true"><Heart/><Heart/><Heart/></div>}
 {action==='feed-cat'&&<div data-aw-motion className="aw-cat-effect aw-cat-food" aria-hidden="true"><span/><Utensils/></div>}
 {action==='play-cat'&&<div data-aw-motion className="aw-cat-effect aw-cat-toy" aria-hidden="true"><span/></div>}
 {action==='rest-cat'&&<div data-aw-motion className="aw-cat-effect aw-cat-sleep" aria-hidden="true">z<span>z</span><b>Z</b></div>}
 </div>
}
export function CompanionPanel({state,act,tr,open}){
 const {cat}=state;
 return <><div className="aw-cat-stats"><label>{tr('No bụng','Fullness')} <b>{cat.fullness}%</b><progress value={cat.fullness} max="100"/></label><label>{tr('Năng lượng','Energy')} <b>{cat.energy}%</b><progress value={cat.energy} max="100"/></label></div><div className="aw-companion"><Heart size={18}/><span>{state.pets} {tr('lần vuốt ve','gentle pets')}</span></div><div className="aw-action-grid">
 <button className="aw-mini" onClick={()=>act('pet')}><Heart/>{tr('Vuốt ve','Pet gently')}</button><button className="aw-mini" disabled={cat.fullness>=100} onClick={()=>act('feed-cat')}><Utensils/>{tr('Cho mèo ăn','Feed cat')}</button>
 <button className="aw-mini" disabled={cat.energy<15||cat.fullness<10} onClick={()=>act('play-cat')}><Sparkles/>{tr('Chơi cùng','Play')}</button><button className="aw-mini" disabled={cat.energy>=100} onClick={()=>act('rest-cat')}><Moon/>{tr('Nghỉ ngơi','Rest')}</button></div><button className="aw-mini" onClick={e=>open('companion',e)}>{tr('Cá đồng hành','Koi companion')}</button></>
}
export function GardenStage({state,selected,select,vi,tr,action,serial}){
 return <div className="aw-glass aw-garden-stage"><div className="aw-garden-shelf" aria-label={tr('Ba chậu cây tương tác','Three interactive pots')}>{state.plots.map((p,i)=><button type="button" className={'aw-plot'+(selected===i?' aw-plot-active':'')} aria-label={tr('Chậu','Pot')+' '+(i+1)+': '+(p.kind?plantName(p.kind,vi):tr('Trống','Empty'))} aria-pressed={selected===i} key={i} onClick={()=>select(i)}>
 <span data-aw-motion className="aw-plant-art" data-kind={p.kind||'empty'} data-stage={p.stage} style={{'--plant-size':(.40+p.stage*.2),backgroundImage:p.kind?'url('+decor+')':undefined}}/><span className="aw-pot"/>{selected===i&&action==='water'&&<span key={serial} data-aw-motion className="aw-water-drops" aria-hidden="true">💧</span>}<span className="aw-plot-label">{p.kind?plantName(p.kind,vi):tr('Chậu trống','Empty pot')}</span>{p.kind&&<span className="aw-plant-progress">{p.stage===3?tr('Sẵn sàng','Ready'):p.stage+'/3'}</span>}</button>)}</div></div>
}
export function GardenPanel({state,selected,dispatch,vi,tr,open}){
 const p=state.plots[selected];
 return <><p>{tr('Chậu','Pot')} {selected+1} · {p.kind?plantName(p.kind,vi):tr('Chọn cây để trồng','Choose a plant')}</p>
 {!p.kind?<div className="aw-action-grid"><button className="aw-mini" onClick={()=>dispatch({type:'plant',index:selected,kind:'lotus'})}><Flower2/>{tr('Trồng sen','Plant lotus')}</button><button className="aw-mini" onClick={()=>dispatch({type:'plant',index:selected,kind:'bamboo'})}><Sprout/>{tr('Trồng trúc','Plant bamboo')}</button></div>:<><progress className="aw-growth-bar" value={p.stage} max="3" aria-label={tr('Giai đoạn tăng trưởng','Growth stage')}/><p>{p.stage===3?tr('Cây đã trưởng thành','Plant is mature'):tr('Tưới để cây lớn lên','Water to help it grow')} · {p.stage}/3</p><button className="aw-mini" disabled={p.stage===3} onClick={()=>dispatch({type:'water',index:selected})}><Droplets/>{tr('Tưới nước','Water')}</button><button className="aw-mini" disabled={p.stage!==3} onClick={()=>dispatch({type:'harvest',index:selected})}><Gift/>{tr('Thu hoạch','Harvest')}</button></>}
 <button className="aw-mini" onClick={e=>open('builder',e)}>{tr('Mở Garden Builder','Open Garden Builder')}</button></>
}
export function CollectionPanel({state,tr,vi,dispatch,open}){
 const catAward=state.pets>0&&state.cat.meals>0&&state.cat.plays>0;
 const cards=[['lantern',state.lantern,tr('Đèn lồng Huế','Huế lantern'),tr('Hoàn thành nhiệm vụ trong ngày','Complete a day’s tasks')],['travel',state.visits.length===4,tr('Dấu chân cố đô','Imperial garden passport'),state.visits.length+'/4'],['cat',catAward,tr('Bạn thân của mèo','Cat’s best friend'),tr('Vuốt ve, cho ăn, chơi cùng','Pet, feed and play')],['lotus',state.harvest.lotus>0,tr('Sen hồng','Pink lotus'),String(state.harvest.lotus)],['bamboo',state.harvest.bamboo>0,tr('Trúc xanh','Green bamboo'),String(state.harvest.bamboo)],['zen',state.relaxation>0,tr('Khoảnh khắc tĩnh tại','Moment of calm'),String(state.relaxation)]];
 return <><div className="aw-collect-list">{cards.map(([id,on,title,desc])=><div className="aw-collect-item" key={id} data-unlocked={on}>{on?<Gift/>:<Lock/>}<div><b>{title}</b><small>{on?tr('Đã mở khóa','Unlocked')+' · ':''}{desc}</small></div></div>)}</div>{state.lantern&&<button className="aw-mini" aria-pressed={state.ornament} onClick={()=>dispatch({type:'ornament'})}>{state.ornament?tr('Cất đèn lồng','Put lantern away'):tr('Treo đèn lồng','Hang lantern')}</button>}<button className="aw-mini" onClick={e=>open('fish-list',e)}>{tr('Xem bộ sưu tập cá','See koi collection')}</button></>
}
export function RelaxStage({tr,complete,exit}){
 const [minutes,setMinutes]=useState(1),[remaining,setRemaining]=useState(60),[running,setRunning]=useState(false);
 const deadline=useRef(0);const completed=useRef(false);
 const change=n=>{setMinutes(n);setRemaining(n*60);setRunning(false);completed.current=false};
 useEffect(()=>{if(!running)return;const tick=()=>{const left=Math.max(0,Math.ceil((deadline.current-Date.now())/1000));setRemaining(left);if(left===0){setRunning(false);if(!completed.current){completed.current=true;complete()}}};const id=setInterval(tick,250);return()=>clearInterval(id)},[running,complete]);
 const toggle=()=>{if(running)setRunning(false);else{const seconds=remaining||minutes*60;if(!remaining){setRemaining(seconds);completed.current=false}deadline.current=Date.now()+seconds*1000;setRunning(true)}};
 return <div className="aw-relax-stage aw-glass"><div data-aw-motion className={'aw-breathe'+(running?' aw-breathe-running':'')}><Wind/><strong>{Math.floor(remaining/60)}:{String(remaining%60).padStart(2,'0')}</strong><span>{running?tr('Thư giãn · thở chậm','Relax · breathe slowly'):remaining===0?tr('Đã hoàn thành','Completed'):tr('Một phút bình yên','A moment of calm')}</span></div><div className="aw-relax-times">{[1,3,5].map(n=><button key={n} aria-pressed={minutes===n} onClick={()=>change(n)} disabled={running}>{n} {tr('phút','min')}</button>)}</div><div className="aw-action-grid"><button className="aw-mini" onClick={toggle}>{running?<Pause/>:<Play/>}{running?tr('Tạm dừng','Pause'):tr('Bắt đầu','Start')}</button><button className="aw-mini" onClick={()=>change(minutes)}><RotateCcw/>{tr('Đặt lại','Reset')}</button></div><button className="aw-mini" onClick={exit}>{tr('Trở về thế giới','Back to world')}</button></div>
}
