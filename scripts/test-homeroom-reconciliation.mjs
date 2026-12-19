import {test} from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {normalizeHomeroomReviewReport,loadHomeroomReconciliation,reviewRiskFlags,HISTORY_COLLECTIONS,RECONCILIATION_RPC} from '../src/utils/homeroomReconciliation.js';

const year='2026-2027',className='12.6',stamp='2026-12-19T00:00:00Z';
const scope={className,schoolYear:year,user:{id:'isolated-fixture',approved:true},now:new Date(stamp)};
function makeReport(){
 const base={students:2,linked_students:2,attendance_sessions:2,locked_sessions:0,raw_marks:4,mapped_marks:4,portal_links:0,
  updated_at:stamp,collections:Object.fromEntries(HISTORY_COLLECTIONS.map(k=>[k,0]))};
 return {read_only:true,merge_permitted:false,retains_both_sources:true,version:1,status:'review_required',class_name:className,school_year:year,
  master_revision:stamp,captured_at:stamp,active_workspace_count:2,detail_requested:false,detail_truncated:false,
  workspaces:[{...base,side:1,workspace_id:'fixture-live',portal_links:1},{...base,side:2,workspace_id:'fixture-other',locked_sessions:1}],
  summary:{master_students:2,matched_students:2,missing_master_ids:0,duplicate_master_ids:0,credential_conflicts:2,unmapped_marks:0,invalid_sessions:0,
    invalid_workspace_shapes:0,unresolved_local_students:0,common_sessions:1,union_sessions:3,first_only_sessions:1,second_only_sessions:1,
    same_status:1,same_status_different_metadata:1,one_sided_shared_marks:0,conflicting_statuses:1,locked_conflicting_statuses:1,orphaned_locks:0,portal_config_differs:false},
  conflict_days:[{conflict_date:'2026-08-21',mark_count:1,locked_count:1}],conflict_details:[]};
}
test('valid aggregate report remains read-only and preserves both revisions',()=>{
 const r=normalizeHomeroomReviewReport(makeReport(),scope);
 assert.equal(r.readOnly,true);assert.equal(r.mergePermitted,false);assert.equal(r.summary.union_sessions,3);
 assert.equal(r.workspaces[0].workspace_id,'fixture-live');assert.equal(r.workspaces[1].updated_at,stamp);
});
test('unknown fields including accidental private values are discarded',()=>{
 const raw=makeReport();raw.portalPin='never render';raw.payload={students:['fixture-private']};raw.workspaces[0].studentData='private';raw.workspaces[0].collections.other='private';
 const normalized=normalizeHomeroomReviewReport(raw,scope);
 assert.doesNotMatch(JSON.stringify(normalized),/never render|fixture-private|studentData|portalPin|payload/);
});
test('wrong scope, mutation capability and stale/unknown report contracts are rejected',()=>{
 for(const patch of [{class_name:'11.3'},{school_year:'2025-2026'},{read_only:false},{merge_permitted:true},{version:2},{master_revision:''}]){
  assert.throws(()=>normalizeHomeroomReviewReport({...makeReport(),...patch},scope),/INVALID_REPORT/);
 }
});
test('impossible pair, negative counts, mismatched totals and unrequested detail are rejected',()=>{
 for(const mutate of [
  r=>{r.workspaces[1].workspace_id=r.workspaces[0].workspace_id;},
  r=>{r.summary.union_sessions=9;},r=>{r.summary.credential_conflicts=-1;},
  r=>{r.summary.locked_conflicting_statuses=2;},r=>{r.conflict_days[0].mark_count=2;},
  r=>{r.workspaces[0].mapped_marks=2;},r=>{r.conflict_details=[{student_name:'Fixture'}];}
 ]){const raw=makeReport();mutate(raw);assert.throws(()=>normalizeHomeroomReviewReport(raw,scope),/INVALID_REPORT/);}
});
test('explicit detail request only retains authorized conflict fields, not IDs or credentials',()=>{
 const r=makeReport();r.detail_requested=true;r.conflict_details=[{session_key:'2026-08-21|am',student_name:'Fixture learner',first_status:'present',second_status:'excused',is_locked:true,portalPin:'secret',master_id:'id'}];
 const normalized=normalizeHomeroomReviewReport(r,{...scope,includeDetails:true});
 assert.equal(normalized.conflictDetails[0].student_name,'Fixture learner');
 assert.equal(normalized.conflictDetails[0].is_locked,true);
 assert.doesNotMatch(JSON.stringify(normalized),/secret|"master_id":|portalPin/);
});
test('pair unavailable never becomes a writable empty merge',()=>{
 const r=makeReport();r.status='pair_unverified';r.active_workspace_count=1;r.workspaces=[];r.conflict_days=[];
 for(const k of Object.keys(r.summary))if(!['master_students','portal_config_differs'].includes(k))r.summary[k]=0;
 const next=normalizeHomeroomReviewReport(r,scope);
 assert.deepEqual(reviewRiskFlags(next),['PAIR_UNVERIFIED']);assert.equal(next.mergePermitted,false);
});
test('risk checklist identifies locked attendance, metadata, credentials and existing portal separately',()=>{
 const flags=reviewRiskFlags(normalizeHomeroomReviewReport(makeReport(),scope));
 for(const f of ['PRESERVE_BOTH_ORIGINALS','HISTORY_REVIEW','ATTENDANCE_REVIEW','LOCKED_RECORDS','PORTAL_REVIEW','METADATA_REVIEW','PROTECT_EXISTING_PORTAL'])assert.ok(flags.includes(f));
 assert.ok(!flags.includes('IDENTITY_CONFLICT'));
});
test('fetch uses exactly the scoped read-only RPC with details off by default',async()=>{
 let calls=0;
 const c={rpc:async(name,args)=>{calls++;assert.equal(name,RECONCILIATION_RPC);assert.deepEqual(args,{p_year:year,p_class:className,p_include_details:false});return {data:makeReport(),error:null};},from(){throw Error('No direct payload fetch');}};
 const r=await loadHomeroomReconciliation(c,scope);assert.equal(r.summary.master_students,2);assert.equal(calls,1);
 await assert.rejects(()=>loadHomeroomReconciliation(c,{...scope,schoolYear:'2025-2026'}),/INVALID_SCOPE/);
 await assert.rejects(()=>loadHomeroomReconciliation(c,{...scope,user:{id:'fixture',approved:false}}),/UNAUTHORIZED/);
 assert.equal(calls,1);
});
test('missing, denied or failed RPC returns safe error rather than local payload fallback',async()=>{
 for(const [code,expected] of [['PGRST202','NOT_DEPLOYED'],['42501','UNAUTHORIZED'],['unexpected','UNAVAILABLE']]){
  const c={rpc:async()=>({error:{code,message:'untrusted server detail'}}),from(){throw Error('No fallback');}};
  await assert.rejects(()=>loadHomeroomReconciliation(c,scope),new RegExp(expected));
 }
});
test('review SQL has invoker authorization, exact owner/year/assignment, no DML, opt-in conflict detail',()=>{
 const source=readFileSync(new URL('../supabase/review/master-data-v2-homeroom-reconciliation.sql',import.meta.url),'utf8');
 const sql=source.replace(/^\s*--.*$/gm,'');
 assert.match(sql,/STABLE SECURITY INVOKER SET search_path TO ''/);
 assert.match(sql,/p.id=v_actor AND p.approved=true/);
 assert.match(sql,/assignment_type='homeroom'/);
 assert.match(sql,/masterRosterVerified'='true'/);
 assert.match(sql,/w.owner_id=i.actor AND w.school_year=i.school_year/);
 assert.match(sql,/p_include_details boolean DEFAULT false/);
 assert.match(sql,/CROSS JOIN input i WHERE i.include_details/);
 assert.match(sql,/'merge_permitted',false/);
 assert.match(sql,/REVOKE ALL ON FUNCTION.*FROM PUBLIC,anon/);
 assert.doesNotMatch(sql,/\b(?:INSERT\s+INTO|UPDATE\s+public\.|DELETE\s+FROM|TRUNCATE\s+TABLE)\b/i);
 assert.doesNotMatch(sql,/SECURITY DEFINER/);
});
test('read-only component never persists or invokes merge paths, and mounts in classes and safety',()=>{
 const ui=readFileSync(new URL('../src/components/homeroom/HomeroomReconciliationPanel.jsx',import.meta.url),'utf8');
 const page=readFileSync(new URL('../src/pages/HomeroomWorkspace.jsx',import.meta.url),'utf8');
 assert.match(ui,/loadHomeroomReconciliation/);assert.match(ui,/run\(!report.detailRequested\)/);
 assert.match(ui,/seq===request.current/);assert.doesNotMatch(ui,/localStorage|sessionStorage|\.insert\(|\.update\(|\.delete\(|commitMaster/);
 assert.match(page,/visibleTab === 'classes' \|\| visibleTab === 'safety'/);
});
