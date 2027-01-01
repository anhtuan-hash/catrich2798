import {catFrame,makeProjection,waterRegion,clamp,GROW_MS,pathY} from './living-model.mjs';
const urls={scene:new URL('./assets/living-hue.webp',import.meta.url).href,cat:new URL('./assets/living-cat-atlas.webp',import.meta.url).href,decor:new URL('./assets/decor.webp',import.meta.url).href,koi:new URL('./assets/koi.webp',import.meta.url).href};
function image(url){return new Promise((resolve,reject)=>{const im=new Image;im.onload=()=>resolve(im);im.onerror=()=>reject(Error('World art failed to load'));im.src=url})}
export async function loadLivingArt(){
 const art=Object.fromEntries(await Promise.all(Object.entries(urls).map(async([k,v])=>[k,await image(v)])));
 const atlas=document.createElement('canvas');atlas.width=art.cat.width;atlas.height=art.cat.height;
 const ctx=atlas.getContext('2d',{willReadFrequently:true});ctx.drawImage(art.cat,0,0);const data=ctx.getImageData(0,0,atlas.width,atlas.height);
 // Remove the generated atlas's low-opacity matte while retaining antialiased fur.
 for(let i=3;i<data.data.length;i+=4)data.data[i]=Math.round(clamp((data.data[i]-66)/150)*255);
 ctx.putImageData(data,0,0);art.cat=atlas;return art;
}
const ellipse=(ctx,x,y,rx,ry)=>{ctx.beginPath();ctx.ellipse(x,y,rx,ry,0,0,Math.PI*2)};
function sprite(ctx,im,index,cols,rows,x,y,w,h,flip=false){const sw=im.width/cols,sh=im.height/rows;ctx.save();ctx.translate(x,y);if(flip)ctx.scale(-1,1);ctx.drawImage(im,index%cols*sw,Math.floor(index/cols)*sh,sw,sh,-w/2,-h,w,h);ctx.restore()}
function shade(ctx,x,y,rx,ry,alpha=.35){const g=ctx.createRadialGradient(x,y,0,x,y,rx);g.addColorStop(0,'rgba(22,25,22,'+alpha+')');g.addColorStop(1,'rgba(22,25,22,0)');ctx.save();ctx.translate(x,y);ctx.scale(1,ry/rx);ctx.translate(-x,-y);ctx.fillStyle=g;ellipse(ctx,x,y,rx,rx);ctx.fill();ctx.restore()}
function renderFish(ctx,art,sim,p){for(let i=0;i<sim.fish.length;i++){const f=sim.fish[i],a=p.point(f.x,f.y),len=p.ch*(.046+i%3*.005);ctx.save();ctx.translate(a.x,a.y);ctx.rotate(Math.atan2(Math.sin(f.angle)*p.ch,Math.cos(f.angle)*p.cw)+Math.PI/2);ctx.scale(1,.68);ctx.globalAlpha=.48;const sw=art.koi.width/5,sh=art.koi.height;
 for(let j=0;j<8;j++){const frac=j/8,dx=Math.sin(f.phase-frac*5)*Math.pow(frac,2)*len*.12;ctx.drawImage(art.koi,(i%5)*sw,frac*sh,sw,sh/8,dx-len*.24,-len*.5+frac*len,len*.48,len/8+1)}
 ctx.restore();ctx.strokeStyle='rgba(220,242,225,.13)';ctx.lineWidth=1;ctx.beginPath();ctx.ellipse(a.x,a.y,len*.45,len*.15,0,Math.PI*.1,Math.PI*.9);ctx.stroke()}}
function drawPlant(ctx,art,plant,p,now){const a=p.point(plant.x,plant.y),size=p.ch*(plant.kind==='lotus'?.13:.23),visual=.26+plant.stage*.23;if(plant.kind==='bamboo')shade(ctx,a.x,a.y,size*.27,Math.max(3,size*.07),.32);if(plant.stage===0){ctx.fillStyle='#416842';ellipse(ctx,a.x,a.y,9,4);ctx.fill();ctx.fillStyle='#9aba65';ctx.beginPath();ctx.ellipse(a.x+3,a.y-3,5,2,-.6,0,Math.PI*2);ctx.fill()}else sprite(ctx,art.decor,plant.kind==='lotus'?0:3,2,2,a.x,a.y+size*.09,size*visual,size*visual);
 if(plant.wateredAt){const t=clamp((now-plant.wateredAt)/GROW_MS);ctx.strokeStyle='rgba(246,239,205,.86)';ctx.lineWidth=2;ctx.beginPath();ctx.arc(a.x,a.y-7,9,-Math.PI/2,-Math.PI/2+Math.PI*2*t);ctx.stroke()}else if(plant.stage===3){ctx.fillStyle='#e6d49c';ellipse(ctx,a.x,a.y-8,3,3);ctx.fill()}}
