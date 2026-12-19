-- REVIEW ONLY, never run automatically. Requires reviewed assignment read,
-- manager mutation guard and RLS gate. Test on isolated PG with real role
-- claims first. The table stores minimal identity keys, no student names/PII
-- beyond the required identifiers. Existing roster/history/workspaces remain.
BEGIN;
LOCK TABLE public.bes_class_rosters IN SHARE ROW EXCLUSIVE MODE;
-- RLS does not authorize TRUNCATE. Reject browser-role maintenance privileges;
-- existing production grants include TRUNCATE and TRIGGER for both roles.
REVOKE TRUNCATE,TRIGGER,REFERENCES ON TABLE public.bes_class_rosters FROM PUBLIC,anon,authenticated;

-- All current institutional class memberships, including transferred
-- tombstones. Unique constraints arbitrate concurrent transactions even
-- when the JSON arrays are edited on different class rows.
CREATE TABLE private.bes_master_enrollment_v2 (
 roster_key text NOT NULL,
 school_year text NOT NULL,
 student_id text NOT NULL CHECK(student_id<>''),
 student_code text,
 active boolean NOT NULL,
 PRIMARY KEY(roster_key,student_id)
);
ALTER TABLE private.bes_master_enrollment_v2 ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON TABLE private.bes_master_enrollment_v2 FROM PUBLIC,anon,authenticated;
CREATE UNIQUE INDEX bes_master_one_active_identity_v2 ON private.bes_master_enrollment_v2(school_year,student_id) WHERE active;
CREATE UNIQUE INDEX bes_master_one_active_code_v2 ON private.bes_master_enrollment_v2(school_year,student_code) WHERE active AND student_code IS NOT NULL;

