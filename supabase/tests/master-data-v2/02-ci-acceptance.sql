\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
CREATE POLICY bes_class_rosters_select ON public.bes_class_rosters FOR SELECT TO authenticated
 USING(public.bes_can_access_class_roster_v3(roster_key,created_by,class_name,school_year));

-- Actual role execution; never pass by testing as the database owner.
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE n int; BEGIN
 ASSERT (SELECT count(*) FROM public.get_my_assigned_school_classes())=2,'assigned class scope';
 ASSERT (SELECT count(*) FROM public.lesson_check_list_assigned_class_rosters() WHERE class_payload->>'masterRosterVerified'='true')=2,'assessment canonical read';
 ASSERT (SELECT count(*) FROM public.bes_class_rosters)=2,'teacher RLS scope';
 UPDATE public.bes_class_rosters SET students='[]'::jsonb WHERE class_name='10.1';
 GET DIAGNOSTICS n=ROW_COUNT; ASSERT n=0,'teacher direct write denied';
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),ci.revisions(),ci.rows(),1,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Teacher import unexpectedly accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RAISE NOTICE 'PASS assigned teacher read / denied mutation / assessment';
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
DO $$ BEGIN ASSERT (SELECT count(*) FROM public.bes_class_rosters)=0,'pending denied'; ASSERT (SELECT count(*) FROM public.get_my_assigned_school_classes())=0,'pending assignment denied'; RAISE NOTICE 'PASS pending account'; END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
DO $$ BEGIN
 ASSERT (SELECT count(*) FROM public.bes_class_rosters)=0,'non-owner TTCM denied';
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),(SELECT jsonb_object_agg(class_name,'2020-01-01T00:00:00Z'::text) FROM ci.class_names),ci.rows(),1,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Non-owner import unexpectedly accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RAISE NOTICE 'PASS non-owner TTCM';
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
DO $$ BEGIN ASSERT (SELECT count(*) FROM public.bes_class_rosters)=27,'admin full scope'; RAISE NOTICE 'PASS admin full scope'; END $$;
RESET ROLE;
SET LOCAL ROLE anon;
DO $$ BEGIN
 ASSERT (SELECT count(*) FROM public.bes_class_rosters)=0,'anon no rows';
 ASSERT NOT has_function_privilege(current_user,'public.bes_master_import_rosters_v2(text,jsonb,jsonb,integer,integer,integer,text[])','EXECUTE'),'anon RPC ACL';
 ASSERT NOT has_table_privilege(current_user,'public.bes_class_rosters','TRUNCATE'),'anon cannot truncate';
 RAISE NOTICE 'PASS anonymous denial';
END $$;
RESET ROLE;
ROLLBACK;

BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE before jsonb; revisions jsonb; receipt jsonb; BEGIN
 ASSERT (SELECT count(*) FROM public.bes_class_rosters)=27,'TTCM full directory';
 ASSERT NOT has_table_privilege(current_user,'public.bes_class_rosters','TRUNCATE'),'no authenticated truncate';
 before:=ci.snapshot(); revisions:=ci.revisions();
 -- A stale revision in a THIRD, unchanged class must veto all changes.
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),jsonb_set(revisions,'{10.3}','"2019-01-01T00:00:00Z"'),ci.rows(),1,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Stale revision unexpectedly accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 ASSERT ci.snapshot()=before,'stale revision leaves all rows unchanged';
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),revisions,ci.rows(),2,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Incorrect preview unexpectedly accepted';
 EXCEPTION WHEN serialization_failure THEN NULL; END;
 ASSERT ci.snapshot()=before,'mismatched preview leaves all rows unchanged';
 -- Inject failure only in SECOND changed class, after first update ran.
 PERFORM set_config('ci.fail_second','on',true);
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),revisions,ci.rows(),1,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Injected failure unexpectedly accepted';
 EXCEPTION WHEN check_violation THEN ASSERT SQLERRM='CI injected second-class exception','expected injected failure'; END;
 PERFORM set_config('ci.fail_second','off',true);
 ASSERT ci.snapshot()=before,'second class failure rolls back first';
 RAISE NOTICE 'PASS current TTCM / whole-school stale version / preview mismatch / second-class rollback';
