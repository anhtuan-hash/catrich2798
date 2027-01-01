import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import { FISH, MOODS, makeSchool, stepSchool, defaultState, rename, loadState, log, ensureCare, fishVitals, recordMeal, applyLife } from '../src/features/koi-garden/model.mjs';
import { canUseKoiGarden, isKoiGardenHost } from '../src/features/koi-garden/access.mjs';
import { makeRenderer, drawEffects } from '../src/features/koi-garden/render.mjs';
assert.equal(FISH.length,16);assert.equal(new Set(FISH.map(f=>f[0])).size,16);assert.equal(MOODS.length,6);
let school=makeSchool();for(let i=0;i<1800;i++)stepSchool(school,.016,i*.016,[{x:.5,y:.5}],null,1.5);
assert(school.every(f=>Number.isFinite(f.angle)&&f.x>=.06&&f.x<=.94&&f.y>=.07&&f.y<=.93));
const state=defaultState();assert(rename(state,'august','Lotus'));assert(!rename(state,'missing','Bad'));assert(!rename(state,'august','   '));
for(let i=0;i<80;i++)log(state,'moment',i);assert.equal(state.diary.length,60);
assert.equal(loadState({getItem:()=>JSON.stringify(state)},'x').names.august,'Lotus');assert.equal(loadState({getItem:()=>'{bad'},'x').mood,'morning');
const admin={id:'test',role:'admin',approved:true,provider:'supabase'};assert(canUseKoiGarden(admin,'esl-brian.vercel.app'));assert(canUseKoiGarden(admin,'catrich2798-git-preview-koi-garden-abcdef-totienganhpek-1590.vercel.app'));
for(const user of [null,{...admin,role:'student'},{...admin,role:'teacher'},{...admin,provider:'offline'},{...admin,approved:false}])assert(!canUseKoiGarden(user,'esl-brian.vercel.app'));
assert(!canUseKoiGarden(admin,'esl-pek.vercel.app'));assert(!isKoiGardenHost('evil-esl-brian.vercel.app'));
const main=readFileSync(new URL('../src/main.jsx',import.meta.url),'utf8');assert(main.includes("lazy(() => import('./features/koi-garden/Garden.jsx'))"));assert(main.includes("authReady && currentRoute === 'koi-garden' && canAccessRoute"));assert(main.includes("currentRoute === 'koi-garden' ? canUseKoiGarden(currentUser)"));
// Recovery must not request a new WebGL context after a GPU context-loss event.
const requests=[];const fake2D={getContext(kind){requests.push(kind);return {}}};
assert.equal(makeRenderer(fake2D,null,null,()=>assert.fail('unexpected canvas replacement'),{force2D:true}).kind,'Canvas 2D');
assert.deepEqual(requests,['2d']);
let replaced=0;const unavailable={getContext:()=>null};
assert.equal(makeRenderer(unavailable,null,null,()=>{replaced++;return fake2D}).kind,'Canvas 2D');
assert.equal(replaced,1);
const idle={getContext:()=>assert.fail('idle effects should not request the 2D context')};
drawEffects(idle,{ripples:[],food:[],selected:null});
const garden=readFileSync(new URL('../src/features/koi-garden/garden.mjs',import.meta.url),'utf8');
assert(garden.includes('{force2D:true,extras}'));
assert(garden.includes('recordMeal(state,eater.id,Date.now(),p)'));
assert(garden.includes("listen(window,'pagehide',flushSave)"));
console.log('Koi Garden: simulation, persistence, access and lazy route contracts passed.');
const legacy=loadState({getItem:()=>JSON.stringify({version:1,names:{august:'Lotus'},bond:{august:42},mood:'moon',fed:15})},'x');
const now=Date.now();ensureCare(legacy,now);assert.equal(legacy.names.august,'Lotus');assert.equal(legacy.bond.august,42);
assert.equal(fishVitals(legacy,'august',now).growth,12);
assert(recordMeal(legacy,'august',now));assert(!recordMeal(legacy,'august',now+200));
assert.equal(fishVitals(legacy,'august',now).meals,1);assert(fishVitals(legacy,'august',now+86400000).growth>12);
legacy.companion='august';const reloaded=loadState({getItem:()=>JSON.stringify(legacy)},'x');assert.equal(reloaded.companion,'august');assert.equal(reloaded.care.august.meals,1);
applyLife(reloaded,school,now);assert(school.find(f=>f.id==='august').companion);
console.log('Living Sanctuary: legacy migration, lifecycle, feeding cooldown and companion passed.');
const {makeBuilder,projection,surfaceProjection,surfaceUnproject,safeDecor,MAX_DECOR,calendarMood}=await import('../src/features/koi-garden/ecosystem.mjs');
const draft=makeBuilder([]),lantern=draft.place('lantern',.5,.5,'a');assert(lantern);assert(lantern.x<=.28||lantern.x>=.72||lantern.y<=.24||lantern.y>=.76);
assert(draft.change('a',{rotation:90,scale:2.5}));assert.equal(draft.items[0].scale,1.8);assert(draft.undo());assert.equal(draft.items[0].rotation,0);
assert(draft.place('lotus',.5,.5,'b'));assert.equal(draft.items[1].x,.5);draft.remove('b');assert(draft.undo());assert.equal(draft.snapshot().length,2);
assert.equal(safeDecor([{id:'bad',kind:'xxx'}]).length,0);assert.equal(safeDecor([...Array(40)].map((_,i)=>({id:String(i),kind:'stone'}))).length,MAX_DECOR);
legacy.decor=draft.snapshot();legacy.autoMood=true;const state4=loadState({getItem:()=>JSON.stringify(legacy)},'x');assert.equal(state4.decor.length,2);assert.equal(state4.autoMood,true);assert.equal(state4.names.august,'Lotus');
const screen={w:1000,h:700,camera:{x:.5,y:.5},zoom:1,viewMix:0,cameraDepth:.43};const loc={x:.3,y:.7,depth:.4};const pos=surfaceProjection(loc,screen),back=surfaceUnproject(pos.x,pos.y,screen);assert(Math.abs(back.x-loc.x)<1e-6&&Math.abs(back.y-loc.y)<1e-6);assert.notDeepEqual(projection(loc,screen),projection(loc,{...screen,viewMix:1}));
assert.equal(calendarMood(new Date('2026-12-31T18:00:00Z')),'moon');assert.equal(calendarMood(new Date('2026-12-31T04:00:00Z')),'lotus');
for(let i=0;i<1000;i++)stepSchool(school,.016,i*.016,[],null,1.5,{x:.5,y:.5,depth:.5});assert(school.every(f=>Number.isFinite(f.sideAngle)&&f.depth>=.08&&f.depth<=.92));
console.log('Living Ecosystem: builder undo, placement, migration, camera inverse, calendar, depth and social movement passed.');
const dirtyDraft=makeBuilder([]);assert(!dirtyDraft.dirty);dirtyDraft.place('lotus',.4,.3,'test');assert(dirtyDraft.dirty);dirtyDraft.undo();assert(!dirtyDraft.dirty);
// Cinematic Remastered: all original identity keys survive and new fish are persistent.
const original=['august','sakura','aurelia','luna','sumi','ren','mika','amber','yuki','kaede'];
assert.deepEqual(FISH.slice(0,10).map(f=>f[0]),original);assert.equal(FISH.length,16);
assert.equal(Object.keys(legacy.care).length,16);assert(rename(legacy,'haru','Haru Test'));
assert.equal(loadState({getItem:()=>JSON.stringify(legacy)},'x').names.haru,'Haru Test');
const {pondPoint}=await import('../src/features/koi-garden/model.mjs');
for(const aspect of [1.8,1.33,.55]){
 const fish=makeSchool();let closest=1;
 const target=pondPoint(.75,.65);const edge=pondPoint(.99,.98);
 assert(Math.hypot((edge.x-.5)/.405,(edge.y-.55)/.325)<=.90000001);
 for(let k=0;k<9000;k++){
  const t=k/30;const food=t>30&&t<45?[target]:[];
  const before=fish.map(f=>({angle:f.angle,phase:f.phase}));
  stepSchool(fish,1/30,t,food,t>150&&t<155?{x:.3,y:.35}:null,aspect);
  for(let i=0;i<fish.length;i++){const f=fish[i];assert(Number.isFinite(f.phase)&&f.phase>before[i].phase);assert(Math.abs(f.angle-before[i].angle)<=1.66/30);assert(Math.hypot((f.x-.5)/.405,(f.y-.55)/.325)<=1.00000001);if(food.length)closest=Math.min(closest,Math.hypot((f.x-target.x)*aspect,f.y-target.y));}
 }
 assert(closest<.037,'food must be reachable');
}
console.log('Cinematic Remastered: 16 identities, legacy data, 5-minute bank/steering and feeding across 3 aspect ratios passed.');
// Natural Habitat: screen-space composition regression. Thresholds are 80%
// lower than the previous 16-fish preview, using the same full bounding-box
// method (ignoring foreshortening, so conservative). Not physical collisions.
const {sidePose,underwaterNear}=await import('../src/features/koi-garden/ecosystem.mjs');
const {fishLength}=await import('../src/features/koi-garden/render.mjs');
for(const [w,h,limit] of [[1600,920,6.45],[390,640,7.96],[1024,760,10.34]]){
 const school=makeSchool(),local=defaultState();ensureCare(local);applyLife(local,school);let overlaps=0,frames=0;
 const sc={w,h,zoom:1,camera:{x:.5,y:.5},cameraDepth:.15,viewMix:1};
 for(let k=0;k<3600;k++){
  const prior=school.map(f=>sidePose(f).mix);stepSchool(school,1/60,k/60,[],null,w/h);
  for(let i=0;i<school.length;i++){const pose=sidePose(school[i]);assert(pose.longitudinal>=.38&&pose.longitudinal<=1.00000001);assert(Math.abs(pose.pitch)<=.12);assert(Math.abs(pose.mix-prior[i])<.13);}
  if(k%60)continue;const bounds=school.map(f=>{const p=projection(f,sc),len=fishLength(f,sc),angle=f.sideAngle;return {...p,bw:Math.abs(Math.cos(angle))*len*.5+Math.abs(Math.sin(angle))*len,bh:Math.abs(Math.sin(angle))*len*.5+Math.abs(Math.cos(angle))*len};});
  for(let i=0;i<bounds.length;i++)for(let j=i+1;j<bounds.length;j++){const a=bounds[i],b=bounds[j],dx=Math.max(0,Math.min(a.x+a.bw/2,b.x+b.bw/2)-Math.max(a.x-a.bw/2,b.x-b.bw/2)),dy=Math.max(0,Math.min(a.y+a.bh/2,b.y+b.bh/2)-Math.max(a.y-a.bh/2,b.y-b.bh/2));if(dx*dy>.20*Math.min(a.bw*a.bh,b.bw*b.bh))overlaps++;}
  frames++;
 }
 assert(overlaps/frames<=limit,'underwater composition regression '+w+' '+overlaps/frames);
 const a={...school[0],y:.23},b={...a,y:.87};assert(underwaterNear(b)>underwaterNear(a));assert(fishLength(b,sc)>fishLength(a,sc)*3);assert(fishLength(b,{...sc,followed:b.id})>fishLength(b,sc));
 console.log('Natural Habitat:',w+'x'+h,'mean overlapping pairs',overlaps/frames);
}
// Living Water update: stable, bounded feeding assignment, depth-aware eating,
// animation respecting reduced-motion, and eased companion close-up.
const {feedingAssignments,advancePellet,pelletEater}=await import('../src/features/koi-garden/model.mjs');
const {surfaceWakes}=await import('../src/features/koi-garden/render.mjs');
const feedingSchool=makeSchool(),pellets=[{x:.45,y:.45,depth:.25,age:0},{x:.55,y:.55,depth:.25,age:0}];
const assigned=feedingAssignments(feedingSchool,pellets,1.6);assert.equal(assigned.size,4);
for(const pellet of pellets)assert.equal([...assigned.values()].filter(p=>p===pellet).length,2);
const fish0=feedingSchool[0],testPellet={x:fish0.x,y:fish0.y,depth:fish0.depth,age:0};
assert.equal(pelletEater([fish0],testPellet,1.6,1000),fish0);fish0.mealCooldownUntil=2600;
assert.equal(pelletEater([fish0],testPellet,1.6,1100),null);assert.equal(pelletEater([fish0],{...testPellet,depth:fish0.depth+.25},1.6,3000),null);
for(let i=0;i<300;i++)advancePellet(testPellet,1/30);assert(testPellet.depth>fish0.depth&&testPellet.depth<=.76);
const shallow=feedingSchool.map(f=>({...f,depth:.12,v:.055}));assert.equal(surfaceWakes({fish:shallow,quality:'high',viewMix:0}).length,5);assert.equal(surfaceWakes({fish:shallow,quality:'eco'}).length,3);assert.equal(surfaceWakes({fish:shallow,reduced:true}).length,0);assert.equal(surfaceWakes({fish:shallow,viewMix:1}).length,0);
const far={...feedingSchool[0],y:.24};const sc2={w:1600,h:920,zoom:1,viewMix:1,followed:far.id};const sizes=[0,.5,1].map(focusMix=>fishLength(far,{...sc2,focusMix}));assert(sizes[0]<sizes[1]&&sizes[1]<sizes[2]&&sizes[2]<350);
for(const aspect of [1.8,1.33,.55]){
 const fish=makeSchool(),feed=[{x:.48,y:.53,depth:.22,age:0},{x:.52,y:.57,depth:.22,age:0},{x:.52,y:.53,depth:.22,age:0},{x:.48,y:.57,depth:.22,age:0}];let consumed=0;
 for(let k=0;k<1200;k++){const t=k/60;stepSchool(fish,1/60,t,feed,null,aspect);for(let j=feed.length-1;j>=0;j--){const p=advancePellet(feed[j],1/60),eater=pelletEater(fish,p,aspect,t*1000);if(eater){consumed++;eater.satiety=100;eater.mealCooldownUntil=t*1000+1600;feed.splice(j,1);}}}
 assert(consumed>=2,'feeding reachability '+aspect+' '+consumed);console.log('Living Water feeding simulation:',aspect,consumed,'of 4 consumed');
}
console.log('Living Water: assignment, sinking, depth, wake caps, companion interpolation passed.');
// Identity remains stable across simulation, rename, and view. Each fish gets
// its own atlas cell and a deterministic shared, monotonic skin coordinate.
const {identitySpec,identitySlot,identityY,identityBackground}=await import('../src/features/koi-garden/identity.mjs');
const ids=makeSchool();assert.equal(new Set(ids.map(f=>f.identity)).size,16);
assert.equal(new Set(ids.map(f=>identityBackground(f.identity))).size,16);
for(const f of ids){const s=identitySpec(f.identity,f.sprite);assert.deepEqual(s,identitySpec(f.identity,f.sprite));assert.equal(identityY(0,s),0);assert(Math.abs(identityY(1,s)-1)<1e-8);let prev=-1;for(let i=0;i<=100;i++){const v=identityY(i/100,s);assert(v>prev);prev=v;}const cell=identitySlot(f.identity);assert(cell.column>=0&&cell.column<4&&cell.row>=0&&cell.row<4);}
assert.equal(new Set(ids.map(f=>JSON.stringify(identitySpec(f.identity,f.sprite)))).size,16);
console.log('Koi Identity: stable 16 cells, deterministic common skin mapping, monotonic anatomy coordinates passed.');
