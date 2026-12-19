-- REVIEW ONLY — not applied to production. Derived from the live definitions (read-only).
-- Keep signatures, auth/permission checks, RLS, and original workload/records intact.
-- Only exact master class/year rows and active students can drive current membership,
-- CSV/Excel validation, reconciliation, analytics and coded learner verification.
-- The public guest-attempt flow remains unchanged; it is not master enrollment.
-- Apply after isolated authenticated tests and explicit migration approval.

CREATE OR REPLACE FUNCTION public.bes_weekly_csv_archive_master_batch(p_rows jsonb, p_commit boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  n integer;
  out_data jsonb;
begin
  if auth.uid() is null or not coalesce(public.can_publish_department(),false) then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Expected CSV row array'; end if;
  n := jsonb_array_length(p_rows);
  if n < 1 or n > 500 then raise exception 'CSV batch must contain 1 to 500 rows'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_rows) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb, statistics_publish_at timestamptz)
    left join public.weekly_practice_items i on i.id=r.practice_id
    where i.id is null or i.grade is distinct from split_part(r.class_code,'.',1)
      or r.student_name is null or char_length(btrim(r.student_name)) not between 2 and 120
      or r.class_code is null or r.class_code !~ '^(10[.](1[0-2]|[1-9])|11[.][1-6]|12[.][1-9])$'
      or r.submitted_at is null or not isfinite(r.submitted_at)
      or r.duration_seconds is null or r.duration_seconds not between 0 and 604800
      or not ((r.score is null and r.max_score is null) or (r.score is not null and r.max_score is not null and r.score>=0 and r.max_score>0 and r.score<=r.max_score))
      or char_length(coalesce(r.recognition,''))>120
      or i.status is distinct from 'published' or not i.collect_results
      or not exists (
        select 1 from public.bes_class_rosters roster
        cross join lateral jsonb_array_elements(case when jsonb_typeof(roster.students)='array' then roster.students else '[]'::jsonb end) student
        where roster.roster_key='class:'||roster.school_year||'||'||roster.class_name and roster.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and roster.grade=split_part(roster.class_name,'.',1) and roster.updated_at is not null and jsonb_typeof(roster.students)='array' and roster.school_year=i.school_year and roster.class_name=r.class_code
          and coalesce(student->>'active','true')='true' and coalesce(student->>'archivedAt','')='' and coalesce(student->>'deletedAt','')='' and coalesce(student->>'lifecycleStatus','active') not in ('archived','deleted','transferred')
          and lower(normalize(btrim(student->>'fullName'),NFC))=lower(normalize(btrim(r.student_name),NFC))
        having count(distinct coalesce('id:'||nullif(btrim(student->>'rosterStudentId'),''),'code:'||nullif(btrim(student->>'code'),'')))=1
          and count(*) filter (where coalesce(nullif(btrim(student->>'rosterStudentId'),''),nullif(btrim(student->>'code'),'')) is null)=0
      )
      or coalesce(r.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'
      or coalesce(r.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
      or r.submitted_at > now()
      or (r.statistics_publish_at is not null and (not isfinite(r.statistics_publish_at) or r.statistics_publish_at < r.submitted_at))
      or not public.bes_weekly_master_metadata_valid(coalesce(r.import_metadata,'{}'::jsonb),r.submitted_at)
  ) then raise exception 'Invalid CSV submission or lesson scope'; end if;
  with rows as (
    select a.ord::integer as row_no, r.*, date_trunc('milliseconds',r.submitted_at) as stamp
    from jsonb_array_elements(p_rows) with ordinality a(value,ord)
    cross join lateral jsonb_to_record(a.value) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb, statistics_publish_at timestamptz)
  ), numbered as (
    select *, row_number() over(partition by practice_id,lower(btrim(student_name)),class_code,stamp order by row_no) as duplicate_rank from rows
  ), checked as materialized (
    select n.*, (n.duplicate_rank>1 or exists (
      select 1 from public.weekly_practice_csv_imports a where a.practice_id=n.practice_id and a.class_code=n.class_code and a.student_key=lower(btrim(n.student_name)) and a.submitted_at>=n.stamp and a.submitted_at<n.stamp+interval '1 millisecond'
    ) or exists (
      select 1 from public.weekly_practice_results r where r.practice_id=n.practice_id and r.class_code=n.class_code and lower(btrim(r.student_name))=lower(btrim(n.student_name)) and r.created_at>=n.stamp and r.created_at<n.stamp+interval '1 millisecond'
    )) as is_duplicate from numbered n
  ), inserted as (
    insert into public.weekly_practice_csv_imports(practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition,import_metadata,statistics_publish_at)
    select practice_id,btrim(student_name),class_code,stamp,duration_seconds,score,max_score,coalesce(recognition,''),coalesce(import_metadata,'{}'::jsonb),statistics_publish_at from checked where p_commit and not is_duplicate
    on conflict(practice_id,student_key,class_code,submitted_at) do nothing
    returning id
  )
  select jsonb_build_object(
    'duplicates',coalesce((select jsonb_agg(row_no order by row_no) from checked where is_duplicate),'[]'::jsonb),
    'eligible',(select count(*) from checked where not is_duplicate),
    'inserted',(select count(*) from inserted)
  ) into out_data;
  return out_data;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_excel_plan_batch(p_rows jsonb, p_commit boolean DEFAULT false)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare
  n integer;
  out_data jsonb;
