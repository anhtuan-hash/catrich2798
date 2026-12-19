\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
-- Check all 13 review scripts landed in this disposable database. Fixtures
-- are nonpersonal identifiers; never copy actual school records into CI.
BEGIN;
INSERT INTO public.bes_homeroom_workspaces(owner_id,workspace_id,class_name,school_year,status,payload,updated_at)
SELECT '00000000-0000-4000-8000-000000000003'::uuid,id,'10.1',public.bes_current_school_year(),'active',
 jsonb_build_object('id',id,'classProfile',jsonb_build_object('className','10.1','schoolYear',public.bes_current_school_year(),'classType',kind),'students','[]'::jsonb),now()
FROM (VALUES('school-ci-home','homeroom'),('school-ci-subject','subject'))t(id,kind);
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE r jsonb; n integer; BEGIN
 r:=public.bes_my_homeroom_access_v2();
 ASSERT jsonb_array_length(r->'workspaces')=2,'authorized homeroom and subject';
 ASSERT (SELECT count(*) FROM public.bes_get_my_assigned_homeroom() WHERE workspace_id='school-ci-home')=1,'separate subject workspace must not block one homeroom';
 ASSERT (SELECT count(*) FROM public.bes_homeroom_workspaces)=2,'both authorized RLS rows';
 BEGIN
  UPDATE public.bes_homeroom_workspaces SET payload=jsonb_set(payload,'{classProfile,classType}','"subject"') WHERE workspace_id='school-ci-home';
  RAISE EXCEPTION 'Demotion unexpectedly accepted';
 EXCEPTION WHEN insufficient_privilege THEN NULL; END;
 RAISE NOTICE 'PASS homeroom + subject admission and immutable type';
END $$;
RESET ROLE;
-- Duplicate GVCN preserved as two selectable IDs, plus the independent subject.
INSERT INTO public.bes_homeroom_workspaces(owner_id,workspace_id,class_name,school_year,status,payload,updated_at)
VALUES('00000000-0000-4000-8000-000000000003','school-ci-home-second','10.1',public.bes_current_school_year(),'active',
 jsonb_build_object('id','school-ci-home-second','classProfile',jsonb_build_object('className','10.1','schoolYear',public.bes_current_school_year(),'classType','homeroom'),'students','[]'::jsonb),now());
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE r jsonb; BEGIN
 ASSERT (SELECT count(*) FROM public.bes_get_my_assigned_homeroom())=0,'duplicate homeroom never silently selected';
 r:=public.bes_my_homeroom_access_v2();
 ASSERT jsonb_array_length(r->'workspaces')=3,'three existing workspaces explicitly discoverable';
 r:=public.bes_plan_homeroom_reconciliation_v2(public.bes_current_school_year(),'10.1',false);
 ASSERT r IS NOT NULL,'reconciliation executed';
 RAISE NOTICE 'PASS duplicate GVCN preserved; no silent selection; reconciliation executed';
END $$;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.bes_weekly_teacher_dashboard(public.bes_current_school_year(),'1',0,'','',NULL);
 ASSERT r->>'assignment_source'='brian-team-master-v2','weekly master marker';
 ASSERT jsonb_array_length(r->'teacher_classes')=27,'weekly all 27 classes';
 RAISE NOTICE 'PASS weekly dashboard current canonical scope';
END $$;
-- Teacher loses homeroom role but remains subject; old GVCN IDs stay reserved.
UPDATE public.school_class_registries SET payload=jsonb_set(payload,'{assignmentLocks,10.1,homeroomTeacherId}','""'),updated_at=clock_timestamp() WHERE owner_id=auth.uid();
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.bes_my_homeroom_access_v2();
 ASSERT jsonb_array_length(r->'workspaces')=1,'only subject remains';
 ASSERT jsonb_array_length(r->'reserved_ids')=3,'revoked GVCN IDs retained';
 ASSERT (SELECT count(*) FROM public.bes_homeroom_workspaces)=1,'revoked teacher RLS';
 ASSERT (SELECT count(*) FROM public.bes_search_student_support_students('',30))=0,'former homeroom no student support fallback';
 RAISE NOTICE 'PASS GVCN revocation while subject rights remain';
END $$;
-- Restore assignment: old workspaces must not revive automatically.
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
UPDATE public.school_class_registries SET payload=jsonb_set(payload,'{assignmentLocks,10.1,homeroomTeacherId}','"00000000-0000-4000-8000-000000000003"'),updated_at=clock_timestamp() WHERE owner_id=auth.uid();
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
DO $$ DECLARE r jsonb; BEGIN
 r:=public.bes_my_homeroom_access_v2();
 ASSERT jsonb_array_length(r->'workspaces')=1,'regrant does not revive old IDs';
 ASSERT (SELECT count(*) FROM public.bes_get_my_assigned_homeroom() WHERE workspace_id NOT IN ('school-ci-home','school-ci-home-second','school-ci-subject'))=1,'fresh GVCN ID';
 RAISE NOTICE 'PASS regrant chooses unused GVCN ID';
END $$;
RESET ROLE;
ROLLBACK;
SELECT 'MASTER_DATA_V2_EXTENDED_SQL_ACCEPTANCE_PASS' AS result;
