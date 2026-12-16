import assert from 'node:assert/strict';
import {proofMode,proofMetadata,createEditorialProof} from '../src/utils/weeklyProofEditorial.js';
assert.equal(proofMode({viewing:true,early:true}).title,'Đã theo dõi bài tập');
assert.match(proofMode({early:true,partial:true}).note,/chưa ghi điểm/);
assert.equal(proofMode().title,'Hoàn thành bài tập');
assert.deepEqual(proofMetadata({title:'Term 2 | Grade 10 | Week 01 | Day 03'}),['02','10','01','03']);
assert.deepEqual(proofMetadata({grade:'12',week_key:'SY26-HK2-W21',day_index:5}),['02','12','21','05']);
assert.deepEqual(proofMetadata({title:'Legacy'}),['—','—','—','—']);
const written=[],images=[],scales=[],canvases=[];
class MockImage{naturalWidth=1176;naturalHeight=882;set src(v){images.push(v);queueMicrotask(()=>this.onload());}}
globalThis.Image=MockImage;
const ctx={scale:(x,y)=>scales.push([x,y]),font:'',measureText:s=>({width:s.length*12}),fillText:(s,x,y,max)=>written.push({s,x,y,max}),createLinearGradient:()=>({addColorStop(){}})};
for(const key of ['fillRect','beginPath','rect','clip','save','restore','drawImage','stroke','moveTo','lineTo','roundRect','fill','arc'])ctx[key]=()=>{};
globalThis.document={fonts:{ready:Promise.resolve()},createElement:()=>{const canvas={getContext:()=>ctx,toBlob:fn=>fn(new Blob(['test'],{type:'image/png'}))};canvases.push(canvas);return canvas;}};
const code='BES-ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789';
const result=await createEditorialProof({item:{grade:'10',week_key:'SY26-HK2-W01',day_index:1},identity:{student_name:'Nguyễn Văn A',class_code:'10.1'},proofCode:code,durationLabel:'00:10',startedAt:'2026-12-16T09:51:00Z',confirmedAt:'2026-12-16T09:51:10Z',early:true,partial:true});
assert.equal(result.type,'image/png');assert.equal(canvases[0].width,3072);assert.equal(canvases[0].height,1920);assert.deepEqual(scales,[[2,2]]);assert.equal(ctx.imageSmoothingQuality,'high');assert.equal(images.filter(s=>s.includes('06_Mono_Black.svg')).length,1);
assert.equal(written.find(x=>x.s===code).max,568);assert.ok(written.some(x=>x.s==='16:51 · 16/12/2026'));assert.ok(written.some(x=>x.s==='Academic Qualifications'));assert.ok(written.some(x=>x.s==='Nguyễn Văn A'));
console.log('PASS: proof modes, exact logo asset, dynamic metadata, complete receipt code and footer');