function drawFood(ctx,a,s){shade(ctx,a.x,a.y,Math.max(8,s*.3),Math.max(2,s*.06),.4);ctx.fillStyle='#9b5d37';ctx.beginPath();ctx.moveTo(a.x-s*.28,a.y-s*.12);ctx.lineTo(a.x-s*.20,a.y);ctx.quadraticCurveTo(a.x,a.y+s*.06,a.x+s*.20,a.y);ctx.lineTo(a.x+s*.28,a.y-s*.12);ctx.closePath();ctx.fill();ctx.fillStyle='#debd82';ellipse(ctx,a.x,a.y-s*.12,s*.28,s*.11);ctx.fill();ctx.fillStyle='#76502c';ellipse(ctx,a.x,a.y-s*.12,s*.21,s*.075);ctx.fill();ctx.fillStyle='#c29a6a';for(let i=0;i<6;i++){ellipse(ctx,a.x+Math.sin(i*2.1)*s*.15,a.y-s*.12+Math.cos(i*2.1)*s*.05,s*.035,s*.026);ctx.fill()}}
function drawBall(ctx,a,s){shade(ctx,a.x,a.y,s*.28,s*.07,.35);const g=ctx.createRadialGradient(a.x-s*.07,a.y-s*.29,s*.035,a.x,a.y-s*.17,s*.25);g.addColorStop(0,'#f0bd70');g.addColorStop(.5,'#a63627');g.addColorStop(1,'#5e241b');ctx.fillStyle=g;ellipse(ctx,a.x,a.y-s*.20,s*.20,s*.20);ctx.fill();ctx.strokeStyle='#e7b45c';ctx.lineWidth=1;ctx.beginPath();ctx.arc(a.x,a.y-s*.20,s*.15,0,Math.PI);ctx.stroke()}
export function renderLiving(ctx,art,sim,w,h,{camera=.5,zoom=1,night=false,reduced=false,now=Date.now(),selectedPlant=null,lantern=false}={}){
 const p=makeProjection(w,h,art.scene.width,art.scene.height,camera,zoom);
 ctx.fillStyle='#203629';ctx.fillRect(0,0,w,h);ctx.drawImage(art.scene,p.left,p.top,p.cw,p.ch);
 // Water movement is part of the canvas, in the same world coordinates as the fish.
 const wr=waterRegion,a=p.point(wr.left,wr.top),b=p.point(wr.right,wr.bottom);
 ctx.save();ctx.beginPath();ctx.rect(a.x,a.y,b.x-a.x,b.y-a.y);ctx.clip();
 if(!reduced){ctx.globalAlpha=.16;for(let i=0;i<12;i++){const y=a.y+(b.y-a.y)*(i+.4)/12;const sh=(b.y-a.y)/12+1;const sx=Math.sin(sim.clock*.85+i*1.6)*2.5;ctx.drawImage(art.scene,(a.x-p.left)/p.cw*art.scene.width,(y-p.top)/p.ch*art.scene.height,(b.x-a.x)/p.cw*art.scene.width,sh/p.ch*art.scene.height,a.x+sx,y,b.x-a.x,sh)}ctx.globalAlpha=1}
 renderFish(ctx,art,sim,p);
 for(const r of sim.ripples){const o=p.point(r.x,r.y),rad=4+r.age*p.ch*.045;ctx.strokeStyle='rgba(229,245,227,'+(1-r.age/2.5)*.58+')';ctx.lineWidth=1.3;ellipse(ctx,o.x,o.y,rad,rad*.36);ctx.stroke()}
 ctx.restore();
 for(const q of sim.plants.filter(q=>q.kind==='lotus'))drawPlant(ctx,art,q,p,now);
 for(const q of sim.plants.filter(q=>q.kind==='bamboo').sort((a,b)=>a.y-b.y))drawPlant(ctx,art,q,p,now);
 const cat=sim.cat,pos=p.point(cat.x,cat.y),size=p.ch*.225;
 if(sim.food){const a=p.point(sim.food.x,sim.food.y);drawFood(ctx,a,size*.38)}
 if(sim.ball){const a=p.point(sim.ball.x,pathY(sim.ball.x));drawBall(ctx,a,size*.34)}
 shade(ctx,pos.x,pos.y,size*.33,size*.065,.35);
 // Individual full-body poses cycle as the character traverses its path.
 const frame=catFrame(cat);sprite(ctx,art.cat,frame,4,3,pos.x,pos.y+size*(frame<4?.23:frame<8?.16:.20),size,size,cat.face<0);
 if(selectedPlant){const q=sim.plants.find(q=>q.id===selectedPlant);if(q){const a=p.point(q.x,q.y);ctx.strokeStyle='#f7dfb3';ctx.lineWidth=1.8;ellipse(ctx,a.x,a.y,17,7);ctx.stroke()}}
 for(const e of sim.particles){const a=p.point(e.x,e.y);ctx.globalAlpha=clamp(1-e.age/1.7);if(e.kind==='water'){ctx.fillStyle='#c5e4e6';for(let i=0;i<5;i++){ellipse(ctx,a.x+(i-2)*5,a.y-30+e.age*24+i%2*7,2.2,4);ctx.fill()}}else if(e.kind==='heart'){ctx.fillStyle='#c76865';ctx.font='20px Georgia';ctx.fillText('♥',a.x-8,a.y-e.age*28)}else{ctx.fillStyle='#f8deb0';for(let i=0;i<6;i++){ellipse(ctx,a.x+Math.sin(i)*e.age*25,a.y-e.age*22+Math.cos(i)*5,2.2,2.2);ctx.fill()}}ctx.globalAlpha=1}
 if(night){ctx.fillStyle='rgba(15,28,47,.47)';ctx.fillRect(0,0,w,h);const q=p.point(.86,.53),g=ctx.createRadialGradient(q.x,q.y,0,q.x,q.y,p.ch*.22);g.addColorStop(0,'rgba(255,178,71,.22)');g.addColorStop(1,'rgba(255,178,71,0)');ctx.fillStyle=g;ctx.fillRect(0,0,w,h)}
 if(lantern){const o=p.point(.865,.36),r=p.ch*.019;ctx.save();ctx.strokeStyle='#725633';ctx.lineWidth=1.5;ctx.beginPath();ctx.moveTo(o.x,o.y-r*2.6);ctx.lineTo(o.x,o.y-r);ctx.stroke();const g=ctx.createRadialGradient(o.x-r*.3,o.y-r*.15,0,o.x,o.y,r);g.addColorStop(0,'#fbd888');g.addColorStop(.68,'#bf4b2d');g.addColorStop(1,'#743026');ctx.fillStyle=g;ellipse(ctx,o.x,o.y,r*.8,r);ctx.fill();ctx.fillStyle='#c7a164';ctx.fillRect(o.x-r*.43,o.y-r,r*.86,r*.18);ctx.fillRect(o.x-r*.43,o.y+r*.82,r*.86,r*.18);ctx.strokeStyle='#e8bf70';ctx.beginPath();ctx.moveTo(o.x,o.y+r);ctx.lineTo(o.x,o.y+r*1.7);ctx.stroke();ctx.restore()}
 if(!reduced){for(let i=0;i<7;i++){const f=(sim.clock*.035+i*.173)%1,loc=p.point(.11+f*.66,.24+.07*Math.sin(i*2.3+sim.clock*.28)+i*.029);ctx.globalAlpha=.16+.12*Math.sin(i+sim.clock*.9);ctx.fillStyle='#fef6d3';ellipse(ctx,loc.x,loc.y,1.2,1.2);ctx.fill()}ctx.globalAlpha=1}
 const vignette=ctx.createLinearGradient(0,0,0,h);vignette.addColorStop(0,'rgba(12,21,17,.46)');vignette.addColorStop(.27,'rgba(12,21,17,0)');vignette.addColorStop(.75,'rgba(12,21,17,0)');vignette.addColorStop(1,'rgba(12,21,17,.38)');ctx.fillStyle=vignette;ctx.fillRect(0,0,w,h);
 return p
}
