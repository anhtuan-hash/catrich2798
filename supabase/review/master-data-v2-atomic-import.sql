-- REVIEW ONLY. Apply after canonical read/write guards and atomic enrollment
-- migration. One atomic request for an Excel import; never write each class in
-- separate transactions. No data is changed merely by defining this function.
CREATE FUNCTION public.bes_master_import_rosters_v2(
 p_year text,p_revisions jsonb,p_rows jsonb,
 p_expected_added integer,p_expected_updated integer,p_expected_skipped integer,p_expected_classes text[]
) RETURNS jsonb
LANGUAGE plpgsql SECURITY INVOKER SET search_path TO '' AS $$
DECLARE
 v_actor uuid:=auth.uid();
 v_school_regex constant text:='^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$';
 v_rosters jsonb;
 v_item jsonb;
 v_class text;
 v_code text;
 v_code_key text;
 v_name text;
 v_birth text;
 v_gender text;
 v_match jsonb;
 v_original jsonb;
 v_patch jsonb;
 v_students jsonb;
 v_match_count integer;
 v_lock_count integer;
 v_affected integer;
 v_added integer:=0;
 v_updated integer:=0;
 v_skipped integer:=0;
 v_changed text[]:=ARRAY[]::text[];
 v_now timestamptz;
BEGIN
 IF v_actor IS NULL OR NOT coalesce(public.can_manage_brian_team(),false)
 OR NOT EXISTS(SELECT 1 FROM public.profiles p WHERE p.id=v_actor AND p.approved=true AND p.role IN ('admin','department_head'))
 THEN RAISE EXCEPTION 'Only an approved Admin or TTCM may import rosters' USING ERRCODE='42501'; END IF;
 IF p_year IS DISTINCT FROM public.bes_current_school_year()
 OR jsonb_typeof(p_revisions) IS DISTINCT FROM 'object'
 OR jsonb_typeof(p_rows) IS DISTINCT FROM 'array'
 OR p_expected_added IS NULL OR p_expected_updated IS NULL OR p_expected_skipped IS NULL
 OR least(p_expected_added,p_expected_updated,p_expected_skipped)<0
 OR p_expected_classes IS NULL
 THEN RAISE EXCEPTION 'Invalid roster import request' USING ERRCODE='22023'; END IF;
 IF jsonb_array_length(p_rows) NOT BETWEEN 1 AND 2000
 OR octet_length(p_rows::text)>1000000
 OR (SELECT count(*) FROM jsonb_object_keys(p_revisions))<>27
 OR cardinality(p_expected_classes) NOT BETWEEN 1 AND 27
 OR cardinality(p_expected_classes)<>(SELECT count(DISTINCT x) FROM unnest(p_expected_classes)x)
 OR EXISTS(SELECT 1 FROM unnest(p_expected_classes)x WHERE x IS NULL OR x !~ v_school_regex)
 OR EXISTS(SELECT 1 FROM jsonb_each(p_revisions) r WHERE r.key !~ v_school_regex OR jsonb_typeof(r.value)<>'string' OR length(r.value#>>'{}')>64)
 THEN RAISE EXCEPTION 'Invalid import scope or size' USING ERRCODE='22023'; END IF;
 -- Input is a minimal spreadsheet row, never a replacement roster or ID.
 -- Validate before extracting text from JSON; reject hidden/unknown fields.
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows)r WHERE jsonb_typeof(r)<>'object')
 THEN RAISE EXCEPTION 'Invalid spreadsheet row shape' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows)r WHERE
   r-ARRAY['class_name','code','full_name','birth_date','gender']<>'{}'::jsonb
   OR jsonb_typeof(r->'class_name') IS DISTINCT FROM 'string'
   OR jsonb_typeof(r->'code') IS DISTINCT FROM 'string'
   OR jsonb_typeof(r->'full_name') IS DISTINCT FROM 'string'
   OR jsonb_typeof(r->'birth_date') IS DISTINCT FROM 'string'
   OR jsonb_typeof(r->'gender') IS DISTINCT FROM 'string'
   OR (r->>'class_name') !~ v_school_regex
   OR length(trim(r->>'code')) NOT BETWEEN 1 AND 100
   OR length(trim(r->>'full_name')) NOT BETWEEN 1 AND 300
   OR length(trim(r->>'birth_date'))>100 OR length(trim(r->>'gender'))>100)
 THEN RAISE EXCEPTION 'Invalid spreadsheet fields' USING ERRCODE='22023'; END IF;
 IF EXISTS(SELECT 1 FROM jsonb_array_elements(p_rows)r GROUP BY lower(trim(r->>'code')) HAVING count(*)>1)
 THEN RAISE EXCEPTION 'Duplicate student code in spreadsheet' USING ERRCODE='23505'; END IF;
 -- Lock the whole authoritative directory in deterministic order. A transfer
 -- locks the same roster rows in the same order. Verify ALL preview revisions,
 -- including classes not being imported, before any write.
 PERFORM 1 FROM public.bes_class_rosters r
 WHERE r.school_year=p_year AND r.roster_key='class:'||p_year||'||'||r.class_name AND r.class_name~v_school_regex
 ORDER BY r.roster_key FOR UPDATE;
 GET DIAGNOSTICS v_lock_count=ROW_COUNT;
 IF v_lock_count<>27 THEN RAISE EXCEPTION 'Complete authorized 27-class directory required' USING ERRCODE='42501'; END IF;
 IF EXISTS(SELECT 1 FROM public.bes_class_rosters r
 WHERE r.school_year=p_year AND r.roster_key='class:'||p_year||'||'||r.class_name AND r.class_name~v_school_regex
 AND (r.updated_at IS DISTINCT FROM (p_revisions->>r.class_name)::timestamptz OR jsonb_typeof(r.students) IS DISTINCT FROM 'array'))
 THEN RAISE EXCEPTION 'Roster revision or shape changed; review import again' USING ERRCODE='40001'; END IF;
 SELECT jsonb_object_agg(r.class_name,r.students) INTO v_rosters FROM public.bes_class_rosters r
 WHERE r.school_year=p_year AND r.roster_key='class:'||p_year||'||'||r.class_name AND r.class_name~v_school_regex;
 -- Durable identities are required; duplicate transferred memberships with the
 -- SAME identity are legal, but differing identities for a code are not.
 IF EXISTS(SELECT 1 FROM jsonb_each(v_rosters)c CROSS JOIN LATERAL jsonb_array_elements(c.value)s
  WHERE nullif(trim(s->>'rosterStudentId'),'') IS NULL)
 OR EXISTS(SELECT 1 FROM jsonb_each(v_rosters)c CROSS JOIN LATERAL jsonb_array_elements(c.value)s
  GROUP BY c.key,lower(trim(s->>'rosterStudentId')) HAVING count(*)>1)
 OR EXISTS(SELECT 1 FROM jsonb_each(v_rosters)c CROSS JOIN LATERAL jsonb_array_elements(c.value)s
  WHERE nullif(trim(s->>'code'),'') IS NOT NULL GROUP BY lower(trim(s->>'code'))
  HAVING count(DISTINCT lower(trim(s->>'rosterStudentId')))>1
  OR count(*) FILTER(WHERE coalesce(s->>'lifecycleStatus','')<>'transferred')>1)
 THEN RAISE EXCEPTION 'Canonical identity conflict; reconcile before import' USING ERRCODE='23505'; END IF;
 -- Recompute from locked server rows. All changes are in memory until every
 -- row is validated and the preview totals agree. No missing Excel row deletes
 -- a student; no inactive/transferred membership is reactivated.
 FOR v_item IN SELECT value FROM jsonb_array_elements(p_rows) LOOP
  v_class:=v_item->>'class_name';v_code:=trim(v_item->>'code');v_code_key:=lower(v_code);
  v_name:=trim(v_item->>'full_name');v_birth:=trim(v_item->>'birth_date');v_gender:=trim(v_item->>'gender');
  SELECT count(*),(jsonb_agg(jsonb_build_object('class_name',c.key,'student',s))
      FILTER(WHERE coalesce(s->>'lifecycleStatus','')<>'transferred'))->0
  INTO v_match_count,v_match
  FROM jsonb_each(v_rosters)c CROSS JOIN LATERAL jsonb_array_elements(c.value)s
  WHERE lower(trim(s->>'code'))=v_code_key;
  v_students:=v_rosters->v_class;
  IF v_match_count>0 THEN
   IF v_match IS NULL OR v_match->>'class_name' IS DISTINCT FROM v_class THEN
    RAISE EXCEPTION 'Existing student belongs to another class or transferred history' USING ERRCODE='23514'; END IF;
   v_original:=v_match->'student';
   IF coalesce(v_original->>'active','true')='false' OR coalesce(v_original->>'deletedAt','')<>'' OR
      coalesce(v_original->>'lifecycleStatus','') IN ('archived','deleted','transferred') THEN
    v_skipped:=v_skipped+1; CONTINUE; END IF;
   IF coalesce(trim(v_original->>'fullName'),'')=v_name AND
      (v_birth='' OR coalesce(trim(v_original->>'birthDate'),'')=v_birth) AND
      (v_gender='' OR coalesce(trim(v_original->>'gender'),'')=v_gender) THEN CONTINUE; END IF;
   v_patch:=jsonb_build_object('fullName',v_name);
   IF v_birth<>'' THEN v_patch:=v_patch||jsonb_build_object('birthDate',v_birth); END IF;
   IF v_gender<>'' THEN v_patch:=v_patch||jsonb_build_object('gender',v_gender); END IF;
   SELECT jsonb_agg(CASE WHEN s->>'rosterStudentId'=v_original->>'rosterStudentId' THEN s||v_patch ELSE s END ORDER BY ord)
   INTO v_students FROM jsonb_array_elements(v_students) WITH ORDINALITY e(s,ord);
   v_updated:=v_updated+1;
  ELSE
   IF EXISTS(SELECT 1 FROM jsonb_each(v_rosters)c CROSS JOIN LATERAL jsonb_array_elements(c.value)s
       WHERE nullif(trim(s->>'code'),'') IS NULL AND lower(trim(s->>'fullName'))=lower(v_name))
   THEN RAISE EXCEPTION 'Matching code-less student requires reconciliation' USING ERRCODE='23514'; END IF;
   v_students:=v_students||jsonb_build_array(jsonb_build_object(
     'rosterStudentId',gen_random_uuid()::text,'rosterPersonKey','code:'||v_code_key,'code',v_code,'fullName',v_name,
     'birthDate',v_birth,'gender',v_gender,'active',true,'archivedAt','','archivedReason',''));
   v_added:=v_added+1;
  END IF;
  v_rosters:=jsonb_set(v_rosters,ARRAY[v_class],v_students,false);
  IF NOT (v_class=ANY(v_changed)) THEN v_changed:=array_append(v_changed,v_class); END IF;
 END LOOP;
 IF (v_added,v_updated,v_skipped) IS DISTINCT FROM (p_expected_added,p_expected_updated,p_expected_skipped)
 OR ARRAY(SELECT x FROM unnest(v_changed)x ORDER BY x) IS DISTINCT FROM ARRAY(SELECT x FROM unnest(p_expected_classes)x ORDER BY x)
 THEN RAISE EXCEPTION 'Server import plan differs from confirmed preview; review again' USING ERRCODE='40001'; END IF;
 -- All source checks passed. Each update runs existing RLS, identity and audit
 -- triggers, including the unique active enrollment projection. Any exception
 -- rolls back every class in this RPC transaction.
 v_now:=clock_timestamp();
 FOR v_class IN SELECT x FROM unnest(v_changed)x ORDER BY x LOOP
   UPDATE public.bes_class_rosters SET students=v_rosters->v_class,updated_by=v_actor,updated_at=v_now
   WHERE roster_key='class:'||p_year||'||'||v_class AND updated_at=(p_revisions->>v_class)::timestamptz;
   GET DIAGNOSTICS v_affected=ROW_COUNT;
   IF v_affected<>1 THEN RAISE EXCEPTION 'Roster revision or permission changed' USING ERRCODE='40001'; END IF;
 END LOOP;
 RETURN jsonb_build_object('version',1,'committed',true,'changed_classes',to_jsonb(v_changed),
     'added',v_added,'updated',v_updated,'skipped_inactive',v_skipped);
END $$;
REVOKE ALL ON FUNCTION public.bes_master_import_rosters_v2(text,jsonb,jsonb,integer,integer,integer,text[]) FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_master_import_rosters_v2(text,jsonb,jsonb,integer,integer,integer,text[]) TO authenticated;
