-- REVIEW ONLY; isolated database and authenticated UAT before release.
-- Apply after verified assignment and permanent-delete guard drafts.
-- No existing payload, portal credentials, grades or attendance are changed.
-- The only new persistent state is a minimal revocation ledger. It prevents
-- re-granting a former workspace when the same teacher is later reassigned.
BEGIN;
CREATE SCHEMA IF NOT EXISTS brian_homeroom_guard;
REVOKE ALL ON SCHEMA brian_homeroom_guard FROM PUBLIC,anon,authenticated;
GRANT USAGE ON SCHEMA brian_homeroom_guard TO authenticated;
CREATE TABLE brian_homeroom_guard.revoked_workspaces (
 owner_id uuid NOT NULL, workspace_id text NOT NULL,
 revoked_at timestamptz NOT NULL DEFAULT statement_timestamp(),
 PRIMARY KEY(owner_id,workspace_id)
);
ALTER TABLE brian_homeroom_guard.revoked_workspaces ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE brian_homeroom_guard.revoked_workspaces FROM PUBLIC,anon,authenticated;

CREATE FUNCTION brian_homeroom_guard.is_school(p_id text,p_class text,p_payload jsonb)
RETURNS boolean LANGUAGE sql IMMUTABLE SET search_path TO '' AS $$
 SELECT coalesce(p_id LIKE 'school-%' OR p_class ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
 OR p_payload#>>'{classProfile,className}' ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
 OR p_payload#>>'{schoolAssignment,source}'='school-class-registry',false)
$$;

-- Internal only. Evaluate both subject and homeroom independently, even when
-- they coexist in the same class. Exact locked registry is authoritative.
-- No caller-supplied owner can query other users through an exposed RPC.
CREATE FUNCTION brian_homeroom_guard.assignment_allowed(p_owner uuid,p_year text,p_class text,p_kind text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 WITH me AS (
   SELECT id,lower(coalesce(email,'')) AS email,lower(coalesce(role,'')) AS role
   FROM public.profiles WHERE id=p_owner AND approved=true
 ), effective AS (
   SELECT r.owner_id,CASE WHEN r.payload#>>ARRAY['assignmentLocks',p_class,'locked']='true'
     THEN r.payload#>ARRAY['assignmentLocks',p_class] ELSE c->'assignment' END AS a
   FROM public.school_class_registries r
   CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'classes')='array'
        THEN r.payload->'classes' ELSE '[]'::jsonb END)c
   WHERE c->>'className'=p_class
     AND coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=p_year
     AND coalesce(nullif(c->>'schoolYear',''),public.bes_current_school_year())=p_year
 )
 SELECT coalesce(p_year=public.bes_current_school_year()
   AND p_class ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
   AND (SELECT count(*) FROM effective)=1
   AND EXISTS(SELECT 1 FROM public.bes_class_rosters r
           WHERE r.roster_key='class:'||p_year||'||'||p_class AND r.school_year=p_year
             AND r.class_name=p_class AND jsonb_typeof(r.students)='array' AND r.updated_at IS NOT NULL)
   AND EXISTS(SELECT 1 FROM me CROSS JOIN effective e WHERE
    CASE p_kind
    WHEN 'homeroom' THEN (e.a->>'homeroomTeacherId'=me.id::text
       OR (me.email<>'' AND lower(e.a->>'homeroomTeacherId')=me.email))
    WHEN 'subject' THEN (
      EXISTS(SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(e.a->'subjectTeacherIds')='array'
       THEN e.a->'subjectTeacherIds' ELSE '[]'::jsonb END)t WHERE t=me.id::text OR (me.email<>'' AND lower(t)=me.email))
      OR (me.id=e.owner_id AND me.role IN ('admin','department_head','department-head','ttcm','to_truong',
      'tổ trưởng','department_leader','department leader','subject_leader','subject leader','leader')))
    ELSE false END),false)
$$;

