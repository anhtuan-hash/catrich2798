import assert from 'node:assert/strict';
import { test } from 'node:test';
import { SCHOOL_CLASS_BLUEPRINTS } from '../src/utils/schoolClassRegistry.js';
import { indexMasterRosters, masterRosterKey, masterActiveCount, masterStudentId, planMasterMutation, planMasterImport, commitMasterMutation, commitMasterImport, planMasterTransfer, commitMasterTransfer, masterStudentActive } from '../src/utils/schoolMasterRoster.js';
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
test('atomic import uses one RPC with minimal rows and all 27 revisions, no direct updates',async()=>{
 const s=make(),plan=planMasterImport(s,{rosters:{'10.1':[{code:'T003',fullName:'New',notes:'not sent',rosterStudentId:'not sent'}],[cls]:[{code:'T001',fullName:'Renamed'},{code:'T002',fullName:'Inactive'}]}},()=> 'preview-only-id');
 const next=make();
 for(const item of plan.plans)next.set(item.record.class_name,{...item.record,updated_at:'v2',students:item.students.map(r=>r.rosterStudentId==='preview-only-id'?{...r,rosterStudentId:'server-id'}:r)});
 const c=mockClient(next);let calls=0;
 c.rpc=async(name,args)=>{
  calls++;assert.equal(name,'bes_master_import_rosters_v2');assert.equal(Object.keys(args.p_revisions).length,27);
  assert.ok(Object.values(args.p_revisions).every(v=>v==='v1'));
  assert.deepEqual(args.p_expected_classes,['10.1','11.3']);
  assert.deepEqual(args.p_rows[0],{class_name:'10.1',code:'T003',full_name:'New',birth_date:'',gender:''});
  assert.equal(args.p_expected_added,1);assert.equal(args.p_expected_updated,1);assert.equal(args.p_expected_skipped,1);
  return {data:{version:1,committed:true,changed_classes:['11.3','10.1'],added:1,updated:1,skipped_inactive:1},error:null};
 };
 const result=await commitMasterImport(c,{id:'actor',role:'admin'},year,s,plan);
 assert.equal(calls,1);assert.deepEqual(c.updates,[]);assert.equal(result.committed,true);assert.deepEqual(result.completed,['10.1','11.3']);
 assert.equal(result.snapshot.get('10.1').students[0].rosterStudentId,'server-id');
 assert.equal(result.snapshot.get(cls).students[0].notes,'preserve');assert.equal(result.snapshot.get(cls).students[1].active,false);
});
const importPlan=s=>planMasterImport(s,{rosters:{[cls]:[{code:'T001',fullName:'Renamed'}]}});
const actor={id:'actor',role:'admin',approved:true};
const ack={version:1,committed:true,changed_classes:[cls],added:0,updated:1,skipped_inactive:0};
test('stale batch import is rejected with no direct writes or retry',async()=>{
 const s=make(),c=mockClient(s);let calls=0;c.rpc=async()=>{calls++;return {data:null,error:{code:'40001'}}};
 await assert.rejects(()=>commitMasterImport(c,actor,year,s,importPlan(s)),/đã thay đổi/);
 assert.equal(calls,1);assert.deepEqual(c.updates,[]);
});
test('missing RPC fails closed without fallback',async()=>{
 const s=make(),c=mockClient(s);await assert.rejects(()=>commitMasterImport(c,actor,year,s,importPlan(s)),/chưa hỗ trợ/);
 c.rpc=async()=>({data:null,error:{code:'PGRST202'}});
 await assert.rejects(()=>commitMasterImport(c,actor,year,s,importPlan(s)),/chưa được kích hoạt/);
 assert.deepEqual(c.updates,[]);
});
test('partial or ambiguous import receipt is never success and never retried',async()=>{
 const s=make();let calls=0;
 const c={rpc:async()=>{calls++;return {data:{...ack,changed_classes:[]},error:null}},from:()=>{throw Error('unexpected refresh')}};
 await assert.rejects(()=>commitMasterImport(c,actor,year,s,importPlan(s)),/chưa xác nhận đầy đủ/);
 c.rpc=async()=>{calls++;throw Error('network')};
 await assert.rejects(()=>commitMasterImport(c,actor,year,s,importPlan(s)),/Chưa xác nhận/);
 assert.equal(calls,2);
});
test('confirmed import with stale or unavailable refresh preserves acknowledgement but disables snapshot',async()=>{
 const s=make(),c=mockClient(s);c.rpc=async()=>({data:ack,error:null});
 const result=await commitMasterImport(c,actor,year,s,importPlan(s));
 assert.equal(result.committed,true);assert.equal(result.snapshot,null);assert.match(result.refreshWarning,/đã xác nhận/);
 c.from=()=>{throw Error('offline')};const offline=await commitMasterImport(c,actor,year,s,importPlan(s));
 assert.equal(offline.committed,true);assert.equal(offline.snapshot,null);
});
test('unapproved or teacher, incomplete directory, and altered preview fail before RPC',async()=>{
 const s=make(),c=mockClient(s);let calls=0;c.rpc=async()=>{calls++;throw Error('unexpected')};
 const p=importPlan(s);await assert.rejects(()=>commitMasterImport(c,{...actor,approved:false},year,s,p),/Không có quyền/);
 await assert.rejects(()=>commitMasterImport(c,{...actor,role:'teacher'},year,s,p),/Không có quyền/);
 const incomplete=make();incomplete.delete('10.1');await assert.rejects(()=>commitMasterImport(c,actor,year,incomplete,p),/đủ 27/);
 const unversioned=make();unversioned.get(cls).updated_at='';await assert.rejects(()=>commitMasterImport(c,actor,year,unversioned,p),/phiên bản/);
 await assert.rejects(()=>commitMasterImport(c,actor,year,s,{...p,added:3}),/không còn khớp/);
 assert.equal(calls,0);
});
test('import rejects missing durable identity, unbounded payload, duplicate code',()=>{
 const s=make();delete s.get(cls).students[0].rosterStudentId;
 assert.throws(()=>importPlan(s),/định danh/);
 assert.throws(()=>planMasterImport(make(),{rosters:{[cls]:[{code:'T001',fullName:'a'.repeat(301)}]}}),/giới hạn/);
 assert.throws(()=>planMasterImport(make(),{rosters:{[cls]:[{code:'T001',fullName:'A'},{code:'t001',fullName:'Again'}]}}),/trùng/);
 let i=0;assert.throws(()=>planMasterImport(make(),{rosters:{[cls]:Array.from({length:2001},(_,n)=>({code:'U'+n,fullName:'Fixture'}))}},()=> 'new-'+(++i)),/2.000/);
});
test('unchanged import reports no writes',async()=>{
 const s=make(),c=mockClient(s);let calls=0;c.rpc=async()=>{calls++;throw Error('unexpected')};
 const plan=planMasterImport(s,{rosters:{[cls]:[{code:'T001',fullName:'Fixture A'}]}});
 const result=await commitMasterImport(c,actor,year,s,plan);assert.equal(result.committed,true);assert.deepEqual(result.completed,[]);assert.equal(calls,0);
});
test('review import SQL has deterministic whole-school lock, recomputed preview and one transactional write loop',async()=>{
 const {readFileSync}=await import('node:fs');
 const sql=readFileSync(new URL('../supabase/review/master-data-v2-atomic-import.sql',import.meta.url),'utf8');
 assert.match(sql,/SECURITY INVOKER SET search_path TO ''/);assert.doesNotMatch(sql,/SECURITY DEFINER/);
 assert.match(sql,/p.approved=true AND p.role IN \('admin','department_head'\)/);
 assert.match(sql,/ORDER BY r.roster_key FOR UPDATE/);assert.match(sql,/v_lock_count<>27/);
 assert.match(sql,/p_revisions->>r.class_name/);assert.match(sql,/gen_random_uuid\(\)/);
 assert.ok(sql.indexOf('ORDER BY r.roster_key FOR UPDATE')<sql.indexOf('UPDATE public.bes_class_rosters'));
 assert.ok(sql.indexOf('Server import plan differs')<sql.indexOf('UPDATE public.bes_class_rosters'));
 assert.doesNotMatch(sql,/DELETE FROM|TRUNCATE/);assert.match(sql,/FROM PUBLIC,anon/);
});
test('class management UI reloads roster as well as assignments and does not report partial success',async()=>{
 const {readFileSync}=await import('node:fs');
 const ui=readFileSync(new URL('../src/schoolClassBootstrap.jsx',import.meta.url),'utf8');
 assert.match(ui,/setCanonicalReload\(v=>v\+1\)/);assert.match(ui,/\[user\?\.id,canonicalReload\]/);
 assert.match(ui,/setCanonical\(result.snapshot\|\|new Map\(\)\)/);assert.doesNotMatch(ui,/result.failed/);
});

