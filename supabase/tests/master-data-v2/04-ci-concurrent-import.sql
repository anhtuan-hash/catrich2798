\set ON_ERROR_STOP on
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
SET application_name='brian_ci_race_import';
SET statement_timeout='25s';
BEGIN;
SET LOCAL ROLE authenticated;
SELECT set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
DO $$ DECLARE revisions jsonb; BEGIN
 revisions:=ci.revisions();
 -- First transaction has changed 10.1/10.2 but not committed. This
 -- snapshot must be the original revision; RPC must then wait and fail CAS.
 ASSERT revisions->>'10.1' LIKE '2020-01-01%','overlap captured old snapshot';
 BEGIN
  PERFORM public.bes_master_import_rosters_v2(public.bes_current_school_year(),revisions,ci.rows(),1,1,1,ARRAY['10.1','10.2']);
  RAISE EXCEPTION 'Concurrent stale import unexpectedly accepted';
 EXCEPTION WHEN serialization_failure THEN
  ASSERT SQLERRM LIKE 'Roster revision or shape changed%','expected stale snapshot rejection';
 END;
 RAISE NOTICE 'PASS concurrent import waited; rejected stale whole-school revision';
END $$;
ROLLBACK;
