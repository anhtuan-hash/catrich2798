-- Additive schema only: no student activity or result rows are synthesized.
alter table public.weekly_practice_csv_imports add column if not exists import_metadata jsonb not null default '{}'::jsonb;
create or replace function public.bes_weekly_master_metadata_valid(m jsonb, submitted timestamptz)
returns boolean language plpgsql immutable set search_path to '' as $$
declare k text; v jsonb; first_at timestamptz; last_at timestamptz;
begin
 if jsonb_typeof(m) is distinct from 'object' or octet_length(m::text)>12000 then return false; end if;
 for k,v in select key,value from jsonb_each(m) loop
  if k in ('first_open_at','last_open_at') then
   if jsonb_typeof(v) is distinct from 'string' or (v#>>'{}') !~ '^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(\.\d+)?Z$' then return false; end if;
   if not isfinite((v#>>'{}')::timestamptz) or (v#>>'{}')::timestamptz>submitted then return false; end if;
  elsif k in ('open_count','viewed_count','correct_count','question_count','submission_count') then
   if jsonb_typeof(v) is distinct from 'number' or v::text !~ '^\d+$' or v::text::numeric>1000000 then return false; end if;
  elsif k in ('evidence_code','evidence_reference') then
   if jsonb_typeof(v) is distinct from 'string' or char_length(v#>>'{}')>2048 or (v#>>'{}') ~ '[[:cntrl:]]' then return false; end if;
  else return false;
  end if;
 end loop;
 first_at:=(m->>'first_open_at')::timestamptz; last_at:=(m->>'last_open_at')::timestamptz;
 return (first_at is null or last_at is null or first_at<=last_at)
  and (m->>'correct_count' is null or m->>'question_count' is null or (m->>'correct_count')::integer<=(m->>'question_count')::integer);
exception when others then return false;
end;$$;
revoke all on function public.bes_weekly_master_metadata_valid(jsonb,timestamptz) from public,anon;
grant execute on function public.bes_weekly_master_metadata_valid(jsonb,timestamptz) to authenticated;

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
    select 1 from jsonb_to_recordset(p_rows) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb)
    left join public.weekly_practice_items i on i.id=r.practice_id
    where i.id is null or i.grade is distinct from split_part(r.class_code,'.',1)
      or r.student_name is null or char_length(btrim(r.student_name)) not between 2 and 120
      or r.class_code is null or r.class_code !~ '^(10[.](1[0-2]|[1-9])|11[.][1-6]|12[.][1-9])$'
      or r.submitted_at is null or not isfinite(r.submitted_at)
      or r.duration_seconds is null or r.duration_seconds not between 0 and 604800
      or not ((r.score is null and r.max_score is null) or (r.score is not null and r.max_score is not null and r.score>=0 and r.max_score>0 and r.score<=r.max_score))
      or char_length(coalesce(r.recognition,''))>120
      or i.status is distinct from 'published' or not i.collect_results
      or not exists (select 1 from public.bes_class_rosters roster cross join lateral jsonb_array_elements(case when jsonb_typeof(roster.students)='array' then roster.students else '[]'::jsonb end) student where roster.school_year=i.school_year and roster.class_name=r.class_code and coalesce(student->>'active','true')='true' and coalesce(student->>'archivedAt','')='' and coalesce(btrim(student->>'code'),'')<>'' and lower(btrim(student->>'fullName'))=lower(btrim(r.student_name)))
      or not public.bes_weekly_master_metadata_valid(coalesce(r.import_metadata,'{}'::jsonb),r.submitted_at)
  ) then raise exception 'Invalid CSV submission or lesson scope'; end if;
  with rows as (
    select a.ord::integer as row_no, r.*, date_trunc('milliseconds',r.submitted_at) as stamp
    from jsonb_array_elements(p_rows) with ordinality a(value,ord)
    cross join lateral jsonb_to_record(a.value) as r(practice_id uuid, student_name text, class_code text, submitted_at timestamptz, duration_seconds integer, score numeric, max_score numeric, recognition text, import_metadata jsonb)
  ), numbered as (
    select *, row_number() over(partition by practice_id,lower(btrim(student_name)),class_code,stamp order by row_no) as duplicate_rank from rows
  ), checked as materialized (
    select n.*, (n.duplicate_rank>1 or exists (
      select 1 from public.weekly_practice_csv_imports a where a.practice_id=n.practice_id and a.class_code=n.class_code and a.student_key=lower(btrim(n.student_name)) and a.submitted_at>=n.stamp and a.submitted_at<n.stamp+interval '1 millisecond'
    ) or exists (
      select 1 from public.weekly_practice_results r where r.practice_id=n.practice_id and r.class_code=n.class_code and lower(btrim(r.student_name))=lower(btrim(n.student_name)) and r.created_at>=n.stamp and r.created_at<n.stamp+interval '1 millisecond'
    )) as is_duplicate from numbered n
  ), inserted as (
    insert into public.weekly_practice_csv_imports(practice_id,student_name,class_code,submitted_at,duration_seconds,score,max_score,recognition,import_metadata)
    select practice_id,btrim(student_name),class_code,stamp,duration_seconds,score,max_score,coalesce(recognition,''),coalesce(import_metadata,'{}'::jsonb) from checked where p_commit and not is_duplicate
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
revoke all on function public.bes_weekly_csv_archive_master_batch(jsonb,boolean) from public,anon;
grant execute on function public.bes_weekly_csv_archive_master_batch(jsonb,boolean) to authenticated;

CREATE OR REPLACE FUNCTION public.bes_weekly_submission_scope(p_ids uuid[], p_class text DEFAULT ''::text, p_start date DEFAULT NULL::date, p_end date DEFAULT NULL::date, p_offset integer DEFAULT 0, p_limit integer DEFAULT 50)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare out_data jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if coalesce(cardinality(p_ids),0)>3000 or p_offset<0 or p_limit not between 1 and 500 or (p_start is not null and p_end is not null and p_start>p_end) then raise exception 'Invalid scope'; end if;
 with items as materialized (select id,grade,school_year,day_index from public.weekly_practice_items where id=any(p_ids)),
 direct as materialized (select r.id::text as id,r.practice_id,r.student_name,r.class_code,r.created_at,r.duration_seconds,r.score,r.max_score,r.correct_count,r.question_count,r.proof_path,r.metadata,'direct'::text as source,null::bigint as archive_id,null::timestamptz as imported_at,null::text as recognition,false as future_at_import
 from public.weekly_practice_results r join items i on i.id=r.practice_id where (coalesce(p_class,'')='' or r.class_code=p_class) and (p_start is null or r.created_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or r.created_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')),
 combined as materialized (select * from direct union all
 select 'csv-'||a.id,a.practice_id,a.student_name,a.class_code,a.submitted_at,a.duration_seconds,a.score,a.max_score,(a.import_metadata->>'correct_count')::integer,(a.import_metadata->>'question_count')::integer,null::text,a.import_metadata,'teacher_csv',a.id,a.imported_at,a.recognition,(a.submitted_at>a.imported_at or a.submitted_at>now())
 from public.weekly_practice_csv_imports a join items i on i.id=a.practice_id where (coalesce(p_class,'')='' or a.class_code=p_class) and (p_start is null or a.submitted_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or a.submitted_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and not exists(select 1 from direct d where d.practice_id=a.practice_id and d.class_code=a.class_code and lower(btrim(d.student_name))=a.student_key and date_trunc('milliseconds',d.created_at)=date_trunc('milliseconds',a.submitted_at))),
 opens as materialized (select e.device_id,e.created_at from public.weekly_practice_events e join items i on i.id=e.practice_id where coalesce(p_class,'')='' and e.event_type='open' and (p_start is null or e.created_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or e.created_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')),
 roster as (select r.grade,r.school_year,count(distinct (r.class_name,lower(btrim(s->>'code')))) as n from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s where (coalesce(p_class,'')='' or r.class_name=p_class) and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(btrim(s->>'code'),'')<>'' group by r.grade,r.school_year),
 assigned as (select i.id,i.day_index,coalesce(r.n,0) as n from items i left join roster r on r.grade=i.grade and r.school_year=i.school_year),
 totals as (select count(*) as total,count(*) filter(where not future_at_import) as recorded,count(*) filter(where future_at_import) as review,round(avg(duration_seconds) filter(where not future_at_import)) as duration,round(avg(score/nullif(max_score,0)*10) filter(where not future_at_import and score is not null and max_score>0),2) as avg_score, sum((metadata->>'open_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_open_count, sum((metadata->>'viewed_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_viewed_count, sum((metadata->>'submission_count')::integer) filter(where source='teacher_csv' and not future_at_import) as reported_submission_count from combined),
 days as (select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,count(*) filter(where not future_at_import) as recorded,count(distinct class_code) filter(where not future_at_import) as classes,count(*) filter(where not future_at_import and score is not null and max_score>0) as scored from combined group by 1),
 open_days as (select (created_at at time zone 'Asia/Ho_Chi_Minh')::date as day,count(distinct nullif(device_id,'')) as opened from opens group by 1),
 chart as (select a.day_index,sum(a.n) as assigned,coalesce(sum(c.n),0) as recorded from assigned a left join (select practice_id,count(*) as n from combined where not future_at_import group by practice_id)c on c.practice_id=a.id where a.day_index is not null group by a.day_index)
 select jsonb_build_object('summary',to_jsonb(t)||jsonb_build_object('assigned',(select coalesce(sum(n),0) from assigned),'opened',case when coalesce(p_class,'')='' then (select count(distinct nullif(device_id,'')) from opens) else null end,'open_events',case when coalesce(p_class,'')='' then (select count(*) from opens) else null end),
 'rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.created_at desc,x.id desc) from (select * from combined order by created_at desc,id desc offset p_offset limit p_limit)x),'[]'::jsonb),
 'days',coalesce((select jsonb_agg(jsonb_build_object('date',coalesce(d.day,o.day),'recorded',coalesce(d.recorded,0),'classes',coalesce(d.classes,0),'scored',coalesce(d.scored,0),'opened',case when coalesce(p_class,'')='' then coalesce(o.opened,0) else null end) order by coalesce(d.day,o.day) desc) from days d full join open_days o on d.day=o.day),'[]'::jsonb),
 'chart',coalesce((select jsonb_agg(to_jsonb(c) order by c.day_index) from chart c),'[]'::jsonb)) into out_data from totals t;
 return out_data;
end;$function$;
revoke all on function public.bes_weekly_submission_scope(uuid[],text,date,date,integer,integer) from public,anon;
grant execute on function public.bes_weekly_submission_scope(uuid[],text,date,date,integer,integer) to authenticated;
