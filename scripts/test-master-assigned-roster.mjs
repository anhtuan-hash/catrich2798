import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {verifyAssignedRosterRows,reconcileVerifiedHomeroomRoster,isMasterHomeroomWorkspace,changesMasterMembership} from '../src/utils/verifiedAssignedRoster.js';
import plugin from '../build/supabaseEgressOptimizationPlugin.js';
const year='2026-2027',className='12.6',key='class:2026-2027||12.6',revision='2026-12-19';
const row={class_name:className,class_payload:{schoolYear:year,students:[{id:'legacy'}]}};
const master={roster_key:key,class_name:className,school_year:year,updated_at:revision,students:[{rosterStudentId:'m1',fullName:'Fixture',code:'new',active:true}]};
const client=(data,error=null)=>({from(table){assert.equal(table,'bes_class_rosters');return{select(){return this;},in(field,keys){assert.equal(field,'roster_key');assert.deepEqual(keys,[key]);return Promise.resolve({data,error});}}}});
const base={id:'school-12-6-2026-2027',schoolAssignment:{source:'school-class-registry'},classProfile:{className,schoolYear:year},
 students:[{id:'local',rosterStudentId:'m1',code:'old',notes:'keep',active:true},{id:'old2',rosterStudentId:'m2',active:true,notes:'history'}],
 attendance:[{studentId:'local'}]};
test('only exact canonical snapshot may replace legacy payload',async()=>{
 const [verified]=await verifyAssignedRosterRows(client([master]),[row]);
 assert.equal(verified.class_payload.masterRosterVerified,true);assert.deepEqual(verified.class_payload.students,master.students);
 for(const result of [[],[{...master,school_year:'2025-2026'}],[{...master,roster_key:'private:example'}]]) {
  const [bad]=await verifyAssignedRosterRows(client(result),[row]);assert.equal(bad.class_payload.masterRosterVerified,false);assert.deepEqual(bad.class_payload.students,[]);
 }
});
test('RPC verified empty differs from unavailable; do not retry explicit unverified marker',async()=>{
 const [empty]=await verifyAssignedRosterRows(null,[{...row,class_payload:{...row.class_payload,masterRosterVerified:true,masterRosterRevision:revision,students:[]}}]);
 assert.equal(empty.class_payload.masterRosterVerified,true);
 assert.equal(reconcileVerifiedHomeroomRoster(base,empty.class_payload).students.filter(s=>s.active).length,0);
 const [bad]=await verifyAssignedRosterRows(client(null,{message:'RLS'}),[row]);
 assert.equal(reconcileVerifiedHomeroomRoster(base,bad.class_payload),base);
});
test('stable ID survives code change; archived history and teacher notes retained',()=>{
 const next=reconcileVerifiedHomeroomRoster(base,{masterRosterVerified:true,masterRosterRevision:revision,students:master.students});
 assert.equal(next.students[0].id,'local');assert.equal(next.students[0].code,'new');assert.equal(next.students[0].notes,'keep');assert.equal(next.students[1].active,false);assert.equal(next.students[1].notes,'history');assert.deepEqual(next.attendance,base.attendance);
});
test('identity conflict aborts without mutation',()=>{
 const duplicate={...base,students:[...base.students,{id:'dupe',rosterStudentId:'m1'}]};
 assert.throws(()=>reconcileVerifiedHomeroomRoster(duplicate,{masterRosterVerified:true,masterRosterRevision:revision,students:master.students}),/định danh/);
});
test('guard allows notes and rejects membership or class changes',()=>{
 assert.equal(isMasterHomeroomWorkspace(base),true);
 assert.equal(isMasterHomeroomWorkspace({id:'private'}),false);
 assert.equal(changesMasterMembership(base,{...base,students:base.students.map(s=>({...s,notes:'changed'}))}),false);
 assert.equal(changesMasterMembership(base,{...base,students:[]}),true);
 assert.equal(changesMasterMembership(base,{...base,classProfile:{...base.classProfile,schoolYear:'2025-2026'}}),true);
 assert.equal(changesMasterMembership(base,{...base,students:base.students.map(s=>({...s,active:false}))}),true);
});
test('production optimizer preserves exact year lookup and verified cloud reconciliation',()=>{
 const code=readFileSync(new URL('../src/assignedSchoolClassBootstrap.js',import.meta.url),'utf8');
 const out=plugin().transform(code,'/repo/src/assignedSchoolClassBootstrap.js');
 assert.match(out,/verifyAssignedRosterRows\(supabase, result\?\.data/);
 assert.match(out,/item\.schoolYear === schoolYear/);
 assert.match(out,/listAssignedSchoolClasses\(user, \{ force: true \}\)/);
 assert.match(out,/if \(!item\.masterRosterVerified\)/);
 assert.doesNotMatch(out,/flushPendingAssignedStudentRosters|filterPermanentlyDeletedStudents|demoteOtherHomeroomWorkspace/);
 assert.match(out,/HOMEROOM_HANDOVER_REQUIRED/);
});