END $$;
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT count(*) FROM private.ci_history)=0,'history rolled back'; ASSERT (SELECT count(*) FROM private.bes_master_enrollment_v2)=2,'projection rolled back'; RAISE NOTICE 'PASS rollback includes history and projection'; END $$;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE receipt jsonb; old_revision timestamptz; new_revision timestamptz; BEGIN
 receipt:=public.bes_master_import_rosters_v2(public.bes_current_school_year(),ci.revisions(),ci.rows(),1,1,1,ARRAY['10.1','10.2']);
 ASSERT receipt->>'committed'='true' AND (receipt->>'added')::int=1 AND (receipt->>'updated')::int=1 AND (receipt->>'skipped_inactive')::int=1,'atomic receipt';
 ASSERT (SELECT students->0->>'rosterStudentId' FROM public.bes_class_rosters WHERE class_name='10.1')='ci-id-a','stable master ID';
 ASSERT (SELECT students->0->>'notes' FROM public.bes_class_rosters WHERE class_name='10.1')='retain','metadata preserved';
 ASSERT (SELECT students->1->>'active' FROM public.bes_class_rosters WHERE class_name='10.1')='false','inactive unchanged';
 ASSERT (SELECT students->0->>'rosterStudentId' FROM public.bes_class_rosters WHERE class_name='10.2') ~ '^[0-9a-f-]{36}$','durable server ID';
 RAISE NOTICE 'PASS atomic two-class import';
 SELECT updated_at INTO old_revision FROM public.bes_class_rosters WHERE class_name='10.1';
 SELECT updated_at INTO new_revision FROM public.bes_class_rosters WHERE class_name='10.2';
 receipt:=public.bes_master_transfer_student_v2(public.bes_current_school_year(),'10.1','10.2','ci-id-a',old_revision,new_revision,'CI transfer');
 ASSERT receipt->>'committed'='true','transfer committed';
 ASSERT (SELECT students->0->>'lifecycleStatus' FROM public.bes_class_rosters WHERE class_name='10.1')='transferred','old membership retained';
 ASSERT (SELECT count(*) FROM public.bes_class_rosters r CROSS JOIN LATERAL jsonb_array_elements(r.students)s WHERE r.class_name='10.2' AND s->>'rosterStudentId'='ci-id-a' AND s->>'active'='true')=1,'target same ID active';
 RAISE NOTICE 'PASS transfer preserves old membership and stable identity';
 BEGIN
  UPDATE public.bes_class_rosters SET students=students||'[{"rosterStudentId":"ci-id-a","code":"CI-A","active":true}]'::jsonb,updated_by=auth.uid() WHERE class_name='10.3';
  RAISE EXCEPTION 'Duplicate active ID unexpectedly accepted';
 EXCEPTION WHEN unique_violation THEN NULL; END;
 BEGIN
  UPDATE public.bes_class_rosters SET students='[]',updated_by=auth.uid() WHERE class_name='10.1';
  RAISE EXCEPTION 'Destructive roster mutation unexpectedly accepted';
 EXCEPTION WHEN check_violation THEN NULL; END;
 RAISE NOTICE 'PASS global uniqueness / no hard removal';
END $$;
RESET ROLE;
DO $$ BEGIN ASSERT (SELECT count(*) FROM private.bes_master_enrollment_v2 WHERE student_id='ci-id-a' AND active)=1,'unique active projection'; ASSERT (SELECT count(*) FROM private.ci_history)=4,'two import and two transfer history rows'; RAISE NOTICE 'PASS projection and history after committed statements'; END $$;
-- Revoke teacher on effective lock, then observe assignment and direct roster reads.
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
UPDATE public.school_class_registries SET payload=jsonb_set(jsonb_set(payload,'{assignmentLocks,10.1,homeroomTeacherId}','""'),'{assignmentLocks,10.1,subjectTeacherIds}','[]'),updated_at=clock_timestamp() WHERE owner_id=auth.uid();
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ BEGIN
 ASSERT (SELECT count(*) FROM public.get_my_assigned_school_classes())=1,'revocation propagated';
 ASSERT (SELECT count(*) FROM public.bes_class_rosters WHERE class_name='10.1')=0,'former creator cannot read revoked roster';
 RAISE NOTICE 'PASS teacher revocation (including former roster creator)';
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'MASTER_DATA_V2_POSTGRES_ACCEPTANCE_PASS' AS result;
