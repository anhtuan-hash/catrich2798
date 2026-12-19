-- REVIEW ONLY. Current-year teacher picker and "all teachers" are projected
-- through the approved assigned-class RPC, which resolves assignmentLocks.
-- The registry's SELECT policy is owner-only, including for another Admin;
-- do not query that table directly or fall back to a stale personnel copy.
-- Function stays SECURITY INVOKER (RLS remains active).
-- Apply after the reviewed get_my_assigned_school_classes definition.
CREATE OR REPLACE FUNCTION public.bes_weekly_teacher_dashboard(p_year text,p_term text,p_week integer DEFAULT 0,p_grade text DEFAULT '',p_class text DEFAULT '',p_teacher uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $function$
DECLARE catalog jsonb; registry_count int; teacher_options jsonb; selected_classes text[]; all_classes text[]; missing_count int;
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.can_publish_department(),false) THEN
   RAISE EXCEPTION 'Insufficient permissions' USING errcode='42501';
 END IF;
 IF p_year IS DISTINCT FROM public.bes_current_school_year() THEN
   IF p_teacher IS NULL AND public.is_admin() THEN
     RETURN public.bes_weekly_dashboard_analytics(p_year,p_term,p_week,p_grade,p_class)||jsonb_build_object('teachers','[]'::jsonb);
   END IF;
   RAISE EXCEPTION 'Master class assignment unavailable for selected year' USING errcode='P0001';
 END IF;
 SELECT coalesce(jsonb_agg(jsonb_build_object('class_name',a.class_name,'assignment',a.class_payload->'assignment')),'[]'::jsonb),
        count(DISTINCT a.registry_owner_id),
        array_agg(DISTINCT a.class_name ORDER BY a.class_name),
        count(*) FILTER(WHERE coalesce(a.class_payload->>'masterRosterVerified','false')<>'true')
 INTO catalog,registry_count,all_classes,missing_count
 FROM public.get_my_assigned_school_classes() a
 WHERE a.class_payload->>'schoolYear'=p_year
   AND a.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$';
 IF registry_count<>1 OR cardinality(coalesce(all_classes,ARRAY[]::text[]))<>27 THEN
   RAISE EXCEPTION 'Master class assignment is incomplete or ambiguous' USING errcode='P0001';
 END IF;
 IF missing_count<>0 THEN
   RAISE EXCEPTION 'Master roster unavailable for selected scope' USING errcode='P0001';
 END IF;
 WITH assigned AS (
   SELECT c->>'class_name' AS class_name,k.key
   FROM jsonb_array_elements(catalog) c CROSS JOIN LATERAL jsonb_array_elements_text(
     CASE WHEN jsonb_typeof(c->'assignment'->'subjectTeacherIds')='array' THEN c->'assignment'->'subjectTeacherIds' ELSE '[]'::jsonb END) k(key)
 ), permitted_accounts AS (
   -- Admin profile RLS exposes approved accounts. TTCM sees only their own
   -- profile directly; the existing manager-gated directory supplies peers.
   SELECT id,email,full_name FROM public.profiles WHERE approved=true
   UNION
   SELECT id,email,full_name FROM public.bes_department_list_teacher_accounts() WHERE approved=true
 ), grouped AS (
   SELECT p.id,p.full_name AS name,array_agg(DISTINCT a.class_name ORDER BY a.class_name) AS classes
   FROM assigned a JOIN permitted_accounts p ON
     (p.id::text=a.key OR (coalesce(p.email,'')<>'' AND lower(p.email)=lower(a.key)))
   GROUP BY p.id,p.full_name
 ) SELECT coalesce(jsonb_agg(to_jsonb(g) ORDER BY g.name),'[]'::jsonb) INTO teacher_options FROM grouped g;
 IF p_teacher IS NULL THEN selected_classes:=all_classes;
 ELSE
   SELECT array(SELECT jsonb_array_elements_text(t->'classes')) INTO selected_classes
   FROM jsonb_array_elements(teacher_options)t WHERE t->>'id'=p_teacher::text;
   IF selected_classes IS NULL OR cardinality(selected_classes)=0 THEN
     RAISE EXCEPTION 'Teacher is outside available scope' USING errcode='42501';
   END IF;
 END IF;
 IF coalesce(p_class,'')<>'' AND NOT(p_class=ANY(selected_classes)) THEN
   RAISE EXCEPTION 'Class is outside available scope' USING errcode='42501';
 END IF;
 RETURN jsonb_build_object(
   'official',public.bes_weekly_learning_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),
   'simulation',public.bes_weekly_simulation_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),
   'teachers',teacher_options,'teacher_classes',to_jsonb(selected_classes),
   'assignment_source','brian-team-master-v2');
END;
$function$;