begin
  if auth.uid() is null or not coalesce(public.can_publish_department(),false) then
    raise exception 'Insufficient permissions' using errcode='42501';
  end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Expected CSV row array'; end if;
  n := jsonb_array_length(p_rows);
  if n < 1 or n > 500 then raise exception 'CSV batch must contain 1 to 500 rows'; end if;
  if exists (
    select 1 from jsonb_to_recordset(p_rows) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb, statistics_publish_at timestamptz)
    left join public.weekly_practice_items i on i.id=r.practice_id
    where i.id is null or i.grade is distinct from split_part(r.class_code,'.',1)
      or r.student_name is null or char_length(btrim(r.student_name)) not between 2 and 120
      or r.class_code is null or r.class_code !~ '^(10[.](1[0-2]|[1-9])|11[.][1-6]|12[.][1-9])$'
      or r.submitted_at is null or not isfinite(r.submitted_at)
      or r.duration_seconds is null or r.duration_seconds not between 0 and 604800
      or not ((r.score is null and r.max_score is null) or (r.score is not null and r.max_score is not null and r.score>=0 and r.max_score>0 and r.score<=r.max_score))
      or char_length(coalesce(r.recognition,''))>120
      or i.status is distinct from 'published' or not i.collect_results
      or not exists (
        select 1 from public.bes_class_rosters roster
        cross join lateral jsonb_array_elements(case when jsonb_typeof(roster.students)='array' then roster.students else '[]'::jsonb end) student
        where roster.roster_key='class:'||roster.school_year||'||'||roster.class_name and roster.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and roster.grade=split_part(roster.class_name,'.',1) and roster.updated_at is not null and jsonb_typeof(roster.students)='array' and roster.school_year=i.school_year and roster.class_name=r.class_code
          and coalesce(student->>'active','true')='true' and coalesce(student->>'archivedAt','')='' and coalesce(student->>'deletedAt','')='' and coalesce(student->>'lifecycleStatus','active') not in ('archived','deleted','transferred')
          and lower(normalize(btrim(student->>'fullName'),NFC))=lower(normalize(btrim(r.student_name),NFC))
        having count(distinct coalesce('id:'||nullif(btrim(student->>'rosterStudentId'),''),'code:'||nullif(btrim(student->>'code'),'')))=1
          and count(*) filter (where coalesce(nullif(btrim(student->>'rosterStudentId'),''),nullif(btrim(student->>'code'),'')) is null)=0
      )
      or coalesce(r.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'
      or coalesce(r.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
      or (r.statistics_publish_at is not null and (not isfinite(r.statistics_publish_at) or r.statistics_publish_at < r.submitted_at))
      or not public.bes_weekly_master_metadata_valid(coalesce(r.import_metadata,'{}'::jsonb),r.submitted_at)
  ) then raise exception 'Invalid CSV submission or lesson scope'; end if;
  with rows as (
    select a.ord::integer as row_no, r.*, date_trunc('milliseconds',r.submitted_at) as stamp
    from jsonb_array_elements(p_rows) with ordinality a(value,ord)
    cross join lateral jsonb_to_record(a.value) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb, statistics_publish_at timestamptz)
  ), numbered as (
    select *, row_number() over(partition by practice_id,lower(btrim(student_name)),class_code,stamp order by row_no) as duplicate_rank from rows
  ), checked as materialized (
    select n.*, (n.duplicate_rank>1 or exists (
      select 1 from public.weekly_practice_excel_plans a where a.practice_id=n.practice_id and a.class_code=n.class_code and a.student_key=lower(btrim(n.student_name)) and a.submitted_at>=n.stamp and a.submitted_at<n.stamp+interval '1 millisecond'
    ) or exists (
      select 1 from public.weekly_practice_results r where r.practice_id=n.practice_id and r.class_code=n.class_code and lower(btrim(r.student_name))=lower(btrim(n.student_name)) and r.created_at>=n.stamp and r.created_at<n.stamp+interval '1 millisecond'
    )) as is_duplicate from numbered n
  ), inserted as (
    insert into public.weekly_practice_excel_plans(practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score)
    select practice_id,btrim(student_name),class_code,stamp,duration_seconds,score,max_score from checked where p_commit and not is_duplicate
    on conflict(practice_id,student_key,class_code,submitted_at) do nothing
    returning id
  )
  select jsonb_build_object(
    'duplicates',coalesce((select jsonb_agg(row_no order by row_no) from checked where is_duplicate),'[]'::jsonb),
    'eligible',(select count(*) from checked where not is_duplicate),
    'inserted',(select count(*) from inserted)
  ) into out_data;
  return out_data;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_excel_plan_reconciliation()
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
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
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and exists(select 1 from targets t where t.school_year=r.school_year and t.class_code=r.class_name and t.grade=r.grade)
 and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred')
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

