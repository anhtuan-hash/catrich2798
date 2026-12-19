-- REVIEW ONLY. Do NOT apply to production until authenticated regression/UAT.
-- Replace the existing RPC in place, retaining its signature and personnel/task data.
-- Registry class assignment is authoritative; never fall back to stale member teachingClasses.
-- No table updates/backfill: the projection is calculated on read and transfers no roster PII.
CREATE OR REPLACE FUNCTION public.bes_my_brian_assignments()
RETURNS TABLE(department_head_id uuid, department_id text, department_name text,
 department_short_name text, teacher_account_id uuid, member jsonb, assignments jsonb,
 document_requirements jsonb, absences jsonb, evaluations jsonb, synced_at timestamptz)
LANGUAGE sql STABLE SECURITY DEFINER
SET search_path TO public, pg_temp
AS $function$
 WITH me AS (
   SELECT id, lower(coalesce(email,'')) AS email
   FROM public.profiles WHERE id=auth.uid() AND approved=true
 ), personnel AS (
   SELECT s.*, count(*) OVER (PARTITION BY s.department_head_id,s.teacher_id) AS membership_count
   FROM public.department_teacher_sync s JOIN me ON me.id=s.teacher_id
 ), expanded AS (
   SELECT r.owner_id,r.updated_at,c->>'className' AS class_name,
     CASE WHEN r.payload #>> ARRAY['assignmentLocks',c->>'className','locked']='true'
        THEN r.payload #> ARRAY['assignmentLocks',c->>'className']
        ELSE c->'assignment' END AS assignment
   FROM public.school_class_registries r
     CROSS JOIN LATERAL jsonb_array_elements(
       CASE WHEN jsonb_typeof(r.payload->'classes')='array'
         THEN r.payload->'classes' ELSE '[]'::jsonb END) c
   WHERE coalesce(nullif(r.payload->>'schoolYear',''),public.bes_current_school_year())
        =public.bes_current_school_year()
     AND c->>'className' ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$'
 ), scopes AS (
   SELECT DISTINCT e.owner_id,e.updated_at,e.class_name,
     EXISTS (SELECT 1 FROM jsonb_array_elements_text(
       CASE WHEN jsonb_typeof(e.assignment->'subjectTeacherIds')='array'
         THEN e.assignment->'subjectTeacherIds' ELSE '[]'::jsonb END) x(id)
       WHERE x.id=me.id::text OR (me.email<>'' AND lower(x.id)=me.email)) AS subject,
     (coalesce(e.assignment->>'homeroomTeacherId','')=me.id::text
        OR (me.email<>'' AND lower(e.assignment->>'homeroomTeacherId')=me.email)) AS homeroom
   FROM expanded e CROSS JOIN me
 )
 SELECT s.department_head_id,s.department_id,s.department_name,s.department_short_name,s.teacher_id,
   coalesce(s.member,'{}'::jsonb) || jsonb_build_object(
     'teachingClasses',coalesce(scope.classes,'[]'::jsonb),
     'teachingGrades',coalesce(scope.grades,'[]'::jsonb),
     'homeroomClass',coalesce(scope.homeroom_class,''),
     'assignmentSource','school-class-registry',
     'assignmentSchoolYear',public.bes_current_school_year()
   ),
   s.assignments,s.document_requirements,s.absences,s.evaluations,
   greatest(s.synced_at,scope.registry_updated_at)
 FROM personnel s
 LEFT JOIN LATERAL (
   SELECT
     (SELECT jsonb_agg(t.class_name ORDER BY split_part(t.class_name,'.',1)::int,split_part(t.class_name,'.',2)::int)
      FROM (SELECT DISTINCT class_name FROM scopes WHERE owner_id=s.department_head_id AND subject AND s.membership_count=1) t) AS classes,
     (SELECT jsonb_agg(g.grade ORDER BY g.grade)
      FROM (SELECT DISTINCT split_part(class_name,'.',1) AS grade FROM scopes
            WHERE owner_id=s.department_head_id AND subject AND s.membership_count=1) g) AS grades,
     CASE WHEN count(DISTINCT class_name) FILTER (WHERE homeroom AND s.membership_count=1)=1
          THEN min(class_name) FILTER (WHERE homeroom AND s.membership_count=1) ELSE '' END AS homeroom_class,
     max(updated_at) AS registry_updated_at
   FROM scopes WHERE owner_id=s.department_head_id
 ) scope ON true
 ORDER BY lower(s.department_name),s.department_id;
$function$;
REVOKE ALL ON FUNCTION public.bes_my_brian_assignments() FROM PUBLIC,anon;
GRANT EXECUTE ON FUNCTION public.bes_my_brian_assignments() TO authenticated;

-- The current production registry is implicitly current-year and has a single department
-- row per assigned teacher. Multiple memberships are deliberately not guessed. If a
-- later school year is rolled over, stamp the registry year explicitly before release.
