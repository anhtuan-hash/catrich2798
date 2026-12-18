-- Read-only dynamic reconciliation. Plans never become evidence or official scores.
create or replace function public.bes_weekly_excel_plan_reconciliation()
returns jsonb
language plpgsql
stable
security invoker
set search_path = ''
as $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then
  raise exception 'Insufficient permissions' using errcode='42501';
 end if;
 with scoped as materialized (
 select p.*,i.school_year,i.grade
 from public.weekly_practice_excel_plans p
 join public.weekly_practice_items i on i.id=p.practice_id
 where i.status='published' and i.collect_results and i.grade=split_part(p.class_code,'.',1)
), targets as materialized (
 select distinct on (practice_id,class_code,lower(normalize(btrim(student_name),NFC)))
 id,practice_id,class_code,student_name,lower(normalize(btrim(student_name),NFC)) as name_key,
 school_year,grade,submitted_at as planned_at,score as planned_score,max_score as planned_max_score
 from scoped order by practice_id,class_code,lower(normalize(btrim(student_name),NFC)),submitted_at,id
), roster_names as materialized (
 select r.school_year,r.class_name,r.grade,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r
 cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where exists(select 1 from targets t where t.school_year=r.school_year and t.class_code=r.class_name and t.grade=r.grade)
 and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')=''
 and nullif(btrim(s->>'fullName'),'') is not null
 group by r.school_year,r.class_name,r.grade,lower(normalize(btrim(s->>'fullName'),NFC))
 having count(distinct coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'code'),'')))=1
 and count(*) filter(where coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'code'),'')) is null)=0
), eligible_targets as materialized (
 select t.* from targets t join roster_names n on n.school_year=t.school_year and n.class_name=t.class_code and n.grade=t.grade and n.name_key=t.name_key
), candidates as materialized (
 select t.id as target_id,r.id as result_id,r.created_at as stamp,r.score,r.max_score,1 as priority,'direct'::text as source
 from eligible_targets t join public.weekly_practice_results r
 on r.practice_id=t.practice_id and r.class_code=t.class_code and lower(normalize(btrim(r.student_name),NFC))=t.name_key
 where r.created_at<=now()
 union all
 select t.id,a.id,a.submitted_at,a.score,a.max_score,0 as priority,'excel'::text
 from eligible_targets t join public.weekly_practice_csv_imports a
 on a.practice_id=t.practice_id and a.class_code=t.class_code and lower(normalize(btrim(a.student_name),NFC))=t.name_key
 where a.submitted_at<=least(a.imported_at,now())
 and (a.statistics_publish_at is null or a.statistics_publish_at<=now())
 and coalesce(a.recognition,'') !~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
 and coalesce(a.import_metadata->>'evidence_code','') !~* '^[[:space:]]*SIM([-_:[:space:]]|$)'
), latest as materialized (
 select distinct on (target_id) * from candidates order by target_id,stamp desc,priority desc,result_id desc
), reconciled as materialized (
 select t.id,t.practice_id,t.class_code,t.student_name,t.planned_at,t.planned_score,t.planned_max_score,
 l.stamp as actual_at,l.score as actual_score,l.max_score as actual_max_score,l.source,
 case when l.target_id is not null then 'completed' when t.planned_at<=now() then 'due' else 'upcoming' end as state
 from targets t left join latest l on l.target_id=t.id
), recent as (
 select * from reconciled order by
 case when state='upcoming' then 1 else 0 end,
 case when state='upcoming' then planned_at end asc,
 case when state<>'upcoming' then coalesce(actual_at,planned_at) end desc,id desc limit 100
)
select jsonb_build_object(
 'server_time',now(),
 'total',(select count(*) from public.weekly_practice_excel_plans),
 'targets',(select count(*) from reconciled),
 'completed',(select count(*) from reconciled where state='completed'),
 'due',(select count(*) from reconciled where state='due'),
 'upcoming',(select count(*) from reconciled where state='upcoming'),
 'rows',coalesce((select jsonb_agg(to_jsonb(recent)) from recent),'[]'::jsonb)
) into output;
 return output;
end;
$function$;
revoke all on function public.bes_weekly_excel_plan_reconciliation() from public, anon;
grant execute on function public.bes_weekly_excel_plan_reconciliation() to authenticated;
