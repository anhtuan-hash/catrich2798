import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCHOOL_CLASS_BLUEPRINTS } from '../src/utils/schoolClassRegistry.js';
import { indexMasterRosters, masterRosterKey, masterActiveCount, masterStudentId, planMasterMutation, planMasterImport, commitMasterMutation, commitMasterImport } from '../src/utils/schoolMasterRoster.js';
const year='2026-2027', now='2026-12-19T00:00:00Z', cls='11.3';
const make = () => indexMasterRosters(SCHOOL_CLASS_BLUEPRINTS.map(({className})=> ({
  roster_key: masterRosterKey(year,className), class_name:className,school_year:year,updated_at:'v1',
  students: className===cls ? [{rosterStudentId:'fixture-001',code:'T001',fullName:'Fixture A',active:true,notes:'preserve'},
    {rosterStudentId:'fixture-002',code:'T002',fullName:'Fixture B',active:false,archivedAt:'old'}] : [],
})),year);
test('counts true zero separately from expected count; excludes inactive',()=>{
  const snapshot=make();
  assert.equal(snapshot.size,27);assert.equal(masterActiveCount(snapshot.get('10.1').students),0);
  assert.equal(masterActiveCount(snapshot.get(cls).students),1);
});
test('rejects legacy sources and wrong year',()=>{
  const rows=[...make().values(),{roster_key:'owner:test',school_year:year,class_name:cls,students:[{}]}];
  assert.equal(indexMasterRosters(rows,year).size,27);
});
test('soft delete retains record ID and unrelated fields',()=>{
  const p=planMasterMutation(make(),cls,{type:'delete',ids:['fixture-001']},now);
  assert.equal(p.students.length,2);assert.equal(masterActiveCount(p.students),0);
  assert.equal(masterStudentId(p.students[0]),'fixture-001');assert.equal(p.students[0].notes,'preserve');
  assert.equal(p.students[0].archivedAt,now);
});
test('restore retains original ID',()=>{
  const p=planMasterMutation(make(),cls,{type:'restore',ids:['fixture-002']},now);
  assert.equal(masterActiveCount(p.students),2);assert.equal(masterStudentId(p.students[1]),'fixture-002');
});
test('adding requires school-wide snapshot, unique code, immutable id',()=>{
  const s=make(); const p=planMasterMutation(s,'10.1',{type:'add',student:{code:'T003',fullName:'Fixture C'}},now,()=> 'new-id');
  assert.equal(masterStudentId(p.students[0]),'new-id');
  assert.throws(()=>planMasterMutation(s,'10.1',{type:'add',student:{code:'t001',fullName:'Other'}},now),/đã tồn tại/);
  assert.throws(()=>planMasterMutation(s,'10.1',{type:'add',student:{fullName:'Other'}},now),/bắt buộc/);
  s.delete('10.2');assert.throws(()=>planMasterMutation(s,'10.1',{type:'add',student:{code:'T003',fullName:'Other'}},now),/đủ 27/);
});
test('import edits existing name in place, preserves omissions and inactive',()=>{
  const p=planMasterImport(make(),{rosters:{[cls]:[{code:'T001',fullName:'Renamed'},{code:'T002',fullName:'Fixture B'},{code:'T003',fullName:'New'}]}},()=> 'new-id');
  assert.equal(p.added,1);assert.equal(p.updated,1);assert.equal(p.skippedInactive,1);
  assert.equal(p.plans[0].students.length,3);assert.equal(p.plans[0].students[0].rosterStudentId,'fixture-001');
  assert.equal(p.plans[0].students[0].notes,'preserve');assert.equal(p.plans[0].students[1].active,false);
});
test('import rejects cross-class matches and absent code',()=>{
  assert.throws(()=>planMasterImport(make(),{rosters:{'10.1':[{code:'T001',fullName:'Other'}]}}),/lớp khác/);
  assert.throws(()=>planMasterImport(make(),{rosters:{[cls]:[{fullName:'Other'}]}}),/cần mã/);
});
function mockClient(snapshot,{fail=false}={}) {
  const rows=[...snapshot.values()];const updates=[];
  return {updates,from(table) {
    assert.equal(table,'bes_class_rosters');let patch=null,filters={};
    const chain={select(){return chain},eq(key,value){filters[key]=value;return chain},like(){return chain},
      update(value){patch=value;return chain},
      then(resolve){return Promise.resolve({data:rows,error:null}).then(resolve)},
      async maybeSingle(){updates.push({patch,filters});if(fail)return {data:null,error:null};
        const row=rows.find(x=>x.roster_key===filters.roster_key&&x.updated_at===filters.updated_at);
        return {data:row?{...row,...patch}:null,error:null};}};
    return chain;
  }};
}
test('commits only canonical row with version guard and fails closed on denied write',async()=>{
  const s=make();const user={id:'test-actor',role:'department_head'};
  const c=mockClient(s);await commitMasterMutation(c,user,year,s,cls,{type:'delete',ids:['fixture-001']});
  assert.equal(c.updates.length,1);assert.equal(c.updates[0].filters.updated_at,'v1');
  assert.deepEqual(Object.keys(c.updates[0].patch).sort(),['students','updated_at','updated_by']);
  await assert.rejects(()=>commitMasterMutation(mockClient(s,{fail:true}),user,year,s,cls,{type:'delete',ids:['fixture-001']}),/chưa lưu/);
  await assert.rejects(()=>commitMasterMutation(c,{...user,role:'teacher'},year,s,cls,{type:'delete',ids:['fixture-001']}),/Không có quyền/);
});
test('stale versions prevent writes',async()=>{
  const s=make(), other=make();other.get(cls).updated_at='v2';
  const c=mockClient(other);await assert.rejects(()=>commitMasterMutation(c,{id:'actor',role:'admin'},year,s,cls,{type:'delete',ids:['fixture-001']}),/vừa thay đổi/);
  assert.equal(c.updates.length,0);
});
test('batch import clearly returns failed class, no false success',async()=>{
  const s=make(), c=mockClient(s,{fail:true});
  const plan=planMasterImport(s,{rosters:{[cls]:[{code:'T001',fullName:'Renamed'}]}});
  const result=await commitMasterImport(c,{id:'actor',role:'admin'},year,s,plan);
  assert.equal(result.failed,cls);assert.deepEqual(result.completed,[]);
});
