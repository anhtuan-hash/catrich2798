create table public.weekly_practice_excel_plans (
 id bigint generated always as identity primary key,
 practice_id uuid not null references public.weekly_practice_items(id) on delete cascade,
 student_name text not null check(char_length(btrim(student_name)) between 2 and 120),
 student_key text generated always as (lower(btrim(student_name))) stored,
 class_code text not null check(class_code ~ '^(10[.](1[0-2]|[1-9])|11[.][1-6]|12[.][1-9])$'),
 submitted_at timestamptz not null check(isfinite(submitted_at)),
 duration_seconds integer not null check(duration_seconds between 0 and 604800),
 score numeric, max_score numeric,
 imported_by uuid not null default auth.uid(),
 imported_at timestamptz not null default now(),
 check ((score is null and max_score is null) or (score is not null and max_score is not null and score>=0 and max_score>0 and score<=max_score)),
 unique(practice_id,student_key,class_code,submitted_at)
);
alter table public.weekly_practice_excel_plans enable row level security;
revoke all on public.weekly_practice_excel_plans from public,anon,authenticated;
grant select,insert,delete on public.weekly_practice_excel_plans to authenticated;
create policy weekly_plan_read on public.weekly_practice_excel_plans for select to authenticated using ((select public.can_publish_department()));
create policy weekly_plan_insert on public.weekly_practice_excel_plans for insert to authenticated with check ((select public.can_publish_department()) and imported_by=(select auth.uid()));
create policy weekly_plan_delete on public.weekly_practice_excel_plans for delete to authenticated using ((select public.can_publish_department()));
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
        where roster.school_year=i.school_year and roster.class_name=r.class_code
          and coalesce(student->>'active','true')='true' and coalesce(student->>'archivedAt','')=''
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
$function$
;
revoke all on function public.bes_weekly_excel_plan_batch(jsonb,boolean) from public,anon;
grant execute on function public.bes_weekly_excel_plan_batch(jsonb,boolean) to authenticated;