import assert from 'node:assert/strict';
import {test} from 'node:test';
import {readFileSync} from 'node:fs';
import {loadVerifiedAssignedSchoolDirectory,matchDirectoryStudent,normalizeVerifiedSupportSearch,schoolYearInVietnam} from '../src/utils/verifiedSchoolDirectory.js';

const year='2026-2027';
const student=(id,code,fullName,opts={})=>({rosterStudentId:id,code,fullName,...opts});
const snapshot=(className,students,opts={})=>({class_name:className,assignment_type:'subject',class_payload:{className,schoolYear:year,masterRosterVerified:true,masterRosterRevision:'2026-12-19T00:00:00Z',students,...opts}});
const makeClient=(rows,records=[])=>({
  rpc:async name=>{assert.equal(name,'get_my_assigned_school_classes');return {data:rows,error:null};},
  from:name=>{assert.equal(name,'bes_class_rosters');return {select:()=>({in:async(_,keys)=>({data:records.filter(x=>keys.includes(x.roster_key)),error:null})})};}
});
const rows=[snapshot('11.3',[student('test-one','101','Test Student'),student('test-blank','','Blank Code'),student('test-inactive','102','Inactive',{active:false}),student('test-transferred','103','Removed',{lifecycleStatus:'transferred'})]),snapshot('12.6',[]),snapshot('12.3',[student('legacy-1','L','Legacy Data')],{masterRosterVerified:false})];
test('directory includes only verified current classes and active master identities, including blank code',async()=>{
 const result=await loadVerifiedAssignedSchoolDirectory(makeClient(rows),{year});
 assert.deepEqual(result.verifiedClasses,['11.3','12.6']);
 assert.deepEqual(result.unavailableClasses,['12.3']);
 assert.deepEqual(result.students.map(x=>x.identity),['test-one','test-blank']);
 assert.equal(result.students[1].code,'');
});
test('directory never interprets stale or duplicate assignment as verified enrollment',async()=>{
 const result=await loadVerifiedAssignedSchoolDirectory(makeClient([...rows,snapshot('11.3',[student('test-two','201','Another')]),snapshot('10.1',[],{schoolYear:'2025-2026'})]),{year});
 assert.deepEqual(result.verifiedClasses,['12.6']);
 assert.deepEqual(new Set(result.unavailableClasses),new Set(['11.3','12.3']));
 assert.equal(result.students.length,0);
});
test('legacy RPC reads only exact master key, not payload or name-matched copies',async()=>{
 const old=snapshot('11.3',[student('old','500','Old')],{masterRosterVerified:undefined});
 const result=await loadVerifiedAssignedSchoolDirectory(makeClient([old],[{roster_key:'class:2026-2027||11.3',school_year:year,class_name:'11.3',updated_at:'r1',students:[student('correct','A','Verified')]}]),{year});
 assert.deepEqual(result.students.map(x=>x.identity),['correct']);
});
test('attendance and support permit stable identity or unique matching code and name, not name alone',async()=>{
 const d=await loadVerifiedAssignedSchoolDirectory(makeClient(rows),{year});
 assert.equal(matchDirectoryStudent(d,{school_class_name:'11.3',student_code:'101',student_full_name:'Test Student'})?.identity,'test-one');
 assert.equal(matchDirectoryStudent(d,{class_name:'11.3',full_name:'Test Student'}),null);
 assert.equal(matchDirectoryStudent(d,{class_name:'12.6',student_ref:'test-one'}),null);
 assert.equal(matchDirectoryStudent(d,{class_name:'11.3',student_ref:'test-blank'})?.identity,'test-blank');
 assert.equal(matchDirectoryStudent(d,{class_name:'11.3',school_year:'2025-2026',student_ref:'test-one'}),null);
 assert.equal(matchDirectoryStudent(d,{class_name:'11.3',student_code:'102',full_name:'Inactive'}),null);
 assert.equal(matchDirectoryStudent(d,{class_name:'11.3',master_student_id:'removed-id',code:'101',full_name:'Test Student'}),null);
});
test('support deduplicates across teacher workspaces while preserving the selected local reference',async()=>{
 const d=await loadVerifiedAssignedSchoolDirectory(makeClient(rows),{year});
 const result=normalizeVerifiedSupportSearch(d,[
 {class_name:'11.3',school_year:year,student_ref:'workspace-local-1',code:'101',full_name:'Test Student',workspace_id:'w-one'},
 {class_name:'11.3',school_year:year,student_ref:'workspace-local-2',code:'101',full_name:'Test Student',workspace_id:'w-two'},
 {class_name:'12.3',school_year:year,student_ref:'legacy-1',code:'L',full_name:'Legacy Data'},
 ]);
 assert.equal(result.length,1);
 assert.equal(result[0].student_ref,'workspace-local-1');
 assert.equal(result[0].master_student_id,'test-one');
});
test('Vietnam academic year switches at midnight July 1',()=>{
  assert.equal(schoolYearInVietnam(new Date('2026-06-30T16:59:59Z')),'2025-2026');
  assert.equal(schoolYearInVietnam(new Date('2026-06-30T17:00:00Z')),'2026-2027');
});
test('unavailable master source rejects instead of enabling an unverified enrollment',async()=>{
  await assert.rejects(loadVerifiedAssignedSchoolDirectory({rpc:async()=>({error:new Error('blocked')})},{year}),/blocked/);
});
const file=path=>readFileSync(new URL('../'+path,import.meta.url),'utf8');
test('review SQL retains exact key and lifecycle predicates in ten roster-consuming routines',()=>{
 const sql=file('supabase/review/master-data-v2-weekly-canonical-read.sql');
 const routines=sql.split('CREATE OR REPLACE FUNCTION public.').slice(1);
 assert.equal(routines.length,10);
 for(const f of routines){
   assert.match(f,/roster_key='class:'\|\|(?:r|roster)\.school_year\|\|'\|\|'\|\|(?:r|roster)\.class_name/);
   assert.match(f,/deletedAt/);
   assert.match(f,/lifecycleStatus/);
 }
 assert.match(sql,/Master roster unavailable for selected scope/);
 const assignment=file('supabase/review/master-data-v2-weekly-assignment-scope.sql');
 assert.match(assignment,/assignmentLocks/);assert.doesNotMatch(assignment,/department_teacher_sync/);
 assert.match(assignment,/brian-team-master-v2/);
 assert.match(assignment,/FROM public.get_my_assigned_school_classes\(\)/);
 assert.match(assignment,/bes_department_list_teacher_accounts/);
 assert.doesNotMatch(assignment,/FROM public.school_class_registries/);
 assert.match(assignment,/cardinality\(coalesce\(all_classes,ARRAY\[\]::text\[\]\)\)<>27/);
});
test('student support read gate requires active master, approved assignment and a unique identity',()=>{
 const sql=file('supabase/review/master-data-v2-student-support-scope.sql');
 assert.equal((sql.match(/masterRosterVerified/g)||[]).length,4); // two viewer + two registry-manager checks
 assert.equal((sql.match(/brian_homeroom_guard\.owner_active/g)||[]).length,2);
 assert.equal((sql.match(/HAVING count\(\*\)=1/g)||[]).length,2);
 assert.match(sql,/p.approved=true/);
 assert.doesNotMatch(sql,/department_teacher_sync/);
 assert.match(sql,/REVOKE ALL ON FUNCTION/);
});
test('consumers refresh and attendance uses main-school client, never the separate attendance client for master',()=>{
 const att=file('src/components/attendance/AttendanceClassManagementWorkspace.jsx');
 assert.match(att,/loadVerifiedAssignedSchoolDirectory\(mainSchoolClient\)/);
 assert.doesNotMatch(att,/client\.rpc\('get_my_assigned_school_classes'\)/);
 assert.match(att,/submitVerifiedEnrollment/);
 assert.match(att,/onSubmit=\{submitVerifiedEnrollment\}/);
 const weekly=file('src/components/WeeklyLearningAnalytics.jsx');
 assert.match(weekly,/assignment_source!=='brian-team-master-v2'/);
 assert.match(weekly,/bes-class-roster-updated/);
 assert.match(file('src/studentSupport/studentSupportSources.js'),/normalizeVerifiedSupportSearch/);
});

