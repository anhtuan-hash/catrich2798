import assert from 'node:assert/strict';
import {decodeWeeklyCsv} from '../src/utils/weeklyCsvFormat.mjs';
const req=["Bài luyện tập","Họ và tên","Lớp","Thời gian nộp","Thời lượng (giây)","Điểm","Điểm tối đa"];
const sample=["Lesson, \"quoted\"","Học Sinh Thử","12.3","2026-12-01T09:00:00Z","50","8","10"];
const encode=(row,d=',')=>row.map(v=>'"'+v.replaceAll('"','""')+'"').join(d);
for(const d of [',',';','\t']){
 const h=encode(req,d),r=encode(sample,d);
 for(const input of [h+'\r\n'+r,encode([h])+'\r\n'+encode([r]),h+'\r\n'+encode([r])])assert.deepEqual(decodeWeeklyCsv('\uFEFF'+input,req).rows,[req,sample]);
}
assert.equal(decodeWeeklyCsv(encode(req)+'\n'+encode(sample.slice(0,-1)),req).rows[1].length,6);
const multi=sample.map((s,i)=>i===0?'line 1\nline 2':s);assert.deepEqual(decodeWeeklyCsv(encode(req)+'\n'+encode(multi),req).rows[1],multi);
console.log('11 CSV format regression cases passed');
