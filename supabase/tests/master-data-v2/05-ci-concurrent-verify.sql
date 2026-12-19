\set ON_ERROR_STOP on
DO $$ BEGIN
 IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF;
 ASSERT (SELECT count(*) FROM private.bes_master_enrollment_v2 WHERE student_id='ci-id-a' AND active)=1,'exactly one active membership';
 ASSERT (SELECT count(*) FROM private.bes_master_enrollment_v2 WHERE student_code='ci-c')=0,'concurrent import added nothing';
 ASSERT (SELECT students->0->>'fullName' FROM public.bes_class_rosters WHERE class_name='10.1')='CI TOKEN A','concurrent import did not rename';
 ASSERT (SELECT students->0->>'lifecycleStatus' FROM public.bes_class_rosters WHERE class_name='10.1')='transferred','source retained';
 ASSERT (SELECT count(*) FROM private.ci_history)=2,'only successful transfer history';
 RAISE NOTICE 'PASS concurrent invariant: one active membership, no partial import, correct history';
END $$;
SELECT 'MASTER_DATA_V2_POSTGRES_CONCURRENCY_PASS' AS result;
