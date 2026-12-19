import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
const strip=source=>source.replace(/^import .*;\r?\n/gm,'').replace(/^export /gm,'');
function getDomain(client,configured=true){
  return new Function('supabase','isSupabaseConfigured',strip(file('src/utils/gradebookRosterStore.js'))+
    '\nreturn {mergeSharedRosterIntoWorkspace,hydrateGradebookWithSharedRoster,saveSharedGradebookRoster};')(client,configured);
}
const user={id:'teacher-fixture'};
const workspace={id:'workspace-fixture',classProfile:{className:'12.3',schoolYear:'2026-2027',assignmentSource:'brian-team-sync'},students:[
  {id:'local-1',rosterStudentId:'master-1',code:'1',fullName:'Before',active:true,notes:'teacher note'},
  {id:'local-2',rosterStudentId:'legacy-2',code:'2',fullName:'Legacy',active:true,notes:'keep history'}
],grades:{'local-1':8,'local-2':9}};
const remote=[
  {rosterStudentId:'master-1',code:'1001',fullName:'Renamed',active:true},
  {rosterStudentId:'master-3',code:'3',fullName:'New',active:true}
];
const mock=(data,error=null)=>{
  const queries=[];
  return {queries,client:{from(table){queries.push({table});return {
    select(){return this;},eq(key,value){queries.at(-1)[key]=value;return this;},
    maybeSingle:async()=>({data,error}),insert(){throw Error('write attempted');},update(){throw Error('write attempted');}
  };}}};
};
test('canonical roster uses stable ID despite code change; notes and marks survive',()=>{
  const {mergeSharedRosterIntoWorkspace}=getDomain(null);
  const merged=mergeSharedRosterIntoWorkspace(workspace,remote,{authoritative:true});
  assert.equal(merged.students[0].id,'local-1');assert.equal(merged.students[0].code,'1001');
  assert.equal(merged.students[0].notes,'teacher note');assert.deepEqual(merged.grades,workspace.grades);
  assert.equal(merged.students.find(s=>s.id==='local-2').active,false);
  assert.equal(merged.students.find(s=>s.id==='local-2').notes,'keep history');
  assert.equal(merged.students.filter(s=>s.active).length,2);
});
test('explicit empty canonical roster keeps the old IDs but none are currently active',()=>{
  const {mergeSharedRosterIntoWorkspace}=getDomain(null);
  const merged=mergeSharedRosterIntoWorkspace(workspace,[],{authoritative:true});
  assert.deepEqual(merged.students.map(s=>s.id),workspace.students.map(s=>s.id));
  assert.equal(merged.students.filter(s=>s.active).length,0);
  assert.deepEqual(merged.grades,workspace.grades);
});
test('private class retains additive behavior, including absent rows',()=>{
  const {mergeSharedRosterIntoWorkspace}=getDomain(null);
  assert.equal(mergeSharedRosterIntoWorkspace(workspace,[]),workspace);
  const merged=mergeSharedRosterIntoWorkspace(workspace,remote);
  assert.equal(merged.students.find(s=>s.id==='local-2').active,true);
});
test('missing canonical record never reads legacy data or attempts to seed it',async()=>{
  const {client,queries}=mock(null);
  const domain=getDomain(client);
  const result=await domain.hydrateGradebookWithSharedRoster(user,workspace);
  assert.equal(result.source,'roster-master-missing');assert.equal(result.workspace,workspace);
  assert.equal(queries.length,1);assert.equal(queries[0].roster_key,'class:2026-2027||12.3');
  assert.equal((await domain.saveSharedGradebookRoster(user,workspace)).blocked,true);
  assert.equal(queries.length,1);
});
test('verified empty row is not a missing row and never seeds from legacy students',async()=>{
  const {client,queries}=mock({students:[],updated_at:'revision'});
  const result=await getDomain(client).hydrateGradebookWithSharedRoster(user,workspace);
  assert.equal(result.source,'roster-cloud');
  assert.equal(result.workspace.students.filter(s=>s.active).length,0);
  assert.equal(queries.length,1);
});
test('read error never archives or writes',async()=>{
  const {client,queries}=mock(null,{message:'network'});
  const result=await getDomain(client).hydrateGradebookWithSharedRoster(user,workspace);
  assert.equal(result.ok,false);assert.equal(result.workspace,workspace);assert.equal(queries.length,1);
});
test('assigned class lifecycle is readable, not editable; revoked/unverified class cannot share',()=>{
  const source=strip(file('src/utils/gradebookAssignmentLifecycle.js'));
  const evaluate=new Function('matchGradebookClassToAssignment',source+'\nreturn evaluateGradebookAssignmentLifecycle;')((item,assignment)=>item.className===assignment.className);
  const date=new Date('2026-12-19T09:00:00+07:00'),assignments=[{className:'12.3'}];
  const active=evaluate(workspace,assignments,'brian-team-sync',date);
  assert.equal(active.sharingAllowed,true);assert.equal(active.rosterEditable,false);
  const offline=evaluate(workspace,assignments,'assignment-sync-error',date);
  assert.equal(offline.sharingAllowed,false);assert.equal(offline.rosterEditable,false);
  assert.equal(evaluate(workspace,[],'brian-team-sync',date).status,'ended');
});