test('review permission gates fail closed on revoked creator access and ambiguous registry, keep historical owner-only',()=>{
 const gate=file('supabase/review/master-data-v2-roster-rls-read-gate.sql');
 assert.match(gate,/p.approved=true/);
 assert.match(gate,/WHEN p_roster_key='class:'\|\|p_school_year\|\|'\|\|'\|\|p_class_name/);
 assert.match(gate,/THEN public.bes_has_any_class_assignment\(p_class_name\)/);
 assert.match(gate,/ELSE p_created_by=auth.uid\(\) END/);
 assert.match(gate,/REVOKE ALL ON FUNCTION/);
 assert.match(gate,/FOR UPDATE TO authenticated\s+USING/);
 assert.equal((gate.match(/WITH CHECK/g)||[]).length,2);
 assert.equal((gate.match(/c->>'className'=bes_class_rosters.class_name/g)||[]).length,3);
 assert.doesNotMatch(gate,/CREATE POLICY[^;]+FOR DELETE/);
 const read=file('supabase/review/master-data-v2-assigned-roster-read.sql');
 assert.match(read,/FROM expanded GROUP BY name HAVING count\(\*\)=1/);
 assert.match(read,/FROM expanded e JOIN unambiguous u ON u.name=e.name CROSS JOIN me/);
 assert.match(read,/public.can_manage_brian_team\(\) AND v.owner_id=v.id/);
});

