\set ON_ERROR_STOP on
-- Disposable PostgreSQL integration fixture only. NEVER source into Supabase.
-- Deliberately refuse anything except a fresh dedicated CI database/role.
DO $$
BEGIN
 IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci'
 OR to_regnamespace('auth') IS NOT NULL OR to_regclass('public.bes_class_rosters') IS NOT NULL
 THEN RAISE EXCEPTION 'Refusing: not a fresh, disposable Brian CI database'; END IF;
 IF current_setting('server_version_num')::int / 10000 <> 17
 THEN RAISE EXCEPTION 'Expected PostgreSQL 17'; END IF;
END $$;

CREATE ROLE anon NOLOGIN;
CREATE ROLE authenticated NOLOGIN;
CREATE SCHEMA auth;
CREATE SCHEMA private;
CREATE SCHEMA ci;
REVOKE ALL ON SCHEMA private FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA auth,ci TO authenticated,anon;
CREATE FUNCTION auth.uid() RETURNS uuid LANGUAGE sql STABLE SET search_path TO ''
AS $$ SELECT nullif(current_setting('request.jwt.claim.sub',true),'')::uuid $$;
CREATE TABLE public.profiles(id uuid PRIMARY KEY,email text NOT NULL,role text NOT NULL,approved boolean NOT NULL);
CREATE TABLE public.school_class_registries(owner_id uuid PRIMARY KEY REFERENCES public.profiles(id),payload jsonb NOT NULL,updated_at timestamptz NOT NULL DEFAULT now());
CREATE TABLE public.bes_class_rosters(
 roster_key text PRIMARY KEY,class_name text NOT NULL,school_year text NOT NULL,students jsonb NOT NULL CHECK(jsonb_typeof(students)='array'),
 created_by uuid NOT NULL REFERENCES public.profiles(id),updated_by uuid REFERENCES public.profiles(id),updated_at timestamptz NOT NULL DEFAULT now()
);
-- Snapshot history is a TEST probe to prove rollback, not a substitute for production audit trigger tests.
CREATE TABLE private.ci_history(roster_key text NOT NULL,students jsonb NOT NULL,revision timestamptz NOT NULL);
CREATE FUNCTION private.ci_history_capture() RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN INSERT INTO private.ci_history VALUES(OLD.roster_key,OLD.students,OLD.updated_at); RETURN NEW; END $$;
CREATE TRIGGER ci_history_capture AFTER UPDATE ON public.bes_class_rosters FOR EACH ROW EXECUTE FUNCTION private.ci_history_capture();
CREATE FUNCTION ci.reject_second_class() RETURNS trigger LANGUAGE plpgsql SET search_path TO '' AS $$
BEGIN
 IF current_setting('ci.fail_second',true)='on' AND NEW.class_name='10.2' AND NEW.students IS DISTINCT FROM OLD.students
 THEN RAISE EXCEPTION 'CI injected second-class exception' USING ERRCODE='23514'; END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER ci_reject_second_class BEFORE UPDATE ON public.bes_class_rosters FOR EACH ROW EXECUTE FUNCTION ci.reject_second_class();

-- Helper bodies mirror the catalog semantics; auth.uid is a test-only claim emulator.
CREATE FUNCTION public.bes_current_school_year() RETURNS text LANGUAGE sql STABLE SET search_path TO public AS $$
 WITH local_clock AS (SELECT timezone('Asia/Ho_Chi_Minh',now()) AS ts)
 SELECT CASE WHEN extract(month FROM ts)>=7 THEN extract(year FROM ts)::int::text||'-'||(extract(year FROM ts)::int+1)::text
 ELSE (extract(year FROM ts)::int-1)::text||'-'||extract(year FROM ts)::int::text END FROM local_clock
$$;
CREATE FUNCTION public.bes_is_current_school_year(p_school_year text) RETURNS boolean LANGUAGE sql STABLE SET search_path TO public AS $$
 SELECT replace(replace(lower(trim(coalesce(p_school_year,''))),'–','-'),'—','-')=lower(public.bes_current_school_year())
$$;
CREATE FUNCTION public.is_admin() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND role='admin' AND approved=true)
$$;
CREATE FUNCTION public.can_manage_brian_team() RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO public AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND approved=true AND lower(coalesce(role,'')) IN
 ('admin','department_head','department-head','ttcm','to_truong','tổ trưởng','department_leader','department leader','subject_leader','subject leader','leader'))