CREATE OR REPLACE FUNCTION public.bes_weekly_learning_analytics(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 if p_year=public.bes_current_school_year() and exists (
   select 1 from (select '10.'||n as name from generate_series(1,12)n union all select '11.'||n from generate_series(1,6)n union all select '12.'||n from generate_series(1,9)n) expected
   where (p_class='' or expected.name=p_class) and (p_grade='' or split_part(expected.name,'.',1)=p_grade) and not exists(select 1 from public.bes_class_rosters r where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=expected.name)
 ) then raise exception 'Master roster unavailable for selected scope' using errcode='P0001'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and nullif(btrim(s->>'fullName'),'') is not null and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,(i.opens_at is null or i.opens_at<=now()) as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5
), candidates as materialized (
 select r.practice_id,r.class_code,lower(normalize(btrim(r.student_name),NFC)) name_key,r.created_at as stamp,r.duration_seconds,r.score,r.max_score,1 as priority
 from public.weekly_practice_results r join lessons l on l.id=r.practice_id where r.created_at<=now()
 union all
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)),a.submitted_at,a.duration_seconds,a.score,a.max_score,0
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where a.submitted_at<=least(a.imported_at,now()) and (a.statistics_publish_at is null or a.statistics_publish_at<=now())
 and coalesce(a.recognition,'') !~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
 and coalesce(a.import_metadata->>'evidence_code','') !~* '^\s*SIM([-_:[:space:]]|$)'
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration,coalesce(sum(score),0) as score_sum,count(score) as score_n,coalesce(sum(duration_seconds),0) as duration_sum,count(duration_seconds) as duration_n
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_week_values as (
 select class_name,sid,week,round(avg(score),2) score from matched
 where score is not null and (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
 group by class_name,sid,week
), student_weekly as (
 select class_name,sid,jsonb_object_agg(week,score) as week_scores from student_week_values group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration,coalesce(c.score_sum,0) as score_sum,coalesce(c.score_n,0) as score_n,coalesce(c.duration_sum,0) as duration_sum,coalesce(c.duration_n,0) as duration_n,coalesce(w.week_scores,'{}'::jsonb) as week_scores
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid left join student_weekly w on w.class_name=r.class_name and w.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration,coalesce(sum(duration_sum),0) duration_sum,coalesce(sum(duration_n),0) duration_n from scope
)
select jsonb_build_object('summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_learning_analytics_for_classes(p_year text, p_term text, p_week integer, p_grade text, p_class text, p_classes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 if p_classes is null or exists(select 1 from unnest(p_classes) x where x is null or x !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') then raise exception 'Invalid assigned classes' using errcode='22023'; end if;
 if p_year=public.bes_current_school_year() and exists (
   select 1 from (select '10.'||n as name from generate_series(1,12)n union all select '11.'||n from generate_series(1,6)n union all select '12.'||n from generate_series(1,9)n) expected
   where (p_class='' or expected.name=p_class) and (p_grade='' or split_part(expected.name,'.',1)=p_grade) and expected.name=any(p_classes) and not exists(select 1 from public.bes_class_rosters r where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=expected.name)
 ) then raise exception 'Master roster unavailable for selected scope' using errcode='P0001'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=any(p_classes) and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and nullif(btrim(s->>'fullName'),'') is not null and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,(i.opens_at is null or i.opens_at<=now()) as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5 and exists(select 1 from roster r where r.grade=i.grade)
), candidates as materialized (
 select r.practice_id,r.class_code,lower(normalize(btrim(r.student_name),NFC)) name_key,r.created_at as stamp,r.duration_seconds,r.score,r.max_score,1 as priority
 from public.weekly_practice_results r join lessons l on l.id=r.practice_id where r.created_at<=now()
 union all
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)),a.submitted_at,a.duration_seconds,a.score,a.max_score,0
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where a.submitted_at<=least(a.imported_at,now()) and (a.statistics_publish_at is null or a.statistics_publish_at<=now())
 and coalesce(a.recognition,'') !~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
 and coalesce(a.import_metadata->>'evidence_code','') !~* '^\s*SIM([-_:[:space:]]|$)'
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration,coalesce(sum(score),0) as score_sum,count(score) as score_n,coalesce(sum(duration_seconds),0) as duration_sum,count(duration_seconds) as duration_n
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_week_values as (
 select class_name,sid,week,round(avg(score),2) score from matched
 where score is not null and (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
 group by class_name,sid,week
), student_weekly as (
 select class_name,sid,jsonb_object_agg(week,score) as week_scores from student_week_values group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration,coalesce(c.score_sum,0) as score_sum,coalesce(c.score_n,0) as score_n,coalesce(c.duration_sum,0) as duration_sum,coalesce(c.duration_n,0) as duration_n,coalesce(w.week_scores,'{}'::jsonb) as week_scores
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid left join student_weekly w on w.class_name=r.class_name and w.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,coalesce(sum(score_sum),0) score_sum,coalesce(sum(score_n),0) score_n,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration,coalesce(sum(duration_sum),0) duration_sum,coalesce(sum(duration_n),0) duration_n from scope
)
select jsonb_build_object('summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where a.class_code=any(p_classes) and (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_simulation_analytics(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 if p_year=public.bes_current_school_year() and exists (
   select 1 from (select '10.'||n as name from generate_series(1,12)n union all select '11.'||n from generate_series(1,6)n union all select '12.'||n from generate_series(1,9)n) expected
   where (p_class='' or expected.name=p_class) and (p_grade='' or split_part(expected.name,'.',1)=p_grade) and not exists(select 1 from public.bes_class_rosters r where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=expected.name)
 ) then raise exception 'Master roster unavailable for selected scope' using errcode='P0001'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and nullif(btrim(s->>'fullName'),'') is not null and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,true as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5
), candidates as materialized (
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)) name_key,a.submitted_at as stamp,a.duration_seconds,a.score,a.max_score,0 as priority
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)')
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration from scope
)
select jsonb_build_object('mode','simulation','summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_simulation_analytics_for_classes(p_year text, p_term text, p_week integer, p_grade text, p_class text, p_classes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 if p_classes is null or exists(select 1 from unnest(p_classes) x where x is null or x !~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') then raise exception 'Invalid assigned classes' using errcode='22023'; end if;
 if p_year=public.bes_current_school_year() and exists (
   select 1 from (select '10.'||n as name from generate_series(1,12)n union all select '11.'||n from generate_series(1,6)n union all select '12.'||n from generate_series(1,9)n) expected
   where (p_class='' or expected.name=p_class) and (p_grade='' or split_part(expected.name,'.',1)=p_grade) and expected.name=any(p_classes) and not exists(select 1 from public.bes_class_rosters r where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=expected.name)
 ) then raise exception 'Master roster unavailable for selected scope' using errcode='P0001'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.class_name=any(p_classes) and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and nullif(btrim(s->>'fullName'),'') is not null and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,true as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5 and exists(select 1 from roster r where r.grade=i.grade)
), candidates as materialized (
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)) name_key,a.submitted_at as stamp,a.duration_seconds,a.score,a.max_score,0 as priority
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)')
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration from scope
)
select jsonb_build_object('mode','simulation','summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where a.class_code=any(p_classes) and (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$;

CREATE OR REPLACE FUNCTION public.bes_weekly_submission_scope(p_ids uuid[], p_class text DEFAULT ''::text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date, p_offset integer DEFAULT 0, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare out_data jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0)>3000 or p_offset<0 or p_limit not between 1 and 500 or (p_start is not null and p_end is not null and p_start>p_end) then raise exception 'Invalid scope'; end if;
 with items as materialized (select id,grade,school_year,day_index from public.weekly_practice_items where id=any(p_ids)),
 direct as materialized (select r.id::text as id,r.practice_id,r.student_name,r.class_code,r.created_at,r.duration_seconds,r.score,r.max_score,r.correct_count,r.question_count,r.proof_path,r.metadata,'direct'::text as source,null::bigint as archive_id,null::timestamptz as imported_at,null::text as recognition,false as future_at_import,null::timestamptz as statistics_publish_at
 from public.weekly_practice_results r join items i on i.id=r.practice_id where (coalesce(p_class,'')='' or r.class_code=p_class) and (p_start is null or r.created_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or r.created_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')),
 combined as materialized (select * from direct union all
 select 'csv-'||a.id,a.practice_id,a.student_name,a.class_code,a.submitted_at,a.duration_seconds,a.score,a.max_score,(a.import_metadata->>'correct_count')::integer,(a.import_metadata->>'question_count')::integer,null::text,a.import_metadata,'teacher_csv',a.id,a.imported_at,a.recognition,(a.submitted_at>a.imported_at or a.submitted_at>now()),a.statistics_publish_at
 from public.weekly_practice_csv_imports a join items i on i.id=a.practice_id where (a.statistics_publish_at is null or a.statistics_publish_at<=now()) and (coalesce(p_class,'')='' or a.class_code=p_class) and (p_start is null or a.submitted_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or a.submitted_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and not exists(select 1 from direct d where d.practice_id=a.practice_id and d.class_code=a.class_code and lower(btrim(d.student_name))=a.student_key and date_trunc('milliseconds',d.created_at)=date_trunc('milliseconds',a.submitted_at))),
 opens as materialized (select e.device_id,e.created_at from public.weekly_practice_events e join items i on i.id=e.practice_id where coalesce(p_class,'')='' and e.event_type='open' and (p_start is null or e.created_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or e.created_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')),
 roster as (select r.grade,r.school_year,count(distinct (r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')))) as n from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and (coalesce(p_class,'')='' or r.class_name=p_class) and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null group by r.grade,r.school_year),
 assigned as (select i.id,i.day_index,coalesce(r.n,0) as n from items i left join roster r on r.grade=i.grade and r.school_year=i.school_year),
 categorized as materialized (select c.*, (c.source='teacher_csv' and (coalesce(c.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(c.metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)')) as simulation_flag from combined c),
 totals as (select count(distinct (class_code,lower(normalize(btrim(student_name),NFC)))) filter(where not future_at_import and not simulation_flag and nullif(btrim(student_name),'') is not null) as eligible_participants,count(*) filter(where simulation_flag) as flagged_records,count(*) as total,count(*) filter(where not future_at_import) as recorded,count(*) filter(where future_at_import) as review,round(avg(duration_seconds) filter(where not future_at_import)) as duration,round(avg(score/nullif(max_score,0)*10) filter(where not future_at_import and score is not null and max_score>0),2) as avg_score, sum((metadata->>'open_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_open_count, sum((metadata->>'viewed_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_viewed_count, sum((metadata->>'submission_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_submission_count from categorized),
 days as (select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,count(*) filter(where not future_at_import) as recorded,count(distinct class_code) filter(where not future_at_import) as classes,count(*) filter(where not future_at_import and score is not null and max_score>0) as scored from combined group by 1),
 open_days as (select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,count(distinct nullif(device_id,'')) as opened from opens group by 1),
 chart as (select a.day_index,sum(a.n) as assigned,coalesce(sum(c.n),0) as recorded from assigned a left join (select practice_id,count(*) as n from combined where not future_at_import group by practice_id)c on c.practice_id=a.id where a.day_index is not null group by a.day_index)
 select jsonb_build_object('summary',to_jsonb(t)||jsonb_build_object('assigned',(select coalesce(sum(n),0) from assigned),'opened',case when coalesce(p_class,'')='' then (select count(distinct nullif(device_id,'')) from opens) else null end,'open_events',case when coalesce(p_class,'')='' then (select count(*) from opens) else null end),
 'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id desc) from (select * from combined order by created_at desc,id desc offset p_offset limit p_limit)x),'[]'::jsonb),
 'days',coalesce((select jsonb_agg(jsonb_build_object('date',coalesce(d.day,o.day),'recorded',coalesce(d.recorded,0),'classes',coalesce(d.classes,0),'scored',coalesce(d.scored,0),'opened',case when coalesce(p_class,'')='' then coalesce(o.opened,0) else null end) order by coalesce(d.day,o.day) desc) from days d full join open_days o on d.day=o.day),'[]'::jsonb),
 'chart',coalesce((select jsonb_agg(to_jsonb(c) order by c.day_index) from chart c),'[]'::jsonb)) into out_data from totals t;
 return out_data;
end;$function$;

CREATE OR REPLACE FUNCTION public.weekly_daily_admin_summary(p_grade text, p_year text, p_week text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare n integer;
begin
 if not coalesce(public.can_publish_department(),false) then raise exception 'Không có quyền xem thống kê';end if;
 if p_grade not in ('10','11','12') or length(p_year)>16 or length(p_week)>32 then raise exception 'Bộ lọc không hợp lệ';end if;
 select count(distinct (r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')))) into n from public.bes_class_rosters r
 cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=p_year and r.grade=p_grade and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),''),nullif(btrim(s->>'code'),'')) is not null;
 return coalesce((select jsonb_agg(jsonb_build_object('day_index',i.day_index,'roster_count',n,'started_count',(select count(*) from private.weekly_daily_attempts a where a.practice_id=i.id),'submitted_count',(select count(*) from public.weekly_practice_results r where r.practice_id=i.id),'scored_count',(select count(*) from public.weekly_practice_results r where r.practice_id=i.id and r.score is not null and r.max_score>0),'average_score_10',(select round(avg(r.score/nullif(r.max_score,0)*10),2) from public.weekly_practice_results r where r.practice_id=i.id and r.score is not null and r.max_score>0)) order by i.day_index)
 from public.weekly_practice_items i where i.grade=p_grade and i.school_year=p_year and i.week_key=p_week and i.day_index is not null),'[]'::jsonb);
end $function$;

CREATE OR REPLACE FUNCTION public.weekly_daily_start(p_practice uuid, p_name text, p_class text, p_code text, p_device text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SECURITY DEFINER
 SET search_path TO ''
AS $function$
declare exercise public.weekly_practice_items%rowtype; attempt private.weekly_daily_attempts%rowtype; matched text; identity_key text; tries_count integer;
begin
 if p_device is null or length(p_device) not between 8 and 128 or p_name is null or length(btrim(p_name)) not between 2 and 120 or length(coalesce(p_code,''))>80 or p_class is null or length(p_class)>10 then return null; end if;
 insert into private.weekly_daily_verify_limits(device,window_at,tries) values(p_device,now(),1)
 on conflict(device) do update set tries=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then 1 else private.weekly_daily_verify_limits.tries+1 end,window_at=case when private.weekly_daily_verify_limits.window_at<now()-interval '10 minutes' then now() else private.weekly_daily_verify_limits.window_at end returning tries into tries_count;
 if tries_count>25 then return null; end if;
 select * into exercise from public.weekly_practice_items where id=p_practice and day_index is not null and status='published' and collect_results and (opens_at is null or opens_at<=now()) and (closes_at is null or closes_at>=now());
 if not found or split_part(p_class,'.',1)<>exercise.grade or not (p_class ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$') then return null; end if;
 if coalesce(btrim(p_code),'')='' then
  matched:=regexp_replace(btrim(p_name),'[[:space:]]+',' ','g');
  if length(matched)<2 then return null;end if;
  identity_key:='guest:'||md5(jsonb_build_array(p_device,p_class,lower(matched))::text);
 else
 select min(s->>'fullName') into matched from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.roster_key='class:'||r.school_year||'||'||r.class_name and r.class_name ~ '^(10\.([1-9]|1[0-2])|11\.[1-6]|12\.[1-9])$' and r.grade=split_part(r.class_name,'.',1) and r.updated_at is not null and jsonb_typeof(r.students)='array' and r.school_year=exercise.school_year and r.class_name=p_class and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(s->>'deletedAt','')='' and coalesce(s->>'lifecycleStatus','active') not in ('archived','deleted','transferred') and lower(btrim(s->>'code'))=lower(btrim(p_code)) and lower(regexp_replace(btrim(s->>'fullName'),'[[:space:]]+',' ','g'))=lower(regexp_replace(btrim(p_name),'[[:space:]]+',' ','g'))
 having count(*)=1 and count(*) filter(where coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'id'),'')) is not null)=1;
 if matched is null then return null; end if;
 identity_key:=lower(btrim(p_code));
 end if;
 insert into private.weekly_daily_attempts(practice_id,student_name,class_code,student_code) values(p_practice,matched,p_class,identity_key)
 on conflict(practice_id,class_code,student_code) do update set student_name=excluded.student_name,last_beat=null
 returning * into attempt;
 return jsonb_build_object('token',attempt.token,'started_at',attempt.started_at,'active_seconds',attempt.active_seconds,'submitted',attempt.result_id is not null,'proof_code',attempt.proof_code,'progress',attempt.progress,'early_allowed',attempt.early_allowed);
end $function$;

