import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizeHomeroomAccess,workspaceReadAllowed,workspaceWriteAllowed,localWorkspaceAllowed,allowedCatalogMetadata,
 reservedCatalogEntries,fetchHomeroomAccess,invalidateHomeroomAccess,currentHomeroomAccess,isInstitutionalHomeroom } from '../src/utils/homeroomAccess.js';
import {schoolYearInVietnam} from '../src/utils/verifiedSchoolDirectory.js';
const user={id:'local-test-actor',approved:true};
const year=schoolYearInVietnam();
const className='12.6', prior='default', fresh='school-12-6-'+year, privateId='private-a';
const raw=(overrides={})=>({version:1,actor_id:user.id,school_year:year,reserved_ids:[prior,privateId],
 workspaces:[{workspace_id:privateId,class_name:'Private workshop',school_year:year,class_type:'subject',status:'active',institutional:false}],
 scopes:[{class_name:className,class_type:'subject'}],...overrides});
const school=(id=prior,type='homeroom')=>({id,status:'active',classProfile:{className,schoolYear:year,classType:type},
 schoolAssignment:{source:'school-class-registry'},settings:{privacyMode:'balanced'}});
const privateWork={id:privateId,status:'active',classProfile:{className:'Private workshop',schoolYear:year,classType:'subject'}};
const allowedRow=(id=prior,type='homeroom')=>({workspace_id:id,class_name:className,school_year:year,class_type:type,status:'active',institutional:true});
const access=(overrides={})=>normalizeHomeroomAccess(raw(overrides),user);
test('revoked old GVCN denied even if assigned as subject',()=>{
 const a=access();assert.equal(workspaceReadAllowed(a,prior,school()),false);assert.equal(workspaceWriteAllowed(a,school()),false);
 assert.equal(localWorkspaceAllowed(a,school()),false);
});
test('former GVCN reserved ID cannot be revived by later grant',()=>{
 const a=access({scopes:[{class_name:className,class_type:'homeroom'}]});
 assert.equal(workspaceWriteAllowed(a,school()),false);assert.equal(workspaceWriteAllowed(a,school(fresh)),true);
});
test('assigned current owner can read and update verified same scope',()=>{
 const a=access({workspaces:[allowedRow()],scopes:[{class_name:className,class_type:'homeroom'}]});
 assert.equal(workspaceReadAllowed(a,prior,school()),true);assert.equal(localWorkspaceAllowed(a,school()),true);
 assert.equal(workspaceWriteAllowed(a,school()),true);
});
test('role mismatch, old year, private spoof and device-only cannot write current class',()=>{
 const a=access({workspaces:[allowedRow()],scopes:[{class_name:className,class_type:'homeroom'},{class_name:className,class_type:'subject'}]});
 for(const w of [school(prior,'subject'),{...school(),classProfile:{...school().classProfile,schoolYear:'2020-2021'}},
  {...school(),settings:{privacyMode:'device-only'}},{...privateWork,id:prior}])assert.equal(workspaceWriteAllowed(a,w),false);
});
test('subject teacher can only create deterministic assigned subject workspace via master sync',()=>{
 const a=access();assert.equal(workspaceWriteAllowed(a,school(fresh,'subject')),true);
 assert.equal(workspaceWriteAllowed(a,school(fresh,'homeroom')),false);
 assert.equal(workspaceWriteAllowed(a,{...school(fresh,'subject'),schoolAssignment:{}}),false);
});
test('metadata-only catalog never includes revoked scope or unverified school rows',()=>{
 const a=access();assert.deepEqual(allowedCatalogMetadata(a,[{id:prior,className},{id:fresh,className},privateWork]).map(x=>x.id),[privateId]);
 assert.deepEqual(reservedCatalogEntries(a,[privateWork]).map(x=>x.id),[prior]);assert.equal(workspaceReadAllowed(a,privateId,privateWork),true);
});
test('wrong actor, duplicate scope, invalid type, fake allowed rows fail closed',()=>{
 for(const r of [raw({actor_id:'other'}),raw({scopes:[{class_name:className,class_type:'subject'},{class_name:className,class_type:'subject'}]}),
 raw({workspaces:[allowedRow()]}),raw({reserved_ids:[prior,prior]}),raw({workspaces:[{...allowedRow(),institutional:false}]})])
  assert.throws(()=>normalizeHomeroomAccess(r,user),/INVALID/);
});
test('schema class, prefix and school assignment mark institutional even if legacy default ID',()=>{
 assert.equal(isInstitutionalHomeroom(school()),true);assert.equal(isInstitutionalHomeroom({id:fresh}),true);
 assert.equal(isInstitutionalHomeroom({id:prior,schoolAssignment:{source:'school-class-registry'}}),true);
 assert.equal(isInstitutionalHomeroom(privateWork),false);
});
test('new RPC only; no old route or local cache fallback after API missing',async()=>{
 invalidateHomeroomAccess(user);const calls=[];
 await assert.rejects(fetchHomeroomAccess({rpc:n=>{calls.push(n);return {error:{code:'PGRST202'}};}},user),/NOT_DEPLOYED/);
 assert.deepEqual(calls,['bes_my_homeroom_access_v2']);assert.equal(currentHomeroomAccess(user),null);
});
test('scope refresh ignores a delayed result from before invalidation',async()=>{
 invalidateHomeroomAccess(user);let finish;
 const late=fetchHomeroomAccess({rpc:()=>new Promise(resolve=>{finish=resolve;})},user);
 invalidateHomeroomAccess(user);
 const latest=await fetchHomeroomAccess({rpc:()=>({data:raw()})},user);
 finish({data:raw({workspaces:[allowedRow()],scopes:[{class_name:className,class_type:'homeroom'}]})});
 await assert.rejects(late,/STALE/);assert.equal(currentHomeroomAccess(user),latest);
 assert.equal(currentHomeroomAccess({...user,id:'other'}),null);invalidateHomeroomAccess(user);
});
const read=p=>fs.readFileSync(new URL('../'+p,import.meta.url),'utf8');
const sql=read('supabase/review/master-data-v2-homeroom-revocation.sql');
test('SQL checks exact registry, approval, current year, durable revocation plus restrictive RLS',()=>{
 assert.match(sql,/\(SELECT count\(\*\) FROM effective\)=1/);assert.match(sql,/assignmentLocks/);
 assert.match(sql,/approved=true/);assert.match(sql,/p_year=public\.bes_current_school_year\(\)/);
 assert.match(sql,/NOT EXISTS\(SELECT 1 FROM brian_homeroom_guard\.revoked_workspaces/);
 assert.equal((sql.match(/ AS RESTRICTIVE/g)||[]).length,56);
 assert.match(sql,/REVOKE TRUNCATE,TRIGGER,REFERENCES/);
 assert.match(sql,/FOR UPDATE TO authenticated USING[\s\S]*WITH CHECK/);
 assert.match(sql,/REVOKE ALL ON ALL FUNCTIONS IN SCHEMA brian_homeroom_guard FROM PUBLIC,anon,authenticated/);
});
test('ledger stores only old owner, workspace ID and time; no mutation of original records on registry change',()=>{
 const ledger=sql.slice(sql.indexOf('CREATE TABLE brian_homeroom_guard.revoked_workspaces'),sql.indexOf('ALTER TABLE brian_homeroom_guard.revoked_workspaces'));
 assert.doesNotMatch(ledger,/payload|student|credential/i);
 const block=sql.slice(sql.indexOf('CREATE FUNCTION brian_homeroom_guard.record_revocations'),sql.indexOf('CREATE TRIGGER bes_homeroom_registry_revocation_v2'));
 assert.match(block,/INSERT INTO brian_homeroom_guard\.revoked_workspaces/);assert.doesNotMatch(block,/UPDATE public\.|DELETE FROM public\./);
});
test('all four public portal functions use active owner gate before selecting code match',()=>{
 const names=['get_homeroom_portal','acknowledge_homeroom_notice','submit_homeroom_portal_response','submit_homeroom_subject_feedback'];
 for(const n of names){const start=sql.indexOf('CREATE OR REPLACE FUNCTION public.'+n+'(');assert.ok(start>=0);
 const block=sql.slice(start,sql.indexOf('$function$;',start));assert.match(block,/FROM public\.bes_homeroom_portals\s+where brian_homeroom_guard\.portal_active/i);}
});
test('UI hides records until verified, polls, invalidates and never publishes stale workspace',()=>{
 const page=read('src/pages/HomeroomWorkspace.jsx'),store=read('src/utils/homeroomClassWorkspaceStore.js'),preferred=read('src/preferredHomeroomEntry.js');
 assert.match(page,/if\(!accessReady\)\{/);assert.match(page,/if \(!accessReady \|\| typeof window/);
 assert.match(page,/setInterval[\s\S]*25000/);assert.match(page,/invalidateHomeroomAccess\(currentUser\)/);assert.match(page,/verifyHomeroomAccess\(currentUser,workspaceId\)/);
 assert.match(store,/if\(!workspaceWriteAllowed\(access,prepared\)\)return accessDenied/);
 assert.match(store,/const local = institution \? prepared : persistByPrivacyMode/);
 assert.doesNotMatch(preferred,/fastPreferredHomeroom|localStorage/);assert.match(preferred,/homerooms\.length!==1/);
});
test('Student Support source must remain actively assigned; former GVCN cannot read private source via subject scope',()=>{
 const source=read('supabase/review/master-data-v2-student-support-scope.sql');
 assert.equal((source.match(/brian_homeroom_guard\.owner_active/g)||[]).length,2);
 assert.equal((source.match(/NOT brian_homeroom_guard\.is_school/g)||[]).length,2);
});

test('Dashboard checks revoked workspace ID as well as current class assignment before using local history',()=>{
 const src=read('src/utils/dashboardAggregator.js');
 assert.match(src,/fetchHomeroomAccess\(getRuntimeClient\(\),user\)/);
 assert.match(src,/localWorkspaceAllowed\(access,workspace\)/);
 assert.match(src,/HOMEROOM_ACCESS_EVENT/);
 assert.ok(src.indexOf('localWorkspaceAllowed(access,workspace)')<src.indexOf("source: 'local-private-summary'"));
});
