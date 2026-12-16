CREATE OR REPLACE FUNCTION public.bes_weekly_recorded_summary(p_grade text, p_year text, p_week text)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare base jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 base:=public.weekly_daily_admin_summary(p_grade,p_year,p_week);
 return coalesce((with archive as (
 select i.day_index,count(*) as recorded_count,count(*) filter(where a.score is not null and a.max_score>0) as scored_count,
 coalesce(sum(a.score/nullif(a.max_score,0)*10) filter(where a.score is not null and a.max_score>0),0) as points
 from public.weekly_practice_csv_imports a join public.weekly_practice_items i on i.id=a.practice_id
 where i.grade=p_grade and i.school_year=p_year and i.week_key=p_week and i.day_index is not null
 and a.submitted_at<=a.imported_at and a.submitted_at<=now()
 and not exists(select 1 from public.weekly_practice_results r where r.practice_id=a.practice_id and r.class_code=a.class_code
 and lower(btrim(r.student_name))=a.student_key and date_trunc('milliseconds',r.created_at)=date_trunc('milliseconds',a.submitted_at))
 group by i.day_index
 ) select jsonb_agg(v || jsonb_build_object(
 'direct_submitted_count',coalesce((v->>'submitted_count')::bigint,0),
 'csv_recorded_count',coalesce(a.recorded_count,0),
 'submitted_count',coalesce((v->>'submitted_count')::bigint,0)+coalesce(a.recorded_count,0),
 'scored_count',coalesce((v->>'scored_count')::bigint,0)+coalesce(a.scored_count,0),
 'average_score_10',round((coalesce((v->>'average_score_10')::numeric,0)*coalesce((v->>'scored_count')::bigint,0)+coalesce(a.points,0))/nullif(coalesce((v->>'scored_count')::bigint,0)+coalesce(a.scored_count,0),0),2)
 ) order by (v->>'day_index')::integer)
 from jsonb_array_elements(base) v left join archive a on a.day_index=(v->>'day_index')::integer),'[]'::jsonb);
end;$function$;
revoke all on function public.bes_weekly_recorded_summary(text,text,text) from public,anon;
grant execute on function public.bes_weekly_recorded_summary(text,text,text) to authenticated;