CREATE FUNCTION brian_homeroom_guard.owner_active(p_owner uuid,p_id text,p_class text,p_year text,p_status text,p_payload jsonb)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT EXISTS(SELECT 1 FROM public.profiles WHERE id=p_owner AND approved=true)
 AND CASE WHEN brian_homeroom_guard.is_school(p_id,p_class,p_payload) THEN
   coalesce(p_status='active' AND p_payload->>'id'=p_id
     AND p_payload#>>'{classProfile,className}'=p_class
     AND p_payload#>>'{classProfile,schoolYear}'=p_year
     AND NOT EXISTS(SELECT 1 FROM brian_homeroom_guard.revoked_workspaces x WHERE x.owner_id=p_owner AND x.workspace_id=p_id)
     AND brian_homeroom_guard.assignment_allowed(p_owner,p_year,p_class,p_payload#>>'{classProfile,classType}'),false)
 ELSE true END
$$;

-- Authenticated RLS gate: admin can READ retained history, but cannot use that
-- privilege to write another owner's or a revoked school workspace.
CREATE FUNCTION brian_homeroom_guard.row_access(p_owner uuid,p_id text,p_class text,p_year text,p_status text,p_payload jsonb,p_write boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT auth.uid() IS NOT NULL AND (
   (NOT p_write AND EXISTS(SELECT 1 FROM public.profiles WHERE id=auth.uid() AND approved=true AND lower(role)='admin'))
   OR (auth.uid()=p_owner AND brian_homeroom_guard.owner_active(p_owner,p_id,p_class,p_year,p_status,p_payload))
 )
$$;
CREATE FUNCTION brian_homeroom_guard.child_access(p_owner uuid,p_id text,p_write boolean)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT EXISTS(SELECT 1 FROM public.bes_homeroom_workspaces w
 WHERE w.owner_id=p_owner AND w.workspace_id=p_id
 AND brian_homeroom_guard.row_access(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload,p_write))
$$;
-- For existing public code/PIN RPCs only. Never grant direct EXECUTE.
CREATE FUNCTION brian_homeroom_guard.portal_active(p_owner uuid,p_id text)
RETURNS boolean LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 SELECT EXISTS(SELECT 1 FROM public.bes_homeroom_workspaces w WHERE w.owner_id=p_owner AND w.workspace_id=p_id
 AND w.status='active' AND (NOT brian_homeroom_guard.is_school(w.workspace_id,w.class_name,w.payload) OR w.payload#>>'{classProfile,classType}'='homeroom') AND brian_homeroom_guard.owner_active(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload))
$$;

-- Preserve source rows exactly. Changes to effective locked registry atomically
-- record denied old IDs; a later grant cannot silently resurrect those IDs.
-- Statement level avoids repeated scans for multi-row registry saves.
CREATE FUNCTION brian_homeroom_guard.record_revocations()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 INSERT INTO brian_homeroom_guard.revoked_workspaces(owner_id,workspace_id)
 SELECT w.owner_id,w.workspace_id FROM public.bes_homeroom_workspaces w
 WHERE w.school_year=public.bes_current_school_year() AND w.status='active'
 AND brian_homeroom_guard.is_school(w.workspace_id,w.class_name,w.payload)
 AND NOT brian_homeroom_guard.assignment_allowed(w.owner_id,w.school_year,w.class_name,w.payload#>>'{classProfile,classType}')
 ON CONFLICT(owner_id,workspace_id) DO NOTHING;
 RETURN NULL;
END $$;
CREATE TRIGGER bes_homeroom_registry_revocation_v2
AFTER INSERT OR UPDATE OR DELETE ON public.school_class_registries
FOR EACH STATEMENT EXECUTE FUNCTION brian_homeroom_guard.record_revocations();

-- Keep institutional identity immutable; no private copy/rename or demotion
-- can bypass the old-row gate. Subject -> GVCN allowed only via new-row RLS
-- with actual homeroom assignment; no GVCN -> subject private-data conversion.
CREATE FUNCTION brian_homeroom_guard.protect_identity()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF brian_homeroom_guard.is_school(OLD.workspace_id,OLD.class_name,OLD.payload) THEN
   IF NEW.owner_id IS DISTINCT FROM OLD.owner_id OR NEW.workspace_id IS DISTINCT FROM OLD.workspace_id
      OR NEW.class_name IS DISTINCT FROM OLD.class_name OR NEW.school_year IS DISTINCT FROM OLD.school_year
      OR NEW.status IS DISTINCT FROM OLD.status OR NEW.archived_at IS DISTINCT FROM OLD.archived_at
      OR (OLD.payload#>>'{classProfile,classType}'='homeroom' AND NEW.payload#>>'{classProfile,classType}' IS DISTINCT FROM 'homeroom')
   THEN RAISE EXCEPTION 'Institutional workspace identity/status must not be rewritten' USING ERRCODE='42501'; END IF;
 END IF;
 RETURN NEW;
END $$;
CREATE TRIGGER bes_homeroom_identity_v2 BEFORE UPDATE ON public.bes_homeroom_workspaces
FOR EACH ROW EXECUTE FUNCTION brian_homeroom_guard.protect_identity();

-- Metadata-only, current account. Used to gate first paint, local cache,
-- polling/focus and write admission. Reserved IDs include old cloud history
-- but no names, payloads or credentials. New class scopes allow creation only
-- from verified current assignments, not through local roster guesses.
CREATE FUNCTION public.bes_my_homeroom_access_v2()
RETURNS jsonb LANGUAGE plpgsql STABLE SECURITY DEFINER SET search_path TO '' AS $$
DECLARE actor uuid:=auth.uid(); yr text:=public.bes_current_school_year();
BEGIN
 IF actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles WHERE id=actor AND approved=true) THEN
  RAISE EXCEPTION 'Approved account required' USING ERRCODE='42501';
 END IF;
 RETURN jsonb_build_object('version',1,'actor_id',actor,'school_year',yr,
 'workspaces',coalesce((SELECT jsonb_agg(jsonb_build_object('workspace_id',w.workspace_id,'class_name',coalesce(w.class_name,''),
  'school_year',coalesce(w.school_year,''),'class_type',w.payload#>>'{classProfile,classType}','status',w.status,
  'institutional',brian_homeroom_guard.is_school(w.workspace_id,w.class_name,w.payload)) ORDER BY w.workspace_id)
 FROM public.bes_homeroom_workspaces w WHERE w.owner_id=actor
 AND brian_homeroom_guard.owner_active(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload)),'[]'::jsonb),
 'reserved_ids',coalesce((SELECT jsonb_agg(x.workspace_id ORDER BY x.workspace_id) FROM (
 SELECT w.workspace_id FROM public.bes_homeroom_workspaces w WHERE w.owner_id=actor
 UNION SELECT v.workspace_id FROM brian_homeroom_guard.revoked_workspaces v WHERE v.owner_id=actor)x),'[]'::jsonb),
 'scopes',coalesce((SELECT jsonb_agg(jsonb_build_object('class_name',a.class_name,'class_type',k.kind) ORDER BY a.class_name,k.kind)
 FROM public.get_my_assigned_school_classes() a CROSS JOIN (VALUES('subject'),('homeroom'))k(kind)
 WHERE a.class_payload->>'masterRosterVerified'='true'
 AND brian_homeroom_guard.assignment_allowed(actor,yr,a.class_name,k.kind)),'[]'::jsonb));
END $$;

-- Restrictive policies AND the existing owner/admin policies; do not add
-- permissive grants. An unapproved account and removed scope are denied.
CREATE POLICY bes_hr_scope_select_v2 ON public.bes_homeroom_workspaces AS RESTRICTIVE
FOR SELECT TO authenticated USING (brian_homeroom_guard.row_access(owner_id,workspace_id,class_name,school_year,status,payload,false));
CREATE POLICY bes_hr_scope_insert_v2 ON public.bes_homeroom_workspaces AS RESTRICTIVE
FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.row_access(owner_id,workspace_id,class_name,school_year,status,payload,true));
CREATE POLICY bes_hr_scope_update_v2 ON public.bes_homeroom_workspaces AS RESTRICTIVE
FOR UPDATE TO authenticated USING (brian_homeroom_guard.row_access(owner_id,workspace_id,class_name,school_year,status,payload,true))
WITH CHECK (brian_homeroom_guard.row_access(owner_id,workspace_id,class_name,school_year,status,payload,true));
CREATE POLICY bes_hr_scope_delete_v2 ON public.bes_homeroom_workspaces AS RESTRICTIVE
FOR DELETE TO authenticated USING (NOT brian_homeroom_guard.is_school(workspace_id,class_name,payload)
 AND brian_homeroom_guard.row_access(owner_id,workspace_id,class_name,school_year,status,payload,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_feedback_inbox AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_feedback_inbox AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_feedback_inbox AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_feedback_inbox AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_portal_receipts AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_portal_receipts AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_portal_receipts AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_portal_receipts AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_portals AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_portals AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_portals AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_portals AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_incidents AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_incidents AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_incidents AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_incidents AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_parent_contacts AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_parent_contacts AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_parent_contacts AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_parent_contacts AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_announcements AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_announcements AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_announcements AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_announcements AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_documents AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_documents AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_documents AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_documents AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_portal_responses AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_portal_responses AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_portal_responses AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_portal_responses AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_audit_logs AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_audit_logs AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_audit_logs AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_audit_logs AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_backups AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_backups AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_backups AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_backups AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_students AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_students AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_students AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_students AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_attendance AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_attendance AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_attendance AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_attendance AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_select_v2 ON public.bes_homeroom_learning_records AS RESTRICTIVE FOR SELECT TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,false));
CREATE POLICY bes_hr_child_insert_v2 ON public.bes_homeroom_learning_records AS RESTRICTIVE FOR INSERT TO authenticated WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_update_v2 ON public.bes_homeroom_learning_records AS RESTRICTIVE FOR UPDATE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true)) WITH CHECK (brian_homeroom_guard.child_access(owner_id,workspace_id,true));
CREATE POLICY bes_hr_child_delete_v2 ON public.bes_homeroom_learning_records AS RESTRICTIVE FOR DELETE TO authenticated USING (brian_homeroom_guard.child_access(owner_id,workspace_id,true));

REVOKE TRUNCATE,TRIGGER,REFERENCES ON TABLE public.bes_homeroom_workspaces,
 public.bes_homeroom_portal_attempts,
 public.bes_homeroom_feedback_inbox,
 public.bes_homeroom_portal_receipts,
 public.bes_homeroom_portals,
 public.bes_homeroom_incidents,
 public.bes_homeroom_parent_contacts,
 public.bes_homeroom_announcements,
 public.bes_homeroom_documents,
 public.bes_homeroom_portal_responses,
 public.bes_homeroom_audit_logs,
 public.bes_homeroom_backups,
 public.bes_homeroom_students,
 public.bes_homeroom_attendance,
 public.bes_homeroom_learning_records FROM PUBLIC,anon,authenticated;
REVOKE ALL ON ALL FUNCTIONS IN SCHEMA brian_homeroom_guard FROM PUBLIC,anon,authenticated;
GRANT EXECUTE ON FUNCTION brian_homeroom_guard.is_school(text,text,jsonb),brian_homeroom_guard.row_access(uuid,text,text,text,text,jsonb,boolean),brian_homeroom_guard.child_access(uuid,text,boolean) TO authenticated;
REVOKE ALL ON FUNCTION public.bes_my_homeroom_access_v2() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_my_homeroom_access_v2() TO authenticated;
-- PORTAL_GUARDS_BEGIN
-- Existing public RPC bodies captured via read-only catalog, same signatures;
-- keep all code/PIN validation and rate limiting, deny revoked sources first.
CREATE OR REPLACE FUNCTION public.get_homeroom_portal(p_code text, p_role text, p_student_code text DEFAULT ''::text, p_pin text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
declare
  v_portal public.bes_homeroom_portals%rowtype;
  v_attempt public.bes_homeroom_portal_attempts%rowtype;
  v_code text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  v_role text := lower(trim(coalesce(p_role,'')));
  v_student_ref text := left(trim(coalesce(p_student_code,'')),120);
  v_view jsonb;
  v_hash text;
  v_expected_hash text;
  v_max_attempts integer := 5;
  v_lock_minutes integer := 15;
  v_session_minutes integer := 30;
  v_next_failed integer;
  v_rate_limit integer;
begin
  if v_role not in ('parent','student','subject') then
    return jsonb_build_object('ok',false,'message','Vai trò không hợp lệ.');
  end if;

  if length(v_code) not between 6 and 16 then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  v_rate_limit := case when v_role='subject' then 300 else 120 end;
  if not public.app_public_rate_limit_allow(
    'homeroom_portal_get',
    v_role||':'||v_code||':'||v_student_ref||':'||coalesce(inet_client_addr()::text,'unknown'),
    v_rate_limit,
    900
  ) then
    return jsonb_build_object('ok',false,'message','Có quá nhiều yêu cầu. Vui lòng thử lại sau.');
  end if;

  select * into v_portal
  from public.bes_homeroom_portals
  where brian_homeroom_guard.portal_active(owner_id,workspace_id) AND (case
    when v_role='parent' then upper(parent_code)=v_code
    when v_role='student' then upper(student_code)=v_code
    else upper(subject_code)=v_code
  end)
  limit 1;

  if v_portal.id is null then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  v_max_attempts := greatest(3,least(10,coalesce(nullif(v_portal.payload->'meta'->>'maxFailedAttempts','')::integer,5)));
  v_lock_minutes := greatest(5,least(1440,coalesce(nullif(v_portal.payload->'meta'->>'lockMinutes','')::integer,15)));
  v_session_minutes := greatest(10,least(240,coalesce(nullif(v_portal.payload->'meta'->>'sessionMinutes','')::integer,30)));

  if v_role='subject' then
    v_view := v_portal.payload->'subjectView';
  else
    select * into v_attempt
    from public.bes_homeroom_portal_attempts
    where portal_id=v_portal.id
      and reader_role=v_role
      and student_ref=v_student_ref;

    if v_attempt.locked_until is not null and v_attempt.locked_until>now() then
      return jsonb_build_object(
        'ok',false,'locked',true,'lockedUntil',v_attempt.locked_until,
        'message','Cổng tạm khóa do nhập sai nhiều lần. Vui lòng thử lại sau.'
      );
    end if;

    v_hash := encode(extensions.digest(trim(coalesce(p_pin,'')),'sha256'),'hex');
    v_expected_hash := coalesce(v_portal.payload->'pinHashes'->>v_student_ref,'');

    if v_student_ref=''
       or v_expected_hash=''
       or v_expected_hash<>v_hash
    then
      v_next_failed := coalesce(v_attempt.failed_count,0)+1;

      insert into public.bes_homeroom_portal_attempts(
        portal_id,reader_role,student_ref,failed_count,locked_until,last_attempt_at,ip_address
      )
      values(
        v_portal.id,v_role,v_student_ref,v_next_failed,
        case when v_next_failed>=v_max_attempts
          then now()+make_interval(mins=>v_lock_minutes)
          else null
        end,
        now(),inet_client_addr()
      )
      on conflict(portal_id,reader_role,student_ref) do update set
        failed_count=excluded.failed_count,
        locked_until=excluded.locked_until,
        last_attempt_at=now(),
        ip_address=inet_client_addr();

      return jsonb_build_object(
        'ok',false,
        'remainingAttempts',greatest(0,v_max_attempts-v_next_failed),
        'locked',v_next_failed>=v_max_attempts,
        'message',case
          when v_next_failed>=v_max_attempts then 'Cổng đã tạm khóa do nhập sai nhiều lần.'
          else 'Mã học sinh hoặc PIN không đúng.'
        end
      );
    end if;

    insert into public.bes_homeroom_portal_attempts(
      portal_id,reader_role,student_ref,failed_count,locked_until,last_attempt_at,last_success_at,ip_address
    )
    values(v_portal.id,v_role,v_student_ref,0,null,now(),now(),inet_client_addr())
    on conflict(portal_id,reader_role,student_ref) do update set
      failed_count=0,
      locked_until=null,
      last_attempt_at=now(),
      last_success_at=now(),
      ip_address=inet_client_addr();

    if v_role='parent' then
      v_view := v_portal.payload->'parentViews'->v_student_ref;
    else
      v_view := v_portal.payload->'studentViews'->v_student_ref;
    end if;
  end if;

  if v_view is null then
    return jsonb_build_object('ok',false,'message','Không tìm thấy dữ liệu phù hợp.');
  end if;

  return jsonb_build_object(
    'ok',true,
    'role',v_role,
    'workspaceId',v_portal.workspace_id,
    'sessionExpiresAt',now()+make_interval(mins=>v_session_minutes),
    'view',v_view
  );
end;
$function$;

CREATE OR REPLACE FUNCTION public.acknowledge_homeroom_notice(p_code text, p_role text, p_student_code text, p_pin text, p_notice_id text, p_reader_name text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
declare
  v_portal public.bes_homeroom_portals%rowtype;
  v_code text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  v_role text := lower(trim(coalesce(p_role,'')));
  v_student_ref text := left(trim(coalesce(p_student_code,'')),120);
  v_hash text := encode(extensions.digest(trim(coalesce(p_pin,'')),'sha256'),'hex');
  v_expected text;
  v_notice_id text := left(trim(coalesce(p_notice_id,'')),160);
  v_reader_name text := left(trim(regexp_replace(coalesce(p_reader_name,''),'[[:cntrl:]]','','g')),120);
  v_attempt public.bes_homeroom_portal_attempts%rowtype;
begin
  if v_role not in ('parent','student') or v_notice_id='' then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  if not public.app_public_rate_limit_allow(
    'homeroom_notice_ack',
    v_role||':'||v_code||':'||v_student_ref||':'||coalesce(inet_client_addr()::text,'unknown'),
    60,
    3600
  ) then
    return jsonb_build_object('ok',false,'message','Có quá nhiều yêu cầu. Vui lòng thử lại sau.');
  end if;

  select * into v_portal
  from public.bes_homeroom_portals
  where brian_homeroom_guard.portal_active(owner_id,workspace_id) AND ((v_role='parent' and upper(parent_code)=v_code)
     or (v_role='student' and upper(student_code)=v_code))
  limit 1;

  if v_portal.id is null then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  select * into v_attempt
  from public.bes_homeroom_portal_attempts
  where portal_id=v_portal.id and reader_role=v_role and student_ref=v_student_ref;

  if v_attempt.locked_until is not null and v_attempt.locked_until>now() then
    return jsonb_build_object('ok',false,'message','Cổng đang tạm khóa. Vui lòng thử lại sau.');
  end if;

  v_expected := coalesce(v_portal.payload->'pinHashes'->>v_student_ref,'');
  if v_expected='' or v_expected<>v_hash then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  insert into public.bes_homeroom_portal_receipts(
    portal_id,owner_id,workspace_id,notice_id,student_ref,reader_role,reader_name,read_at
  )
  values(
    v_portal.id,v_portal.owner_id,v_portal.workspace_id,v_notice_id,
    v_student_ref,v_role,v_reader_name,now()
  )
  on conflict(portal_id,notice_id,student_ref,reader_role) do update set
    reader_name=excluded.reader_name,
    read_at=now();

  return jsonb_build_object('ok',true,'readAt',now());
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_homeroom_portal_response(p_code text, p_role text, p_student_code text, p_pin text, p_notice_id text DEFAULT ''::text, p_message text DEFAULT ''::text, p_reader_name text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
declare
  v_portal public.bes_homeroom_portals%rowtype;
  v_code text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  v_role text := lower(trim(coalesce(p_role,'')));
  v_student_ref text := left(trim(coalesce(p_student_code,'')),120);
  v_hash text := encode(extensions.digest(trim(coalesce(p_pin,'')),'sha256'),'hex');
  v_expected text;
  v_id uuid;
  v_message text := left(trim(regexp_replace(coalesce(p_message,''),'[[:cntrl:]]','','g')),4000);
  v_notice_id text := left(trim(coalesce(p_notice_id,'')),160);
  v_reader_name text := left(trim(regexp_replace(coalesce(p_reader_name,''),'[[:cntrl:]]','','g')),120);
  v_attempt public.bes_homeroom_portal_attempts%rowtype;
begin
  if v_role not in ('parent','student') then
    return jsonb_build_object('ok',false,'message','Vai trò không được phép phản hồi.');
  end if;
  if length(v_message)<2 then
    return jsonb_build_object('ok',false,'message','Nội dung phản hồi quá ngắn.');
  end if;

  if not public.app_public_rate_limit_allow(
    'homeroom_portal_response',
    v_role||':'||v_code||':'||v_student_ref||':'||coalesce(inet_client_addr()::text,'unknown'),
    30,
    3600
  ) then
    return jsonb_build_object('ok',false,'message','Có quá nhiều phản hồi. Vui lòng thử lại sau.');
  end if;

  select * into v_portal
  from public.bes_homeroom_portals
  where brian_homeroom_guard.portal_active(owner_id,workspace_id) AND ((v_role='parent' and upper(parent_code)=v_code)
     or (v_role='student' and upper(student_code)=v_code))
  limit 1;

  if v_portal.id is null then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  select * into v_attempt
  from public.bes_homeroom_portal_attempts
  where portal_id=v_portal.id and reader_role=v_role and student_ref=v_student_ref;

  if v_attempt.locked_until is not null and v_attempt.locked_until>now() then
    return jsonb_build_object('ok',false,'message','Cổng đang tạm khóa. Vui lòng thử lại sau.');
  end if;

  v_expected := coalesce(v_portal.payload->'pinHashes'->>v_student_ref,'');
  if v_expected='' or v_expected<>v_hash then
    return jsonb_build_object('ok',false,'message','Thông tin xác thực không đúng.');
  end if;

  insert into public.bes_homeroom_portal_responses(
    portal_id,owner_id,workspace_id,notice_id,student_ref,reader_role,reader_name,message
  )
  values(
    v_portal.id,v_portal.owner_id,v_portal.workspace_id,v_notice_id,
    v_student_ref,v_role,v_reader_name,v_message
  )
  returning id into v_id;

  return jsonb_build_object('ok',true,'id',v_id,'createdAt',now());
end;
$function$;

CREATE OR REPLACE FUNCTION public.submit_homeroom_subject_feedback(p_code text, p_student_code text, p_subject text, p_teacher_name text, p_teacher_email text DEFAULT ''::text, p_period text DEFAULT ''::text, p_level text DEFAULT 'Bình thường'::text, p_comment text DEFAULT ''::text, p_action text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO 'public', 'extensions', 'pg_catalog'
AS $function$
declare
  v_portal public.bes_homeroom_portals%rowtype;
  v_code text := upper(regexp_replace(coalesce(p_code,''),'[^A-Za-z0-9]','','g'));
  v_student_ref text := left(trim(coalesce(p_student_code,'')),120);
  v_student_exists boolean := false;
  v_id uuid;
  v_subject text := left(trim(regexp_replace(coalesce(p_subject,''),'[[:cntrl:]]','','g')),120);
  v_teacher_name text := left(trim(regexp_replace(coalesce(p_teacher_name,''),'[[:cntrl:]]','','g')),120);
  v_teacher_email text := left(lower(trim(coalesce(p_teacher_email,''))),254);
  v_period text := left(trim(regexp_replace(coalesce(p_period,''),'[[:cntrl:]]','','g')),120);
  v_level text := left(trim(regexp_replace(coalesce(p_level,'Bình thường'),'[[:cntrl:]]','','g')),40);
  v_comment text := left(trim(regexp_replace(coalesce(p_comment,''),'[[:cntrl:]]','','g')),4000);
  v_action text := left(trim(regexp_replace(coalesce(p_action,''),'[[:cntrl:]]','','g')),2000);
begin
  if length(v_code) not between 6 and 16 then
    return jsonb_build_object('ok',false,'message','Mã giáo viên bộ môn không hợp lệ.');
  end if;

  if not public.app_public_rate_limit_allow(
    'homeroom_subject_feedback',
    v_code||':'||v_student_ref||':'||coalesce(inet_client_addr()::text,'unknown'),
    60,
    3600
  ) then
    return jsonb_build_object('ok',false,'message','Có quá nhiều phản hồi. Vui lòng thử lại sau.');
  end if;

  select * into v_portal
  from public.bes_homeroom_portals
  where brian_homeroom_guard.portal_active(owner_id,workspace_id) AND upper(subject_code)=v_code
  limit 1;

  if v_portal.id is null then
    return jsonb_build_object('ok',false,'message','Mã giáo viên bộ môn không hợp lệ.');
  end if;

  select exists(
    select 1
    from jsonb_array_elements(coalesce(v_portal.payload->'subjectView'->'students','[]'::jsonb)) student
    where coalesce(student->>'code',student->>'id')=v_student_ref
  )
  into v_student_exists;

  if not v_student_exists then
    return jsonb_build_object('ok',false,'message','Không tìm thấy học sinh trong lớp.');
  end if;

  if v_subject='' or v_teacher_name='' or v_comment='' then
    return jsonb_build_object('ok',false,'message','Thiếu môn học, tên giáo viên hoặc nội dung nhận xét.');
  end if;

  if v_teacher_email<>'' and v_teacher_email !~ '^[^[:space:]@]+@[^[:space:]@]+\.[^[:space:]@]+$' then
    return jsonb_build_object('ok',false,'message','Email giáo viên không hợp lệ.');
  end if;

  insert into public.bes_homeroom_feedback_inbox(
    portal_id,owner_id,workspace_id,student_ref,subject,teacher_name,teacher_email,
    period,level,comment,suggested_action,status
  )
  values(
    v_portal.id,v_portal.owner_id,v_portal.workspace_id,v_student_ref,
    v_subject,v_teacher_name,v_teacher_email,v_period,v_level,v_comment,v_action,'pending'
  )
  returning id into v_id;

  return jsonb_build_object('ok',true,'id',v_id,'message','Đã gửi nhận xét đến GVCN.');
end;
$function$;

-- Server entry probe uses the same revocation gate; old IDs remain reserved.
CREATE OR REPLACE FUNCTION public.bes_get_my_assigned_homeroom()
RETURNS TABLE(workspace_id text,class_name text)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO '' AS $$
 WITH eligible AS (SELECT a.class_name AS name FROM public.get_my_assigned_school_classes() a
 WHERE a.assignment_type='homeroom' AND a.class_payload->>'masterRosterVerified'='true'
 AND brian_homeroom_guard.assignment_allowed(auth.uid(),public.bes_current_school_year(),a.class_name,'homeroom')),
 single_assignment AS (SELECT min(name) AS name FROM eligible HAVING count(*)=1),
 existing AS (SELECT w.workspace_id,w.class_name FROM public.bes_homeroom_workspaces w JOIN single_assignment s ON s.name=w.class_name
 WHERE w.owner_id=auth.uid() AND w.school_year=public.bes_current_school_year() AND w.status='active'
 AND w.payload#>>'{classProfile,classType}'='homeroom'
 AND brian_homeroom_guard.owner_active(w.owner_id,w.workspace_id,w.class_name,w.school_year,w.status,w.payload)),
 base AS (SELECT s.name,'school-'||regexp_replace(lower(s.name||'-'||public.bes_current_school_year()),'[^a-z0-9]+','-','g') AS base_id FROM single_assignment s),
 choices AS (SELECT b.name,CASE WHEN n=0 THEN b.base_id ELSE b.base_id||'-reassigned-'||n::text END AS id,n FROM base b CROSS JOIN generate_series(0,100)n),
 available AS (SELECT c.id,c.name FROM choices c WHERE NOT EXISTS(SELECT 1 FROM public.bes_homeroom_workspaces w WHERE w.owner_id=auth.uid() AND w.workspace_id=c.id) AND NOT EXISTS(SELECT 1 FROM brian_homeroom_guard.revoked_workspaces x WHERE x.owner_id=auth.uid() AND x.workspace_id=c.id) ORDER BY c.n LIMIT 1)
 SELECT e.workspace_id,e.class_name FROM existing e WHERE (SELECT count(*) FROM existing)=1
 UNION ALL SELECT a.id,a.name FROM available a WHERE NOT EXISTS(SELECT 1 FROM existing)
$$;
REVOKE ALL ON FUNCTION public.bes_get_my_assigned_homeroom() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_get_my_assigned_homeroom() TO authenticated;
COMMIT;
