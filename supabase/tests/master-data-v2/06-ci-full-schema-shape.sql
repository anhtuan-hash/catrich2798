\set ON_ERROR_STOP on
-- Test-only catalog shape of production relations; no records/default secrets copied.
DO $$ BEGIN IF current_database()<>'brian_master_ci' OR current_user<>'brian_ci' OR to_regclass('private.ci_history') IS NULL THEN RAISE EXCEPTION 'Disposable CI database required'; END IF; END $$;
ALTER TABLE public.bes_class_rosters ADD COLUMN grade text GENERATED ALWAYS AS (split_part(class_name,'.',1)) STORED;
ALTER TABLE public.profiles ADD COLUMN full_name text NOT NULL DEFAULT 'CI ROLE TOKEN', ADD COLUMN school text NOT NULL DEFAULT '', ADD COLUMN created_at timestamptz NOT NULL DEFAULT now(), ADD COLUMN permissions jsonb NOT NULL DEFAULT '{"allowed":[]}'::jsonb;
UPDATE public.profiles SET permissions='{"allowed":["department:publish"]}' WHERE role='department_head';
CREATE SCHEMA extensions;
CREATE EXTENSION pgcrypto WITH SCHEMA extensions;
CREATE TABLE private.weekly_daily_attempts (
  "token" uuid,
  "practice_id" uuid,
  "student_name" text,
  "class_code" text,
  "student_code" text,
  "started_at" timestamp with time zone,
  "last_beat" timestamp with time zone,
  "active_seconds" integer,
  "proof_code" text,
  "progress" jsonb,
  "result_id" bigint,
  "early_allowed" boolean,
  "early_tries" integer,
  "early_window" timestamp with time zone
);
ALTER TABLE private.weekly_daily_attempts ENABLE ROW LEVEL SECURITY;
CREATE TABLE private.weekly_daily_verify_limits (
  "device" text,
  "window_at" timestamp with time zone,
  "tries" integer
);
ALTER TABLE private.weekly_daily_verify_limits ENABLE ROW LEVEL SECURITY;
CREATE TABLE public.bes_class_roster_history (
  "id" bigint,
  "roster_key" text,
  "class_name" text,
  "school_year" text,
  "grade" text,
  "action" text,
  "students" jsonb,
  "source_updated_at" timestamp with time zone,
  "changed_by" uuid,
  "changed_at" timestamp with time zone,
  "changed_by_label" text
);
ALTER TABLE public.bes_class_roster_history ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.bes_class_roster_history TO authenticated;
CREATE POLICY ci_base_read ON public.bes_class_roster_history FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.bes_gradebook_workspaces (
  "owner_id" uuid,
  "owner_email" text,
  "workspace_id" text,
  "class_name" text,
  "school_year" text,
  "grade" text,
  "semester" text,
  "class_type" text,
  "status" text,
  "archived_at" timestamp with time zone,
  "student_count" integer,
  "payload" jsonb,
  "migrated_from_homeroom" boolean,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_gradebook_workspaces ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.bes_gradebook_workspaces TO authenticated;
CREATE POLICY ci_base_read ON public.bes_gradebook_workspaces FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.bes_homeroom_announcements (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "title" text,
  "content" text,
  "audience" jsonb,
  "scheduled_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "due_at" timestamp with time zone,
  "attachment_name" text,
  "status" text,
  "payload" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_announcements ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_announcements TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_announcements FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_attendance (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "attendance_date" date,
  "session_name" text,
  "period_no" integer,
  "status" text,
  "note" text,
  "evidence_name" text,
  "locked" boolean,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_attendance ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_attendance TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_attendance FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_audit_logs (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "actor_email" text,
  "action" text,
  "entity_type" text,
  "entity_ref" text,
  "source" text,
  "before_data" jsonb,
  "after_data" jsonb,
  "created_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_audit_logs ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_audit_logs TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_audit_logs FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_backups (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "label" text,
  "payload" jsonb,
  "created_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_backups ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_backups TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_backups FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_documents (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "document_type" text,
  "title" text,
  "period" text,
  "content" text,
  "metadata" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_documents ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_documents TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_documents FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_feedback_inbox (
  "id" uuid,
  "portal_id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "subject" text,
  "teacher_name" text,
  "teacher_email" text,
  "period" text,
  "level" text,
  "comment" text,
  "suggested_action" text,
  "status" text,
  "created_at" timestamp with time zone,
  "reviewed_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_feedback_inbox ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_feedback_inbox TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_feedback_inbox FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_incidents (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "occurred_at" timestamp with time zone,
  "severity" text,
  "title" text,
  "description" text,
  "action_taken" text,
  "follow_up_at" timestamp with time zone,
  "status" text,
  "evidence_name" text,
  "payload" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_incidents ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_incidents TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_incidents FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_learning_records (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "subject" text,
  "period" text,
  "assessment_type" text,
  "score" numeric,
  "weight" numeric,
  "locked" boolean,
  "metadata" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_learning_records ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_learning_records TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_learning_records FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_parent_contacts (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "contact_at" timestamp with time zone,
  "channel" text,
  "subject" text,
  "message" text,
  "response_status" text,
  "follow_up_at" timestamp with time zone,
  "attachment_name" text,
  "payload" jsonb,
  "created_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_parent_contacts ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_parent_contacts TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_parent_contacts FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_portal_attempts (
  "id" uuid,
  "portal_id" uuid,
  "reader_role" text,
  "student_ref" text,
  "failed_count" integer,
  "locked_until" timestamp with time zone,
  "last_attempt_at" timestamp with time zone,
  "last_success_at" timestamp with time zone,
  "ip_address" inet
);
ALTER TABLE public.bes_homeroom_portal_attempts ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_portal_attempts TO authenticated,anon;
CREATE TABLE public.bes_homeroom_portal_receipts (
  "id" uuid,
  "portal_id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "notice_id" text,
  "student_ref" text,
  "reader_role" text,
  "reader_name" text,
  "read_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_portal_receipts ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_portal_receipts TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_portal_receipts FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_portal_responses (
  "id" uuid,
  "portal_id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "notice_id" text,
  "student_ref" text,
  "reader_role" text,
  "reader_name" text,
  "message" text,
  "status" text,
  "created_at" timestamp with time zone,
  "reviewed_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_portal_responses ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_portal_responses TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_portal_responses FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_portals (
  "id" uuid,
  "owner_id" uuid,
  "owner_email" text,
  "workspace_id" text,
  "parent_code" text,
  "student_code" text,
  "subject_code" text,
  "payload" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_portals ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_portals TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_portals FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_students (
  "id" uuid,
  "owner_id" uuid,
  "workspace_id" text,
  "student_ref" text,
  "code" text,
  "full_name" text,
  "lifecycle_status" text,
  "profile" jsonb,
  "archived_at" timestamp with time zone,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_students ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_students TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_students FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.bes_homeroom_workspaces (
  "id" uuid,
  "owner_id" uuid,
  "owner_email" text,
  "workspace_id" text,
  "class_name" text,
  "school_year" text,
  "payload" jsonb,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone,
  "status" text,
  "semester" text,
  "archived_at" timestamp with time zone
);
ALTER TABLE public.bes_homeroom_workspaces ENABLE ROW LEVEL SECURITY;
GRANT SELECT,INSERT,UPDATE,DELETE,TRUNCATE,TRIGGER,REFERENCES ON public.bes_homeroom_workspaces TO authenticated,anon;
CREATE POLICY ci_base_owner_access ON public.bes_homeroom_workspaces FOR ALL TO authenticated USING(owner_id=(SELECT auth.uid()) OR public.is_admin()) WITH CHECK(owner_id=(SELECT auth.uid()) OR public.is_admin());
CREATE TABLE public.department_teacher_sync (
  "department_head_id" uuid,
  "department_id" text,
  "teacher_id" uuid,
  "department_name" text,
  "department_short_name" text,
  "member" jsonb,
  "assignments" jsonb,
  "document_requirements" jsonb,
  "absences" jsonb,
  "evaluations" jsonb,
  "source_updated_at" timestamp with time zone,
  "synced_at" timestamp with time zone
);
ALTER TABLE public.department_teacher_sync ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.department_teacher_sync TO authenticated;
CREATE POLICY ci_base_read ON public.department_teacher_sync FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.weekly_practice_csv_imports (
  "id" bigint,
  "practice_id" uuid,
  "student_name" text,
  "student_key" text,
  "class_code" text,
  "submitted_at" timestamp with time zone,
  "duration_seconds" integer,
  "score" numeric,
  "max_score" numeric,
  "recognition" text,
  "imported_by" uuid,
  "imported_at" timestamp with time zone,
  "import_metadata" jsonb,
  "statistics_publish_at" timestamp with time zone
);
ALTER TABLE public.weekly_practice_csv_imports ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_practice_csv_imports TO authenticated;
CREATE POLICY ci_base_read ON public.weekly_practice_csv_imports FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.weekly_practice_events (
  "id" bigint,
  "practice_id" uuid,
  "event_type" text,
  "device_id" text,
  "metadata" jsonb,
  "created_at" timestamp with time zone
);
ALTER TABLE public.weekly_practice_events ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_practice_events TO authenticated;
CREATE POLICY ci_base_read ON public.weekly_practice_events FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.weekly_practice_excel_plans (
  "id" bigint,
  "practice_id" uuid,
  "student_name" text,
  "student_key" text,
  "class_code" text,
  "submitted_at" timestamp with time zone,
  "duration_seconds" integer,
  "score" numeric,
  "max_score" numeric,
  "imported_by" uuid,
  "imported_at" timestamp with time zone
);
ALTER TABLE public.weekly_practice_excel_plans ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_practice_excel_plans TO authenticated;
CREATE POLICY ci_base_read ON public.weekly_practice_excel_plans FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.weekly_practice_items (
  "id" uuid,
  "title" text,
  "description" text,
  "week_key" text,
  "school_year" text,
  "grade" text,
  "category" text,
  "cefr" text,
  "question_count" integer,
  "duration_minutes" integer,
  "opens_at" timestamp with time zone,
  "closes_at" timestamp with time zone,
  "status" text,
  "allow_retake" boolean,
  "max_attempts" integer,
  "collect_results" boolean,
  "show_answers" boolean,
  "storage_bucket" text,
  "storage_path" text,
  "file_name" text,
  "file_size" bigint,
  "created_by" uuid,
  "created_at" timestamp with time zone,
  "updated_at" timestamp with time zone,
  "published_at" timestamp with time zone,
  "is_featured" boolean,
  "day_index" smallint,
  "result_mode" text
);
ALTER TABLE public.weekly_practice_items ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_practice_items TO authenticated;
CREATE POLICY ci_base_read ON public.weekly_practice_items FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE TABLE public.weekly_practice_results (
  "id" bigint,
  "practice_id" uuid,
  "device_id" text,
  "student_name" text,
  "class_code" text,
  "student_code" text,
  "score" numeric,
  "max_score" numeric,
  "correct_count" integer,
  "question_count" integer,
  "duration_seconds" integer,
  "answers" jsonb,
  "metadata" jsonb,
  "created_at" timestamp with time zone,
  "proof_path" text,
  "daily_submission_key" text
);
ALTER TABLE public.weekly_practice_results ENABLE ROW LEVEL SECURITY;
GRANT SELECT ON public.weekly_practice_results TO authenticated;
CREATE POLICY ci_base_read ON public.weekly_practice_results FOR SELECT TO authenticated USING(public.can_manage_brian_team());
CREATE OR REPLACE FUNCTION public.bes_department_list_teacher_accounts()
 RETURNS TABLE(id uuid, email text, full_name text, role text, approved boolean, school text, created_at timestamp with time zone)
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select
    p.id,
    p.email,
    p.full_name,
    p.role,
    p.approved,
    p.school,
    p.created_at
  from public.profiles p
  where public.can_manage_brian_team()
    and p.approved = true
    and lower(coalesce(p.role, 'teacher')) in (
      'teacher', 'department_head', 'department-head',
      'ttcm', 'to_truong', 'tổ trưởng', 'department_leader',
      'department leader', 'subject_leader', 'subject leader', 'leader'
    )
  order by lower(coalesce(p.full_name, p.email));
$function$;
CREATE OR REPLACE FUNCTION public.bes_weekly_dashboard_analytics(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 return jsonb_build_object('official',public.bes_weekly_learning_analytics(p_year,p_term,p_week,p_grade,p_class),'simulation',public.bes_weekly_simulation_analytics(p_year,p_term,p_week,p_grade,p_class));
end;
$function$;
CREATE OR REPLACE FUNCTION public.bes_weekly_master_metadata_valid(m jsonb, submitted timestamp with time zone)
 RETURNS boolean
 LANGUAGE plpgsql
 IMMUTABLE
 SET search_path TO ''
AS $function$
declare k text; v jsonb; first_at timestamptz; last_at timestamptz;
begin
 if jsonb_typeof(m) is distinct from 'object' or octet_length(m::text)>12000 then return false; end if;
 for k,v in select key,value from jsonb_each(m) loop
  if k in ('first_open_at','last_open_at') then
   if jsonb_typeof(v) is distinct from 'string' or (v#>>'{}') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' then return false; end if;
   if not isfinite((v#>>'{}')::timestamptz) or (v#>>'{}')::timestamptz>submitted then return false; end if;
  elsif k in ('open_count','viewed_count','correct_count','question_count','submission_count') then
   if jsonb_typeof(v) is distinct from 'number' or v::text !~ '^\d+$' or v::text::numeric>1000000 then return false; end if;
  elsif k in ('evidence_code','evidence_reference') then
   if jsonb_typeof(v) is distinct from 'string' or char_length(v#>>'{}')>2048 or (v#>>'{}') ~ '[[:cntrl:]]' then return false; end if;
  else return false;
  end if;
 end loop;
 first_at:=(m->>'first_open_at')::timestamptz; last_at:=(m->>'last_open_at')::timestamptz;
 return (first_at is null or last_at is null or first_at<=last_at)
  and (m->>'correct_count' is null or m->>'question_count' is null or (m->>'correct_count')::integer<=(m->>'question_count')::integer);
exception when others then return false;
end;$function$;
CREATE OR REPLACE FUNCTION public.can_publish_department()
 RETURNS boolean
 LANGUAGE sql
 STABLE SECURITY DEFINER
 SET search_path TO 'public'
AS $function$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and approved = true
      and (
        lower(coalesce(role, '')) in ('admin', 'ttcm', 'to_truong', 'tổ trưởng', 'department_leader', 'department leader', 'subject_leader', 'subject leader', 'leader')
        or coalesce(permissions->'allowed', '[]'::jsonb) ? 'department:publish'
      )
  );
$function$;
-- These legacy helpers are deliberately non-operational; they supply only exact dependency signatures for compilation tests. No destructive workflow or rate-limit success can be tested using these stubs.
CREATE FUNCTION public.app_public_rate_limit_allow(p_scope text,p_key text,p_limit integer,p_window_seconds integer) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.bes_cloud_archived_match_v1(p_item jsonb,p_ids text[],p_codes text[],p_names text[]) RETURNS boolean LANGUAGE sql AS $$ SELECT false $$;
CREATE FUNCTION public.bes_cloud_archived_purge_fast_v2(p_doc jsonb,p_ids text[],p_codes text[],p_names text[]) RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'CI legacy purge stub: never execute'; END $$;
CREATE FUNCTION public.bes_cloud_archived_purge_v1(p_doc jsonb,p_ids text[],p_codes text[],p_names text[]) RETURNS jsonb LANGUAGE plpgsql AS $$ BEGIN RAISE EXCEPTION 'CI legacy purge stub: never execute'; END $$;
