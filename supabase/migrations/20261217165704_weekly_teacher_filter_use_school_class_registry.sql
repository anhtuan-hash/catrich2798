CREATE OR REPLACE FUNCTION public.bes_weekly_teacher_dashboard(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text, p_teacher uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare teacher_options jsonb; selected_classes text[];
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if exists (select 1 from public.school_class_registries r where r.owner_id=auth.uid()) then
 select coalesce(jsonb_agg(to_jsonb(t) order by t.name),'[]'::jsonb) into teacher_options from (
 select p.id,p.full_name as name,array_agg(distinct c->>'className' order by c->>'className') classes
 from public.school_class_registries r
 cross join lateral jsonb_array_elements(case when jsonb_typeof(r.payload->'classes')='array' then r.payload->'classes' else '[]'::jsonb end) c
 cross join lateral jsonb_array_elements_text(case when jsonb_typeof(c->'assignment'->'subjectTeacherIds')='array' then c->'assignment'->'subjectTeacherIds' else '[]'::jsonb end) a(teacher_id)
 join public.profiles p on p.id::text=a.teacher_id
 where r.owner_id=auth.uid() and p.approved=true and c->>'className' ~ '^(10|11|12)[.][0-9]+$'
 group by p.id,p.full_name
 ) t;
 else
 select coalesce(jsonb_agg(to_jsonb(t) order by t.name),'[]'::jsonb) into teacher_options from (
 select s.teacher_id as id,p.full_name as name,coalesce(array_agg(distinct c.class_name order by c.class_name) filter(where c.class_name ~ '^(10|11|12)[.][0-9]+$'),'{}'::text[]) classes
 from public.department_teacher_sync s join public.profiles p on p.id=s.teacher_id
 left join lateral jsonb_array_elements_text(case when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses' else '[]'::jsonb end) c(class_name) on true
 where p.approved=true and s.member->>'status'='active' and s.member->>'teachingSubject'='Tiếng Anh'
 group by s.teacher_id,p.full_name
 ) t;

 end if;
 if p_teacher is null then return public.bes_weekly_dashboard_analytics(p_year,p_term,p_week,p_grade,p_class)||jsonb_build_object('teachers',teacher_options); end if;
 select array(select jsonb_array_elements_text(t->'classes')) into selected_classes from jsonb_array_elements(teacher_options)t where t->>'id'=p_teacher::text;
 if selected_classes is null then raise exception 'Teacher is outside available scope' using errcode='42501'; end if;
 return jsonb_build_object('official',public.bes_weekly_learning_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),'simulation',public.bes_weekly_simulation_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),'teachers',teacher_options,'teacher_classes',to_jsonb(selected_classes));
end;
$function$
;
revoke all on function public.bes_weekly_teacher_dashboard(text,text,integer,text,text,uuid) from public,anon;
grant execute on function public.bes_weekly_teacher_dashboard(text,text,integer,text,text,uuid) to authenticated;
