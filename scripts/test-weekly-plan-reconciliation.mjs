import fs from 'node:fs/promises';
import assert from 'node:assert/strict';
const src=await fs.readFile(new URL('../src/components/WeeklyCsvImport.jsx',import.meta.url),'utf8');
const helper=src.slice(src.indexOf('export async function readPlanReconciliation'),src.indexOf('const clean='));
const {readPlanReconciliation,planStatusLabel,verifiedPlanScore}=await import('data:text/javascript;base64,'+Buffer.from(helper).toString('base64'));
const now='2026-12-18T01:00:00Z';
const result={server_time:now,total:4,targets:3,completed:1,due:1,upcoming:1,rows:[
 {state:'completed',source:'direct',actual_at:now,actual_score:7,actual_max_score:10,planned_score:9.5},
 {state:'due',planned_score:9.5},{state:'upcoming',planned_score:10}]};
const client={rpc:async(name)=>{assert.equal(name,'bes_weekly_excel_plan_reconciliation');return {data:result,error:null}}};
assert.deepEqual(await readPlanReconciliation(client),result);
assert.equal(verifiedPlanScore(result.rows[0]),'7.00');
assert.equal(verifiedPlanScore(result.rows[1]),'—');
assert.equal(verifiedPlanScore(result.rows[2]),'—');
assert.equal(verifiedPlanScore({...result.rows[0],actual_score:0}),'0.00');
assert.equal(verifiedPlanScore({...result.rows[0],actual_score:null}),'—');
assert.equal(verifiedPlanScore({...result.rows[0],actual_score:12}),'—');
assert.match(planStatusLabel(result.rows[0]),/Đã hoàn thành/);
assert.match(planStatusLabel(result.rows[1]),/chờ xác thực/);
assert.match(planStatusLabel(result.rows[2]),/chưa đến hạn/);
await assert.rejects(readPlanReconciliation({rpc:async()=>({data:{...result,completed:2},error:null})}),/Không nhận được/);
await assert.rejects(readPlanReconciliation({rpc:async()=>({data:{...result,rows:[{state:'completed',planned_score:9}]},error:null})}),/Không nhận được/);
await assert.rejects(readPlanReconciliation({rpc:async()=>({error:Error('denied')})}),/denied/);
assert.match(src,/setInterval\(refreshArchive,60000\)/);
assert.match(src,/result\.changed\)onImported/);
console.log('PASS: plan state is read-only, verified result score, no planned score leakage, validation, automatic refresh.');
