-- REVIEW ONLY. Requires authenticated role and current-year verification before use.
-- One roster key per class/year; absence is UNVERIFIED, never an empty roster.
CREATE OR REPLACE FUNCTION public.get_my_assigned_school_classes()
RETURNS TABLE(registry_owner_id uuid,class_name text,assignment_type text,class_payload jsonb,registry_updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
WITH me AS (
 SELECT id,lower(coalesce(email,'')) AS email,role FROM public.profiles WHERE id=auth.uid() AND approved=true
), expanded AS (
 SELECT r.owner_id,r.updated_at,c.value AS payload,c.value->>'className' AS name,
   CASE WHEN r.payload #>> ARRAY['assignmentLocks',c.value->>'className','locked']='true'
     THEN r.payload #> ARRAY['assignmentLocks',c.value->>'className']
     ELSE c.value->'assignment' END AS assignment
 FROM public.school_class_registries r
 CROSS JOIN LATERAL jsonb_array_elements(CASE WHEN jsonb_typeof(r.payload->'classes')='array'
   THEN r.payload->'classes' ELSE '[]'::jsonb END) c
 WHERE coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())=public.bes_current_school_year()
   AND coalesce(nullif(c.value->>'schoolYear',''),public.bes_current_school_year())=public.bes_current_school_year()
   AND c.value->>'className' ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
), unambiguous AS (
 -- Check all registries before filtering by actor; an older duplicate must
 -- never provide access when a newer assignment has revoked that actor.
 SELECT name FROM expanded GROUP BY name HAVING count(*)=1
), visible AS (
 SELECT e.*,me.role,me.id,
   EXISTS(SELECT 1 FROM jsonb_array_elements_text(CASE WHEN jsonb_typeof(e.assignment->'subjectTeacherIds')='array'
       THEN e.assignment->'subjectTeacherIds' ELSE '[]'::jsonb END) t(key)
     WHERE t.key=me.id::text OR (me.email<>'' AND lower(t.key)=me.email)) AS subject,
   (coalesce(e.assignment->>'homeroomTeacherId','')=me.id::text
      OR (me.email<>'' AND lower(e.assignment->>'homeroomTeacherId')=me.email)) AS homeroom
 FROM expanded e JOIN unambiguous u ON u.name=e.name CROSS JOIN me
)
SELECT DISTINCT ON (v.name) v.owner_id AS registry_owner_id,v.name AS class_name,
 CASE WHEN v.homeroom THEN 'homeroom' WHEN v.subject THEN 'subject' ELSE 'managed' END AS assignment_type,
 (v.payload - 'students') || jsonb_build_object(
   'schoolYear',public.bes_current_school_year(),'assignment',v.assignment,
   'students',CASE WHEN jsonb_typeof(r.students)='array' THEN r.students ELSE '[]'::jsonb END,
   'masterRosterVerified',coalesce(jsonb_typeof(r.students)='array' AND r.updated_at IS NOT NULL,false),
   'masterRosterRevision',r.updated_at
 ) AS class_payload,
 greatest(v.updated_at,r.updated_at) AS registry_updated_at
FROM visible v
LEFT JOIN public.bes_class_rosters r
 ON r.roster_key='class:'||public.bes_current_school_year()||'||'||v.name
 AND r.school_year=public.bes_current_school_year() AND r.class_name=v.name
WHERE (v.role='admin' OR (public.can_manage_brian_team() AND v.owner_id=v.id) OR v.homeroom OR v.subject)
ORDER BY v.name,v.updated_at DESC,v.owner_id;
$function$;
REVOKE ALL ON FUNCTION public.get_my_assigned_school_classes() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.get_my_assigned_school_classes() TO authenticated;

CREATE OR REPLACE FUNCTION public.lesson_check_list_assigned_class_rosters()
RETURNS TABLE(registry_owner_id uuid,class_name text,assignment_type text,class_payload jsonb,registry_updated_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER SET search_path TO ''
AS $function$
 SELECT * FROM public.get_my_assigned_school_classes()
 ORDER BY split_part(class_name,'.',1)::int,split_part(class_name,'.',2)::int;
$function$;
REVOKE ALL ON FUNCTION public.lesson_check_list_assigned_class_rosters() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.lesson_check_list_assigned_class_rosters() TO authenticated;
