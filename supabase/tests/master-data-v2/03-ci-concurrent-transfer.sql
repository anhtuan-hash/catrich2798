\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
SET application_name='brian_ci_race_transfer';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE src timestamptz; dst timestamptz; receipt jsonb; BEGIN
 SELECT updated_at INTO src FROM public.bes_class_rosters WHERE class_name='10.1';
 SELECT updated_at INTO dst FROM public.bes_class_rosters WHERE class_name='10.2';
 receipt:=public.bes_master_transfer_student_v2(public.bes_current_school_year(),'10.1','10.2','ci-id-a',src,dst,'CI concurrency test');
 ASSERT receipt->>'committed'='true','transfer statement accepted';
END $$;
\echo CI_TRANSFER_LOCKS_HELD
-- Do not release the row locks until the other session is visibly waiting
-- for one. Time bound keeps a broken test from hanging the hosted runner.
RESET ROLE;
DO $$
DECLARE saw_wait boolean:=false; deadline timestamptz:=clock_timestamp()+interval '15 seconds';
BEGIN
 LOOP
  PERFORM pg_stat_clear_snapshot();
  SELECT EXISTS(SELECT 1 FROM pg_stat_activity WHERE application_name='brian_ci_race_import' AND wait_event_type='Lock') INTO saw_wait;
  EXIT WHEN saw_wait OR clock_timestamp()>deadline;
  PERFORM pg_sleep(0.1);
 END LOOP;
 ASSERT saw_wait,'other session must actually wait on a PostgreSQL lock';
END $$;
COMMIT;
\echo CI_TRANSFER_COMMITTED_AFTER_OBSERVED_LOCK
