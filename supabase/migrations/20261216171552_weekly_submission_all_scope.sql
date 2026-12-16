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
 select 'csv-'||a.id,a.practice_id,a.student_name,a.class_code,a.submitted_at,a.duration_seconds,a.score,a.max_score,null::integer,null::integer,null::text,null::jsonb,'teacher_csv',a.id,a.imported_at,a.recognition,(a.submitted_at>a.imported_at or a.submitted_at>now())
 from public.weekly_practice_csv_imports a join items i on i.id=a.practice_id where (coalesce(p_class,'')='' or a.class_code=p_class) and (p_start is null or a.submitted_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or a.submitted_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')
 and not exists(select 1 from direct d where d.practice_id=a.practice_id and d.class_code=a.class_code and lower(btrim(d.student_name))=a.student_key and date_trunc('milliseconds',d.created_at)=date_trunc('milliseconds',a.submitted_at))),
 opens as materialized (select e.device_id,e.created_at from public.weekly_practice_events e join items i on i.id=e.practice_id where coalesce(p_class,'')='' and e.event_type='open' and (p_start is null or e.created_at>=p_start::timestamp at time zone 'Asia/Ho_Chi_Minh') and (p_end is null or e.created_at<(p_end+1)::timestamp at time zone 'Asia/Ho_Chi_Minh')),
 roster as (select r.grade,r.school_year,count(distinct (r.class_name,lower(btrim(s->>'code')))) as n from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s where (coalesce(p_class,'')='' or r.class_name=p_class) and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and coalesce(btrim(s->>'code'),'')<>'' group by r.grade,r.school_year),
 assigned as (select i.id,i.day_index,coalesce(r.n,0) as n from items i left join roster r on r.grade=i.grade and r.school_year=i.school_year),
 totals as (select count(*) as total,count(*) filter(where not future_at_import) as recorded,count(*) filter(where future_at_import) as review,round(avg(duration_seconds) filter(where not future_at_import)) as duration,round(avg(score/nullif(max_score,0)*10) filter(where not future_at_import and score is not null and max_score>0),2) as avg_score from combined),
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