const destination='10.1';
function applyTransferFixture(s,plan){
 const next=new Map(s);
 next.set(plan.source.class_name,{...plan.source,students:plan.sourceStudents,updated_at:'v2'});
 next.set(plan.target.class_name,{...plan.target,students:plan.targetStudents,updated_at:'v2'});
 return next;
}
test('transfer preserves stable identity and old class history, without mutating input',()=>{
 const s=make(), plan=planMasterTransfer(s,year,cls,destination,'fixture-001','Class change',now);
 assert.equal(plan.sourceStudents.length,2);
 assert.equal(masterActiveCount(plan.sourceStudents),0);
 assert.equal(masterActiveCount(plan.targetStudents),1);
 assert.equal(plan.sourceStudents[0].lifecycleStatus,'transferred');
 assert.equal(plan.sourceStudents[0].transferClass,destination);
 assert.equal(plan.targetStudents[0].rosterStudentId,'fixture-001');
 assert.equal(plan.targetStudents[0].notes,'preserve');
 assert.equal(s.get(cls).students[0].active,true);
 assert.equal(s.get(destination).students.length,0);
});
test('transfer back reactivates existing transferred membership rather than duplicating it',()=>{
 const s=make(), moved=applyTransferFixture(s,planMasterTransfer(s,year,cls,destination,'fixture-001','Moved',now));
 const back=planMasterTransfer(moved,year,destination,cls,'fixture-001','Returned',now);
 assert.equal(back.targetStudents.length,2);
 assert.equal(masterActiveCount(back.targetStudents),1);
 assert.equal(back.targetStudents[0].rosterStudentId,'fixture-001');
 assert.equal(back.sourceStudents[0].lifecycleStatus,'transferred');
 assert.equal(back.targetStudents[0].transferClass,'');
});
test('restore of transferred tombstone and stale source transfer both fail closed',()=>{
 const s=make(), moved=applyTransferFixture(s,planMasterTransfer(s,year,cls,destination,'fixture-001','Moved',now));
 assert.throws(()=>planMasterMutation(moved,cls,{type:'restore',ids:['fixture-001']}),/đã chuyển lớp/);
 assert.throws(()=>planMasterTransfer(moved,year,cls,'10.2','fixture-001','Moved',now),/không còn hoạt động/);
});
test('transfer rejects duplicate active identity, conflicting code, incomplete scope, or missing reason',()=>{
 let s=make();
 s.get(destination).students.push({rosterStudentId:'other',code:'T001',fullName:'Other',active:false});
 assert.throws(()=>planMasterTransfer(s,year,cls,destination,'fixture-001','Move',now),/xung đột/);
 s=make();
 s.get(destination).students.push({rosterStudentId:'fixture-001',code:'other-code',fullName:'Other',active:true});
 assert.throws(()=>planMasterTransfer(s,year,cls,destination,'fixture-001','Move',now),/xung đột/);
 s=make();assert.throws(()=>planMasterTransfer(s,year,cls,destination,'fixture-001','',now),/lý do/);
 s.delete('10.2');assert.throws(()=>planMasterTransfer(s,year,cls,destination,'fixture-001','Move',now),/đủ 27/);
});
test('post-transfer Excel import targets only the current class and keeps prior tombstone',()=>{
 const s=make(), moved=applyTransferFixture(s,planMasterTransfer(s,year,cls,destination,'fixture-001','Moved',now));
 const imported=planMasterImport(moved,{rosters:{[destination]:[{code:'T001',fullName:'Updated name'}]}});
 assert.equal(imported.updated,1);
 assert.equal(imported.plans[0].students[0].rosterStudentId,'fixture-001');
 assert.throws(()=>planMasterImport(moved,{rosters:{[cls]:[{code:'T001',fullName:'Old name'}]}}),/lớp khác/);
 assert.throws(()=>planMasterMutation(moved,'10.2',{type:'add',student:{code:'T001',fullName:'Duplicate'}}),/đã tồn tại/);
});
test('transfer RPC is a single request with both expected revisions, no direct update',async()=>{
 const s=make(),plan=planMasterTransfer(s,year,cls,destination,'fixture-001','Moved',now);
 const moved=applyTransferFixture(s,plan);const client=mockClient(moved);let calls=0;
 client.rpc=async (name,args)=>{
   calls++;
   assert.equal(name,'bes_master_transfer_student_v2');
   assert.deepEqual(args,{p_year:year,p_from:cls,p_to:destination,p_student_id:'fixture-001',p_source_revision:'v1',p_target_revision:'v1',p_reason:'Moved'});
   return {data:{committed:true,student_id:'fixture-001',from:cls,to:destination},error:null};
 };
 const r=await commitMasterTransfer(client,{id:'actor',role:'admin'},year,s,cls,destination,'fixture-001','Moved');
 assert.equal(r.committed,true);
 assert.equal(masterActiveCount(r.snapshot.get(destination).students),1);
 assert.equal(calls,1);assert.deepEqual(client.updates,[]);
 await assert.rejects(()=>commitMasterTransfer(client,{id:'actor',role:'teacher'},year,s,cls,destination,'fixture-001','Moved'),/Không có quyền/);
 assert.equal(calls,1);
});
test('missing or rejected transfer RPC has no direct-write fallback',async()=>{
 const s=make();const client=mockClient(s);
 client.rpc=async()=>({data:null,error:{code:'PGRST202'}});
 await assert.rejects(()=>commitMasterTransfer(client,{id:'actor',role:'admin'},year,s,cls,destination,'fixture-001','Moved'),/chưa được kích hoạt/);
 assert.deepEqual(client.updates,[]);
 client.rpc=async()=>({data:null,error:{code:'40001',message:'Roster revision changed'}});
 await assert.rejects(()=>commitMasterTransfer(client,{id:'actor',role:'admin'},year,s,cls,destination,'fixture-001','Moved'),/revision changed/);
 assert.deepEqual(client.updates,[]);
});
test('confirmed transfer followed by refresh error never suggests retrying the write',async()=>{
 const s=make();
 const client={rpc:async()=>({data:{committed:true,student_id:'fixture-001',from:cls,to:destination},error:null}),from:()=>{throw Error('offline');}};
 const r=await commitMasterTransfer(client,{id:'actor',role:'admin'},year,s,cls,destination,'fixture-001','Moved');
 assert.equal(r.committed,true);assert.equal(r.snapshot,null);assert.match(r.refreshWarning,/đã xác nhận/);
});
test('blank-code student may transfer by unambiguous durable ID; same ID may not be restored elsewhere',()=>{
 const s=make();s.get(cls).students[0].code='';
 const moved=applyTransferFixture(s,planMasterTransfer(s,year,cls,destination,'fixture-001','Moved',now));
 assert.equal(moved.get(destination).students[0].code,'');
 const other=moved.get('10.2');other.students.push({rosterStudentId:'fixture-001',code:'',fullName:'Fixture A',active:false});
 assert.throws(()=>planMasterMutation(moved,'10.2',{type:'restore',ids:['fixture-001']}),/đã hoạt động/);
});