-- A partial source must not be accepted as the institutional directory.
DO $$
BEGIN
 IF (SELECT count(*) FROM public.bes_class_rosters r
     WHERE r.school_year=public.bes_current_school_year()
       AND r.roster_key='class:'||r.school_year||'||'||r.class_name
       AND r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$')<>27 THEN
   RAISE EXCEPTION 'Master enrollment requires all 27 current-year rosters';
 END IF;
END $$;

INSERT INTO private.bes_master_enrollment_v2(roster_key,school_year,student_id,student_code,active)
SELECT r.roster_key,r.school_year,lower(trim(s->>'rosterStudentId')),nullif(lower(trim(s->>'code')),''),
 coalesce(s->>'active','true')<>'false' AND coalesce(s->>'deletedAt','')='' AND coalesce(s->>'lifecycleStatus','') NOT IN ('deleted','archived','transferred')
FROM public.bes_class_rosters r CROSS JOIN LATERAL jsonb_array_elements(r.students)s
WHERE r.school_year=public.bes_current_school_year()
 AND r.roster_key='class:'||r.school_year||'||'||r.class_name
 AND r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$';

-- Trigger-only definer in private schema: no exposed API, no caller grants,
-- no user input besides OLD/NEW. Retain every existing membership identity.
CREATE FUNCTION private.bes_sync_master_enrollment_v2()
RETURNS trigger LANGUAGE plpgsql SECURITY DEFINER SET search_path TO '' AS $$
BEGIN
 IF TG_OP='DELETE' THEN
   IF OLD.roster_key LIKE 'class:%' THEN
     RAISE EXCEPTION 'Canonical class roster cannot be deleted' USING ERRCODE='42501';
   END IF;
   RETURN OLD;
 END IF;
 IF TG_OP='UPDATE' AND OLD.roster_key LIKE 'class:%' AND OLD.roster_key IS DISTINCT FROM NEW.roster_key THEN
   RAISE EXCEPTION 'Canonical roster key is immutable' USING ERRCODE='42501';
 END IF;
 IF NEW.roster_key NOT LIKE 'class:%' THEN RETURN NEW; END IF;
 IF auth.uid() IS NULL OR NOT coalesce(public.can_manage_brian_team(),false) THEN
   RAISE EXCEPTION 'Only an approved manager can mutate the master roster' USING ERRCODE='42501';
 END IF;
 IF NEW.roster_key IS DISTINCT FROM ('class:'||NEW.school_year||'||'||NEW.class_name)
   OR NEW.class_name !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
   OR NEW.school_year IS DISTINCT FROM public.bes_current_school_year() THEN
   RAISE EXCEPTION 'Invalid or historical canonical class roster' USING ERRCODE='42501';
 END IF;
 IF TG_OP='UPDATE' AND EXISTS (
   SELECT 1 FROM jsonb_array_elements(OLD.students) o
   WHERE NOT EXISTS(SELECT 1 FROM jsonb_array_elements(NEW.students) n
       WHERE lower(trim(n->>'rosterStudentId'))=lower(trim(o->>'rosterStudentId')))
 ) THEN
   RAISE EXCEPTION 'Master membership must be archived, not removed' USING ERRCODE='23514';
 END IF;
 DELETE FROM private.bes_master_enrollment_v2 WHERE roster_key=NEW.roster_key;
 INSERT INTO private.bes_master_enrollment_v2(roster_key,school_year,student_id,student_code,active)
 SELECT NEW.roster_key,NEW.school_year,lower(trim(s->>'rosterStudentId')),nullif(lower(trim(s->>'code')),''),
  coalesce(s->>'active','true')<>'false' AND coalesce(s->>'deletedAt','')='' AND coalesce(s->>'lifecycleStatus','') NOT IN ('deleted','archived','transferred')
 FROM jsonb_array_elements(NEW.students)s;
 RETURN NEW;
END $$;
REVOKE ALL ON FUNCTION private.bes_sync_master_enrollment_v2() FROM PUBLIC,anon,authenticated;
CREATE TRIGGER bes_sync_master_enrollment_v2
 AFTER INSERT OR UPDATE OR DELETE ON public.bes_class_rosters
 FOR EACH ROW EXECUTE FUNCTION private.bes_sync_master_enrollment_v2();

-- INVOKER intentionally retains existing RLS/CAS and manager trigger checks.
-- Source and destination updates and existing history/identity triggers run
-- in one transaction; on error neither side commits. Never accept JSON
-- roster updates from the browser, only the identity, revisions and reason.
CREATE FUNCTION public.bes_master_transfer_student_v2(
 p_year text,p_from text,p_to text,p_student_id text,
 p_source_revision timestamptz,p_target_revision timestamptz,p_reason text
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $$
DECLARE
 actor uuid:=auth.uid();
 src public.bes_class_rosters%ROWTYPE;
 dst public.bes_class_rosters%ROWTYPE;
 original jsonb;
 prior jsonb;
 archived jsonb;
 enrolled jsonb;
 source_students jsonb;
 target_students jsonb;
 key_id text:=lower(trim(coalesce(p_student_id,'')));
 key_code text;
 from_key text;
 to_key text;
 changed_at timestamptz;
 updated_count int;
BEGIN
 IF actor IS NULL OR NOT coalesce(public.can_manage_brian_team(),false) THEN
   RAISE EXCEPTION 'Only an approved manager can transfer a student' USING ERRCODE='42501';
 END IF;
 IF p_year IS DISTINCT FROM public.bes_current_school_year() OR p_from IS NULL OR p_to IS NULL OR p_from=p_to OR
    p_from !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' OR p_to !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' OR
    key_id='' OR p_source_revision IS NULL OR p_target_revision IS NULL OR
    nullif(trim(coalesce(p_reason,'')),'') IS NULL OR length(trim(p_reason))>500 THEN
   RAISE EXCEPTION 'Invalid transfer request' USING ERRCODE='22023';
 END IF;
 IF NOT EXISTS(SELECT 1 FROM public.profiles p
      WHERE p.id=actor AND p.approved=true AND p.role IN ('admin','department_head')) THEN
   RAISE EXCEPTION 'Only an approved Admin or TTCM can transfer' USING ERRCODE='42501';
 END IF;
 IF (SELECT count(*) FROM public.bes_class_rosters r
    WHERE r.school_year=p_year AND r.roster_key='class:'||r.school_year||'||'||r.class_name
      AND r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$')<>27 THEN
   RAISE EXCEPTION 'Complete authorized 27-class roster is required' USING ERRCODE='42501';
 END IF;
 from_key:='class:'||p_year||'||'||p_from;
 to_key:='class:'||p_year||'||'||p_to;
 -- Deterministic lock order for reversed simultaneous transfers.
 PERFORM 1 FROM public.bes_class_rosters r WHERE r.roster_key IN (from_key,to_key)
   ORDER BY r.roster_key FOR UPDATE;
 GET DIAGNOSTICS updated_count=ROW_COUNT;
 IF updated_count<>2 THEN RAISE EXCEPTION 'Both class rosters must be accessible'; END IF;
 SELECT * INTO STRICT src FROM public.bes_class_rosters WHERE roster_key=from_key;
 SELECT * INTO STRICT dst FROM public.bes_class_rosters WHERE roster_key=to_key;
 IF src.updated_at IS DISTINCT FROM p_source_revision OR dst.updated_at IS DISTINCT FROM p_target_revision THEN
   RAISE EXCEPTION 'Roster revision changed; reload before transfer' USING ERRCODE='40001';
 END IF;

 SELECT s INTO original FROM jsonb_array_elements(src.students)s WHERE lower(trim(s->>'rosterStudentId'))=key_id;
 IF original IS NULL OR coalesce(original->>'active','true')='false' OR coalesce(original->>'deletedAt','')<>'' OR
    coalesce(original->>'lifecycleStatus','') IN ('deleted','archived','transferred') THEN
   RAISE EXCEPTION 'Student no longer active in source' USING ERRCODE='22023';
 END IF;
 key_code:=nullif(lower(trim(original->>'code')),'');
 SELECT s INTO prior FROM jsonb_array_elements(dst.students)s WHERE lower(trim(s->>'rosterStudentId'))=key_id;
 IF prior IS NOT NULL AND coalesce(prior->>'lifecycleStatus','')<>'transferred' THEN
   RAISE EXCEPTION 'Destination contains an existing membership needing reconciliation' USING ERRCODE='23514';
 END IF;
 IF EXISTS(
   SELECT 1 FROM public.bes_class_rosters r CROSS JOIN LATERAL jsonb_array_elements(r.students)s
   WHERE r.school_year=p_year AND r.roster_key='class:'||r.school_year||'||'||r.class_name
     AND NOT (r.roster_key=from_key AND lower(trim(s->>'rosterStudentId'))=key_id)
     AND ((lower(trim(s->>'rosterStudentId'))=key_id AND
           coalesce(s->>'active','true')<>'false' AND coalesce(s->>'deletedAt','')='' AND coalesce(s->>'lifecycleStatus','') NOT IN ('deleted','archived','transferred'))
          OR (key_code IS NOT NULL AND lower(trim(s->>'code'))=key_code AND lower(trim(s->>'rosterStudentId'))<>key_id))
 ) THEN
   RAISE EXCEPTION 'Student identity/code conflicts in the school roster' USING ERRCODE='23505';
 END IF;

 changed_at:=clock_timestamp();
 archived:=original||jsonb_build_object('active',false,'lifecycleStatus','transferred','archivedAt',changed_at,
    'archivedReason',trim(p_reason),'transferClass',p_to,'inactiveAt',changed_at,'inactiveReason',trim(p_reason));
 enrolled:=coalesce(prior,'{}'::jsonb)||original||jsonb_build_object('active',true,'lifecycleStatus','active',
    'archivedAt','','archivedReason','','inactiveAt','','inactiveReason','','deletedAt','','deletedBy','','deletedReason','',
    'transferClass','','transferredFromClass',p_from,'transferredAt',changed_at);
 SELECT jsonb_agg(CASE WHEN lower(trim(s->>'rosterStudentId'))=key_id THEN archived ELSE s END ORDER BY ord)
  INTO source_students FROM jsonb_array_elements(src.students) WITH ORDINALITY AS e(s,ord);
 IF prior IS NULL THEN target_students:=dst.students||jsonb_build_array(enrolled);
 ELSE
   SELECT jsonb_agg(CASE WHEN lower(trim(s->>'rosterStudentId'))=key_id THEN enrolled ELSE s END ORDER BY ord)
   INTO target_students FROM jsonb_array_elements(dst.students) WITH ORDINALITY AS e(s,ord);
 END IF;
 -- Deactivate source first, so the unique active index allows destination.
 UPDATE public.bes_class_rosters SET students=source_students,updated_by=actor,updated_at=changed_at
  WHERE roster_key=from_key AND updated_at=p_source_revision;
 GET DIAGNOSTICS updated_count=ROW_COUNT;
 IF updated_count<>1 THEN RAISE EXCEPTION 'Source revision or permission changed' USING ERRCODE='40001'; END IF;
 UPDATE public.bes_class_rosters SET students=target_students,updated_by=actor,updated_at=changed_at
  WHERE roster_key=to_key AND updated_at=p_target_revision;
 GET DIAGNOSTICS updated_count=ROW_COUNT;
 IF updated_count<>1 THEN RAISE EXCEPTION 'Destination revision or permission changed' USING ERRCODE='40001'; END IF;
 RETURN jsonb_build_object('committed',true,'student_id',original->>'rosterStudentId','from',p_from,'to',p_to);
END $$;
REVOKE ALL ON FUNCTION public.bes_master_transfer_student_v2(text,text,text,text,timestamptz,timestamptz,text) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_master_transfer_student_v2(text,text,text,text,timestamptz,timestamptz,text) TO authenticated;
COMMIT;
