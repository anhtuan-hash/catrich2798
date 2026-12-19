import test from 'node:test';
import assert from 'node:assert/strict';
import { createDefaultSchoolClassRegistry,assignHomeroomTeacher,toggleSubjectTeacher } from '../src/utils/schoolClassRegistry.js';
import { lockClassAssignment,preserveAssignmentLocks } from '../src/utils/schoolClassAssignmentLock.js';
import { loadMasterAssignments,saveMasterAssignments,projectMemberAssignment,validateAssignmentRegistry } from '../src/utils/schoolMasterAssignments.js';

const actor={id:'manager-fixture',role:'department_head',approved:true};
const account={id:'teacher-fixture',email:'teacher@example.invalid'};
function registry(){
  let r=createDefaultSchoolClassRegistry();
  r=assignHomeroomTeacher(r,'12.6',account.id);
  r=toggleSubjectTeacher(r,'10.1',account.id,true);
  r=toggleSubjectTeacher(r,'12.6',account.email,true);
  r.extraMetadata={keep:true};
  r.classes[0].students=[{code:'fixture',id:'fixture-id',fullName:'fixture'}];
  return r;
}
function mock(payload=registry(), revision='r1'){
  const state={payload,updated_at:revision};
  const writes=[];
  let pending=null,where={};
  const client={from(table){assert.equal(table,'school_class_registries');pending=null;where={};return {
    select(){return this;},eq(key,value){where[key]=value;return this;},
    update(fields){pending=fields;return this;},
    async maybeSingle(){
      if(where.owner_id!==actor.id)return {data:null};
      if(pending){
        writes.push({fields:pending,where:{...where}});
        if(where.updated_at!==state.updated_at)return {data:null};
        Object.assign(state,pending);
      }
      return {data:structuredClone(state)};
    },
  };}};
  return {client,state,writes};
}
test('registry must contain all 27 exact unique classes',()=>{
  const r=registry();assert.equal(validateAssignmentRegistry(r).classes.length,27);
  assert.throws(()=>validateAssignmentRegistry({...r,classes:r.classes.slice(1)}));
  assert.throws(()=>validateAssignmentRegistry({...r,classes:[r.classes[0],...r.classes.slice(0,26)]}));
});
test('projection uses account ID and case-insensitive email; not an obsolete member list',()=>{
  assert.deepEqual(projectMemberAssignment(registry(),{...account,email:account.email.toUpperCase()}),{
    teachingClasses:['10.1','12.6'],teachingGrades:['10','12'],homeroomClass:'12.6',assignmentVerified:true});
});
test('missing registry or ambiguous department membership fails closed',()=>{
  assert.equal(projectMemberAssignment(null,account).assignmentVerified,false);
  assert.deepEqual(projectMemberAssignment(registry(),account,2).teachingClasses,[]);
  assert.equal(projectMemberAssignment(registry(),{id:'not-assigned'}).assignmentVerified,true);
  assert.deepEqual(projectMemberAssignment(registry(),{id:'not-assigned'}).teachingClasses,[]);
});
test('locked class snapshot is authoritative and protected from incidental edits',()=>{
  const locked=lockClassAssignment(registry(),'10.1',actor);
  const changed=preserveAssignmentLocks(toggleSubjectTeacher(locked,'10.1',account.id,false),locked);
  assert.deepEqual(projectMemberAssignment(changed,account).teachingClasses,['10.1','12.6']);
});
test('saving compares cloud revision and preserves raw non-assignment metadata',async()=>{
  const {client,state,writes}=mock();
  const snapshot=await loadMasterAssignments(client,actor);
  const result=await saveMasterAssignments(client,actor,snapshot,r=>toggleSubjectTeacher(r,'10.2',account.id,true));
  assert.equal(writes[0].where.updated_at,'r1');
  assert.deepEqual(state.payload.extraMetadata,{keep:true});
  assert.deepEqual(state.payload.classes[0].students,[{code:'fixture',id:'fixture-id',fullName:'fixture'}]);
  assert.deepEqual(projectMemberAssignment(result.registry,account).teachingClasses,['10.1','10.2','12.6']);
});
test('stale revision never overwrites concurrent change',async()=>{
  const {client,state}=mock();
  const snapshot=await loadMasterAssignments(client,actor);
  state.updated_at='r2';state.payload=toggleSubjectTeacher(state.payload,'11.1',account.id,true);
  await assert.rejects(()=>saveMasterAssignments(client,actor,snapshot,r=>toggleSubjectTeacher(r,'10.2',account.id,true)));
  assert.deepEqual(projectMemberAssignment(state.payload,account).teachingClasses,['10.1','11.1','12.6']);
});
test('no cloud snapshot, unauthenticated/unapproved or regular teacher cannot write',async()=>{
  const {client,writes}=mock();
  const snapshot=await loadMasterAssignments(client,actor);
  for(const bad of [null,{...actor,role:'teacher'},{...actor,approved:false}]){
    await assert.rejects(()=>saveMasterAssignments(client,bad,snapshot,r=>r));
  }
  await assert.rejects(()=>saveMasterAssignments(client,actor,{registry:snapshot.registry},r=>r));
  assert.equal(writes.length,0);
});
test('duplicate homeroom assignment is not guessed',()=>{
  const r=registry();r.classes.find(row=>row.className==='10.1').assignment.homeroomTeacherId=account.id;
  const projected=projectMemberAssignment(r,account);
  assert.equal(projected.assignmentVerified,false);
  assert.equal(projected.homeroomClass,'');
});
