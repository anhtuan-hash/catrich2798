-- Preserve roster scope and reject ambiguous identities and synthetic evidence.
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
      or r.submitted_at > now()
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
$function$
;