import { summarizeDashboardMasterHomeroom } from '../src/utils/dashboardMasterHomeroom.js';
const today=new Date('2026-12-19T02:00:00Z');
const homeDir={
 year,verifiedClasses:['11.3'],assignments:[{className:'11.3',type:'homeroom'}],
 students:[
  {className:'11.3',schoolYear:year,identity:'m1',code:'A',fullName:'First Student'},
  {className:'11.3',schoolYear:year,identity:'m2',code:'',fullName:'Second Student'},
  {className:'11.3',schoolYear:year,identity:'m3',code:'C',fullName:'New Student'},
 ]
};
const home={
 classProfile:{className:'11.3',schoolYear:year},
 students:[{id:'local-1',code:'A',fullName:'First Student'},{id:'local-2',rosterStudentId:'m2',fullName:'Second Student'},
 {id:'local-removed',rosterStudentId:'out',code:'Z',fullName:'Removed Student'}],
 attendance:{
  '2026-12-19|morning':{'local-1':{status:'excused'},'local-2':{status:'late'},'local-removed':{status:'unexcused'}},
  '2026-12-19|afternoon':{'local-1':{status:'unexcused'},'local-2':{status:'present'}},
 },
 alerts:[{studentId:'local-removed'},{studentId:'local-1'},{title:'class event'}],
 reminders:[{studentId:'local-removed'},{studentId:'local-2'}]
};
test('Dashboard counts authoritative enrollment, unique current absences, and excludes withdrawn learners',()=>{
 const r=summarizeDashboardMasterHomeroom(home,homeDir,'2026-12-19',today);
 assert.deepEqual(r,{studentCount:3,absentToday:1,alerts:2,reminders:1});
 assert.equal(home.students.length,3);
 assert.equal(home.attendance['2026-12-19|morning']['local-removed'].status,'unexcused');
});
test('Dashboard does not expose cached homeroom after handover or loss of verification',()=>{
 assert.equal(summarizeDashboardMasterHomeroom(home,{...homeDir,assignments:[{className:'11.3',type:'subject'}]},'2026-12-19',today),null);
 assert.equal(summarizeDashboardMasterHomeroom(home,{...homeDir,verifiedClasses:[]},'2026-12-19',today),null);
 assert.equal(summarizeDashboardMasterHomeroom({...home,classProfile:{className:'11.3',schoolYear:'2025-2026'}},homeDir,'2026-12-19',today),null);
});
test('Dashboard shows unknown attendance when no verified current mark exists, not false zero',()=>{
 assert.equal(summarizeDashboardMasterHomeroom({...home,attendance:{}},homeDir,'2026-12-19',today).absentToday,null);
 assert.equal(summarizeDashboardMasterHomeroom({...home,attendance:{'2026-12-19':{'local-2':{status:'present'}}}},homeDir,'2026-12-19',today).absentToday,0);
 assert.equal(summarizeDashboardMasterHomeroom({...home,attendance:{'2026-12-19':{'local-2':{status:'absent_two_periods'}}}},homeDir,'2026-12-19',today).absentToday,1);
});
test('Dashboard refreshes on canonical registry and roster changes and rejects cached fallback',()=>{
 const s=file('src/utils/dashboardAggregator.js');
 assert.match(s,/loadVerifiedAssignedSchoolDirectory\(getRuntimeClient\(\)/);
 assert.match(s,/bes-class-roster-updated/);
 assert.match(s,/bes-school-class-registry-updated/);
 assert.match(s,/workspace: null, source: 'master-homeroom-unverified'/);
 assert.match(file('src/components/DashboardCommandCenter.jsx'),/homeroom.absentToday == null/);
});