$$;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.school_class_registries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.bes_class_rosters ENABLE ROW LEVEL SECURITY;
CREATE POLICY ci_profile_select ON public.profiles FOR SELECT TO authenticated USING(public.is_admin() OR id=(SELECT auth.uid()));
CREATE POLICY school_class_registries_select_own ON public.school_class_registries FOR SELECT TO authenticated USING(owner_id=(SELECT auth.uid()) AND public.can_manage_brian_team());
CREATE POLICY school_class_registries_update_own ON public.school_class_registries FOR UPDATE TO authenticated USING(owner_id=(SELECT auth.uid())) WITH CHECK(owner_id=(SELECT auth.uid()) AND public.can_manage_brian_team());
GRANT SELECT ON public.profiles TO authenticated;
GRANT SELECT,UPDATE ON public.school_class_registries TO authenticated;
-- Reproduce broad table grants, including maintenance grants, to test revocation.
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_class_rosters TO anon,authenticated;

INSERT INTO public.profiles VALUES
 ('00000000-0000-4000-8000-000000000001','ci-admin@invalid.example','admin',true),
 ('00000000-0000-4000-8000-000000000002','ci-manager@invalid.example','department_head',true),
 ('00000000-0000-4000-8000-000000000003','ci-assigned@invalid.example','teacher',true),
 ('00000000-0000-4000-8000-000000000004','ci-pending@invalid.example','teacher',false),
 ('00000000-0000-4000-8000-000000000005','ci-other-manager@invalid.example','department_head',true),
 ('00000000-0000-4000-8000-000000000006','ci-unassigned@invalid.example','teacher',true);
CREATE VIEW ci.class_names AS SELECT grade::text||'.'||n::text AS class_name
 FROM (VALUES(10,12),(11,6),(12,9)) AS g(grade,maximum) CROSS JOIN LATERAL generate_series(1,g.maximum)n;
GRANT SELECT ON ci.class_names TO authenticated;
INSERT INTO public.school_class_registries(owner_id,payload)
 SELECT '00000000-0000-4000-8000-000000000002',jsonb_build_object('schoolYear',public.bes_current_school_year(),
 'classes',jsonb_agg(jsonb_build_object('className',class_name,'schoolYear',public.bes_current_school_year(),'assignment',
 jsonb_build_object('homeroomTeacherId',CASE WHEN class_name='10.1' THEN '00000000-0000-4000-8000-000000000003' ELSE '' END,
 'subjectTeacherIds',CASE WHEN class_name IN ('10.1','10.2') THEN jsonb_build_array('00000000-0000-4000-8000-000000000003') ELSE '[]'::jsonb END))),
 'assignmentLocks',jsonb_object_agg(class_name,jsonb_build_object('locked',true,
 'homeroomTeacherId',CASE WHEN class_name='10.1' THEN '00000000-0000-4000-8000-000000000003' ELSE '' END,
 'subjectTeacherIds',CASE WHEN class_name IN ('10.1','10.2') THEN jsonb_build_array('00000000-0000-4000-8000-000000000003') ELSE '[]'::jsonb END)))
 FROM ci.class_names;
INSERT INTO public.bes_class_rosters
 SELECT 'class:'||public.bes_current_school_year()||'||'||class_name,class_name,public.bes_current_school_year(),
 CASE WHEN class_name='10.1' THEN '[{"rosterStudentId":"ci-id-a","code":"CI-A","fullName":"CI TOKEN A","active":true,"notes":"retain"},{"rosterStudentId":"ci-id-b","code":"CI-B","fullName":"CI TOKEN B","active":false,"lifecycleStatus":"archived","notes":"retain"}]'::jsonb
 ELSE '[]'::jsonb END,
 CASE WHEN class_name='10.1' THEN '00000000-0000-4000-8000-000000000003'::uuid ELSE '00000000-0000-4000-8000-000000000002'::uuid END,
 NULL, '2020-01-01T00:00:00Z'::timestamptz FROM ci.class_names;
CREATE FUNCTION ci.revisions() RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $$
 SELECT jsonb_object_agg(class_name,updated_at::text) FROM public.bes_class_rosters WHERE school_year=public.bes_current_school_year()
$$;
CREATE FUNCTION ci.snapshot() RETURNS jsonb LANGUAGE sql STABLE SET search_path TO '' AS $$
 SELECT jsonb_object_agg(class_name,to_jsonb(r)) FROM public.bes_class_rosters r WHERE school_year=public.bes_current_school_year()
$$;
CREATE FUNCTION ci.rows() RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
 SELECT '[{"class_name":"10.1","code":"CI-A","full_name":"CI TOKEN A NEW","birth_date":"","gender":""},
 {"class_name":"10.1","code":"CI-B","full_name":"CI TOKEN B IGNORED","birth_date":"","gender":""},
 {"class_name":"10.2","code":"CI-C","full_name":"CI TOKEN C","birth_date":"","gender":""}]'::jsonb
$$;
