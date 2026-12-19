-- REVIEW ONLY. Current-year teacher picker and "all teachers" use one verified
-- Brian Team registry and its frozen assignment lock, never the old personnel copy.
-- Function stays SECURITY INVOKER (RLS remains active).
CREATE OR REPLACE FUNCTION public.bes_weekly_teacher_dashboard(p_year text,p_term text,p_week integer DEFAULT 0,p_grade text DEFAULT '',p_class text DEFAULT '',p_teacher uuid DEFAULT NULL)
RETURNS jsonb LANGUAGE plpgsql SET search_path TO '' AS $function$
DECLARE registry jsonb; registry_count int; teacher_options jsonb; selected_classes text[]; all_classes text[];
BEGIN
 IF auth.uid() IS NULL OR NOT coalesce(public.can_publish_department(),false) THEN
   RAISE EXCEPTION 'Insufficient permissions' USING errcode='42501';
 END IF;
 -- Prefer the signed-in manager's own current-year registry. A school admin
 -- can use the sole available registry; multiple candidates are ambiguous.
 SELECT r.payload INTO registry FROM public.school_class_registries r
 WHERE r.owner_id=auth.uid() AND coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=p_year;
 IF registry IS NULL AND public.is_admin() THEN
   SELECT count(*) INTO registry_count FROM public.school_class_registries r
   WHERE coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=p_year;
   IF registry_count=1 THEN
     SELECT r.payload INTO registry FROM public.school_class_registries r
     WHERE coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=p_year;
   END IF;
 END IF;
 IF registry IS NULL THEN
   -- Existing historical aggregate is available to approved admins only.
   IF p_year<>public.bes_current_school_year() AND p_teacher IS NULL AND public.is_admin() THEN
     RETURN public.bes_weekly_dashboard_analytics(p_year,p_term,p_week,p_grade,p_class)||jsonb_build_object('teachers','[]'::jsonb);
   END IF;
   RAISE EXCEPTION 'Master class assignment unavailable for selected year' USING errcode='P0001';
 END IF;
 WITH catalog AS (
   SELECT c->>'className' AS class_name FROM jsonb_array_elements(
     CASE WHEN jsonb_typeof(registry->'classes')='array' THEN registry->'classes' ELSE '[]'::jsonb END) c
   WHERE coalesce(nullif(c->>'schoolYear',''),p_year)=p_year
     AND c->>'className' ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
 ) SELECT array_agg(DISTINCT class_name ORDER BY class_name) INTO all_classes FROM catalog;
 IF cardinality(coalesce(all_classes,ARRAY[]::text[]))<>27 THEN
   RAISE EXCEPTION 'Master class assignment is incomplete' USING errcode='P0001';
 END IF;
 WITH catalog AS (
   SELECT c->>'className' AS class_name,
     CASE WHEN registry #>> ARRAY['assignmentLocks',c->>'className','locked']='true'
       THEN registry #> ARRAY['assignmentLocks',c->>'className']
       ELSE c->'assignment' END AS assignment
   FROM jsonb_array_elements(registry->'classes') c
   WHERE c->>'className'=ANY(all_classes) AND coalesce(nullif(c->>'schoolYear',''),p_year)=p_year
 ), assigned AS (
   SELECT c.class_name,k.key FROM catalog c CROSS JOIN LATERAL jsonb_array_elements_text(
     CASE WHEN jsonb_typeof(c.assignment->'subjectTeacherIds')='array' THEN c.assignment->'subjectTeacherIds' ELSE '[]'::jsonb END) k(key)
 ), grouped AS (
   SELECT p.id,p.full_name AS name,array_agg(DISTINCT a.class_name ORDER BY a.class_name) AS classes
   FROM assigned a JOIN public.profiles p ON p.approved=true AND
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