test('review SQL enforces global active identity and code, server-side locks and no hard removals',async()=>{
 const {readFileSync}=await import('node:fs');
 const sql=readFileSync(new URL('../supabase/review/master-data-v2-atomic-transfer.sql',import.meta.url),'utf8');
 assert.match(sql,/CREATE UNIQUE INDEX bes_master_one_active_identity_v2 ON private\.bes_master_enrollment_v2\(school_year,student_id\) WHERE active/);
 assert.match(sql,/CREATE UNIQUE INDEX bes_master_one_active_code_v2/);
 assert.match(sql,/Master membership must be archived, not removed/);
 assert.match(sql,/SECURITY INVOKER SET search_path TO ''/);
 assert.match(sql,/ORDER BY r\.roster_key FOR UPDATE/);
 assert.match(sql,/src\.updated_at IS DISTINCT FROM p_source_revision OR dst\.updated_at IS DISTINCT FROM p_target_revision/);
 assert.match(sql,/REVOKE TRUNCATE,TRIGGER,REFERENCES/);
 assert.match(sql,/WHERE roster_key=from_key AND updated_at=p_source_revision/);
 assert.match(sql,/WHERE roster_key=to_key AND updated_at=p_target_revision/);
 assert.ok(sql.indexOf('SET students=source_students')<sql.indexOf('SET students=target_students'));
 assert.match(sql,/^COMMIT;/m);
});
