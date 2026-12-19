-- REVIEW ONLY. Read-only, current-year, authenticated GVCN owner report.
-- Depends on the reviewed verified assignment RPC. Returns aggregates and
-- revisions. Details are opt-in and limited to conflict names/statuses for the
-- approved current GVCN owner; NEVER return workspace payloads, student
-- durable IDs, local IDs or portal credentials.
-- It has no mutation endpoint; no conflict is silently decided or archived.
CREATE OR REPLACE FUNCTION public.bes_plan_homeroom_reconciliation_v2(
 p_year text,p_class text,p_include_details boolean DEFAULT false
) RETURNS jsonb
LANGUAGE plpgsql STABLE SECURITY INVOKER SET search_path TO '' AS $function$
DECLARE
 v_actor uuid:=auth.uid();
 v_snapshot jsonb;
 v_students jsonb;
 v_revision text;
 v_count int;
BEGIN
 IF v_actor IS NULL OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=v_actor AND p.approved=true) THEN
   RAISE EXCEPTION 'Approved account required' USING ERRCODE='42501';
 END IF;
 IF p_year IS DISTINCT FROM public.bes_current_school_year() OR p_class IS NULL OR
    p_class !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' THEN
   RAISE EXCEPTION 'Current institutional class required' USING ERRCODE='22023';
 END IF;
 SELECT count(*) INTO v_count
 FROM public.get_my_assigned_school_classes() a
 WHERE a.class_name=p_class AND a.assignment_type='homeroom'
   AND a.class_payload->>'schoolYear'=p_year
   AND a.class_payload->>'masterRosterVerified'='true';
 IF v_count<>1 THEN
   RAISE EXCEPTION 'Unique verified homeroom assignment required' USING ERRCODE='42501';
 END IF;
 SELECT a.class_payload INTO STRICT v_snapshot
 FROM public.get_my_assigned_school_classes() a
 WHERE a.class_name=p_class AND a.assignment_type='homeroom'
   AND a.class_payload->>'schoolYear'=p_year
   AND a.class_payload->>'masterRosterVerified'='true';
 v_students:=v_snapshot->'students';
 v_revision:=v_snapshot->>'masterRosterRevision';
 IF jsonb_typeof(v_students) IS DISTINCT FROM 'array' OR coalesce(v_revision,'')='' THEN
   RAISE EXCEPTION 'Unverified canonical roster' USING ERRCODE='22023';
 END IF;
 RETURN (
 -- REPORT_QUERY_BEGIN
 WITH input AS (
   SELECT v_actor AS actor,p_year AS school_year,p_class AS class_name,v_students AS students,v_revision AS master_revision,coalesce(p_include_details,false) AS include_details
 ), candidates AS (
   SELECT w.workspace_id,w.updated_at,w.status,w.payload
   FROM public.bes_homeroom_workspaces w CROSS JOIN input i
   WHERE w.owner_id=i.actor AND w.school_year=i.school_year AND w.class_name=i.class_name AND w.status<>'archived'
      AND w.payload#>>'{classProfile,classType}'='homeroom'
 ), pair AS (
   SELECT row_number() OVER(ORDER BY workspace_id)::int AS side,workspace_id,updated_at,payload
   FROM candidates
   WHERE (SELECT count(*) FROM candidates)=2
     AND (SELECT count(*) FROM candidates c CROSS JOIN input i
          WHERE c.status='active' AND c.payload#>>'{classProfile,classType}'='homeroom'
            AND c.payload#>>'{classProfile,className}'=i.class_name
            AND c.payload#>>'{classProfile,schoolYear}'=i.school_year
            AND c.payload->>'id'=c.workspace_id)=2
 ), master AS (
   SELECT trim(s->>'rosterStudentId') AS master_id,lower(trim(coalesce(s->>'code',''))) AS code,
          lower(trim(coalesce(s->>'fullName',''))) AS full_name,trim(coalesce(s->>'fullName','')) AS display_name
   FROM input i CROSS JOIN LATERAL jsonb_array_elements(i.students) s
   WHERE coalesce(s->>'active','true')<>'false'
      AND coalesce(s->>'deletedAt','')=''
      AND coalesce(s->>'lifecycleStatus','') NOT IN ('deleted','archived','transferred')
 ), local_rows AS (
   SELECT p.side,n,trim(coalesce(s->>'id','')) AS local_id,trim(coalesce(s->>'rosterStudentId','')) AS durable_id,
          lower(trim(coalesce(s->>'code',''))) AS code,lower(trim(coalesce(s->>'fullName',''))) AS full_name,
          s->>'portalPin' AS portal_credential
   FROM pair p CROSS JOIN LATERAL jsonb_array_elements(
     CASE WHEN jsonb_typeof(p.payload->'students')='array' THEN p.payload->'students' ELSE '[]'::jsonb END
   ) WITH ORDINALITY e(s,n)
 ), potential AS (
   SELECT l.side,l.n,l.local_id,l.portal_credential,m.master_id,
     count(*) OVER(PARTITION BY l.side,l.n) AS candidate_count
   FROM local_rows l JOIN master m ON m.master_id IS NOT NULL AND m.master_id<>'' AND
     ((l.durable_id<>'' AND l.durable_id=m.master_id) OR
      (l.durable_id='' AND l.code<>'' AND l.full_name<>'' AND l.code=m.code AND l.full_name=m.full_name))
 ), unique_potential AS (
   SELECT p.*,count(*) OVER(PARTITION BY p.side,p.master_id) AS same_master
   FROM potential p WHERE p.candidate_count=1
 ), links AS (
   SELECT u.side,u.local_id,u.master_id,u.portal_credential
   FROM unique_potential u WHERE u.same_master=1 AND u.local_id<>''
      AND (SELECT count(*) FROM local_rows l WHERE l.side=u.side AND l.local_id=u.local_id)=1
      AND (SELECT count(*) FROM master m WHERE m.master_id=u.master_id)=1
 ), sessions AS (
   SELECT p.side,k AS session_key,v AS mark_object
   FROM pair p CROSS JOIN LATERAL jsonb_each(
     CASE WHEN jsonb_typeof(p.payload->'attendance')='object' THEN p.payload->'attendance' ELSE '{}'::jsonb END
   ) e(k,v)
 ), raw_marks AS (
   SELECT s.side,s.session_key,m.k AS local_id,m.v AS mark,
     lower(trim(coalesce(m.v->>'status',m.v->>'attendance',''))) AS status
   FROM sessions s CROSS JOIN LATERAL jsonb_each(
     CASE WHEN jsonb_typeof(s.mark_object)='object' THEN s.mark_object ELSE '{}'::jsonb END
   ) m(k,v)
 ), marks AS (
   SELECT r.side,r.session_key,l.master_id,r.status,r.mark
   FROM raw_marks r JOIN links l ON l.side=r.side AND l.local_id=r.local_id
   WHERE jsonb_typeof(r.mark)='object' AND r.status<>''
 ), common AS (
   SELECT a.session_key FROM sessions a JOIN sessions b USING(session_key) WHERE a.side=1 AND b.side=2
 ), locks AS (
   SELECT p.side,k AS session_key FROM pair p CROSS JOIN LATERAL jsonb_each(
     CASE WHEN jsonb_typeof(p.payload->'attendanceLocks')='object' THEN p.payload->'attendanceLocks' ELSE '{}'::jsonb END
   ) e(k,v) WHERE v->>'locked'='true'
 ), aligned AS (
   SELECT coalesce(a.session_key,b.session_key) AS session_key,
      a.master_id AS a_id,b.master_id AS b_id,a.status AS a_status,b.status AS b_status,
      a.mark AS a_mark,b.mark AS b_mark
   FROM (SELECT * FROM marks WHERE side=1) a FULL OUTER JOIN (SELECT * FROM marks WHERE side=2) b USING(session_key,master_id)
   WHERE coalesce(a.session_key,b.session_key) IN(SELECT session_key FROM common)
 ), conflicts AS (
   SELECT x.*,EXISTS(SELECT 1 FROM locks l WHERE l.session_key=x.session_key) AS is_locked
   FROM aligned x WHERE x.a_id IS NOT NULL AND x.b_id IS NOT NULL AND x.a_status IS DISTINCT FROM x.b_status
 ), conflict_days AS (
   SELECT CASE WHEN substring(session_key from 1 for 10) ~ '^20[0-9]{2}-[0-9]{2}-[0-9]{2}$'
               THEN substring(session_key from 1 for 10) ELSE 'unknown' END AS conflict_date,
     count(*) AS mark_count,count(*) FILTER(WHERE is_locked) AS locked_count
   FROM conflicts GROUP BY 1
 ), conflict_details AS (
   SELECT c.session_key,m.display_name AS student_name,c.a_status AS first_status,c.b_status AS second_status,c.is_locked
   FROM conflicts c JOIN master m ON m.master_id=c.a_id
   CROSS JOIN input i WHERE i.include_details
   ORDER BY c.session_key,m.display_name,c.a_id LIMIT 200
 ), collection_names AS (
   SELECT unnest(ARRAY['conductRecords','studentRecords','attendanceLocks','attendanceSessions','correctionRequests',
     'learningGradebook','learningRecords','auditLogs','backups','conductCustomRules','conductWeekSummaries',
     'studentPermanentDeletionAudit','studentPermanentDeletionTombstones','parentContacts','records','incidents',
     'documents','attachments','announcements','reminders','supportPlans','subjectFeedback','schedule','meetings',
     'messageTemplates','scheduledMessages','competitionEvents','teams','alerts','academicTerms','settings','portalConfig',
     'gradeSettings','conductSettings']) AS name
 ), collection_sizes AS (
   SELECT p.side,n.name,CASE jsonb_typeof(p.payload->n.name)
      WHEN 'array' THEN jsonb_array_length(p.payload->n.name)
      WHEN 'object' THEN (SELECT count(*) FROM jsonb_object_keys(p.payload->n.name))
      ELSE 0 END AS items
   FROM pair p CROSS JOIN collection_names n
 ), workspace_summary AS (
   SELECT p.side,p.workspace_id,p.updated_at,
    (SELECT count(*) FROM local_rows l WHERE l.side=p.side) AS students,
    (SELECT count(*) FROM links l WHERE l.side=p.side) AS linked_students,
    (SELECT count(*) FROM sessions s WHERE s.side=p.side) AS attendance_sessions,
    (SELECT count(*) FROM locks l WHERE l.side=p.side) AS locked_sessions,
    (SELECT count(*) FROM raw_marks r WHERE r.side=p.side) AS raw_marks,
    (SELECT count(*) FROM marks r WHERE r.side=p.side) AS mapped_marks,
    (SELECT count(*) FROM public.bes_homeroom_portals b CROSS JOIN input i WHERE b.owner_id=i.actor AND b.workspace_id=p.workspace_id) AS portal_links,
    (SELECT coalesce(jsonb_object_agg(n.name,n.items),'{}'::jsonb) FROM collection_sizes n WHERE n.side=p.side) AS collections
   FROM pair p
 ), stats AS (
   SELECT
     (SELECT count(*) FROM master) AS master_students,
     (SELECT count(*) FROM master WHERE master_id IS NULL OR master_id='') AS missing_master_ids,
     (SELECT count(*) FROM (SELECT master_id FROM master GROUP BY master_id HAVING count(*)>1)d) AS duplicate_master_ids,
     (SELECT count(*) FROM links a JOIN links b USING(master_id) WHERE a.side=1 AND b.side=2) AS matched_students,
     (SELECT count(*) FROM links a JOIN links b USING(master_id) WHERE a.side=1 AND b.side=2 AND a.portal_credential IS DISTINCT FROM b.portal_credential) AS credential_conflicts,
     (SELECT count(*) FROM raw_marks)-(SELECT count(*) FROM marks) AS unmapped_marks,
     (SELECT count(*) FROM sessions WHERE jsonb_typeof(mark_object) IS DISTINCT FROM 'object') AS invalid_sessions,
     (SELECT count(*) FROM pair WHERE jsonb_typeof(payload->'students') IS DISTINCT FROM 'array' OR jsonb_typeof(payload->'attendance') IS DISTINCT FROM 'object') AS invalid_workspace_shapes,
     (SELECT count(*) FROM local_rows)-(SELECT count(*) FROM links) AS unresolved_local_students,
     (SELECT count(*) FROM common) AS common_sessions,
     (SELECT count(DISTINCT session_key) FROM sessions) AS union_sessions,
     (SELECT count(*) FROM sessions s WHERE side=1 AND NOT EXISTS(SELECT 1 FROM common c WHERE c.session_key=s.session_key)) AS first_only_sessions,
     (SELECT count(*) FROM sessions s WHERE side=2 AND NOT EXISTS(SELECT 1 FROM common c WHERE c.session_key=s.session_key)) AS second_only_sessions,
     (SELECT count(*) FROM aligned WHERE a_id IS NOT NULL AND b_id IS NOT NULL AND a_status=b_status) AS same_status,
     (SELECT count(*) FROM aligned WHERE a_id IS NOT NULL AND b_id IS NOT NULL AND a_status=b_status AND a_mark IS DISTINCT FROM b_mark) AS same_status_different_metadata,
     (SELECT count(*) FROM aligned WHERE a_id IS NULL OR b_id IS NULL) AS one_sided_shared_marks,
     (SELECT count(*) FROM conflicts) AS conflicting_statuses,
     (SELECT count(*) FROM conflicts WHERE is_locked) AS locked_conflicting_statuses,
     (SELECT count(*) FROM locks l WHERE NOT EXISTS(SELECT 1 FROM sessions s WHERE s.side=l.side AND s.session_key=l.session_key)) AS orphaned_locks,
     coalesce((SELECT a.payload->'portalConfig' IS DISTINCT FROM b.payload->'portalConfig' FROM pair a CROSS JOIN pair b WHERE a.side=1 AND b.side=2),false) AS portal_config_differs
 )
 SELECT jsonb_build_object('version',1,'read_only',true,'class_name',i.class_name,'school_year',i.school_year,
   'master_revision',i.master_revision,'captured_at',statement_timestamp(),
   'status',CASE WHEN (SELECT count(*) FROM pair)=2 THEN 'review_required' ELSE 'pair_unverified' END,
   'active_workspace_count',(SELECT count(*) FROM candidates),
   'workspaces',(SELECT coalesce(jsonb_agg(to_jsonb(w) ORDER BY side),'[]'::jsonb) FROM workspace_summary w),
   'summary',to_jsonb(s),
   'conflict_days',(SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY conflict_date),'[]'::jsonb) FROM conflict_days d),
   'detail_requested',i.include_details,
   'conflict_details',(SELECT coalesce(jsonb_agg(to_jsonb(d) ORDER BY session_key,student_name),'[]'::jsonb) FROM conflict_details d),
   'detail_truncated',i.include_details AND s.conflicting_statuses>200,
   'merge_permitted',false,'retains_both_sources',true)
 FROM input i CROSS JOIN stats s
 -- REPORT_QUERY_END
 );
END;
$function$;
REVOKE ALL ON FUNCTION public.bes_plan_homeroom_reconciliation_v2(text,text,boolean) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_plan_homeroom_reconciliation_v2(text,text,boolean) TO authenticated;
