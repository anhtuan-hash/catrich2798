CREATE OR REPLACE FUNCTION public.bes_weekly_plan_timeline(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text, p_classes text[] DEFAULT NULL::text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 STABLE
 SET search_path TO ''
AS $function$
declare result jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10|11|12)[.][0-9]+$') then raise exception 'Invalid timeline scope'; end if;
 with bounds as (select now() as stamp, date_trunc('day',now() at time zone 'Asia/Ho_Chi_Minh') at time zone 'Asia/Ho_Chi_Minh' as day_start),
 scoped as materialized (
 select a.class_code,a.submitted_at,b.stamp,b.day_start,b.day_start+interval '24 hours' as day_end
 from public.weekly_practice_excel_plans a join public.weekly_practice_items i on i.id=a.practice_id cross join bounds b
 where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and (p_week=0 or substring(i.week_key from 'W([0-9]+)$')::integer=p_week)
 and (p_grade='' or i.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_classes is null or a.class_code=any(p_classes))
 ), classes as (select class_code,count(*) filter(where submitted_at>=day_start and submitted_at<day_end) today,count(*) filter(where submitted_at>=day_start and submitted_at<=stamp) today_due,count(*) filter(where submitted_at<=stamp) due from scoped group by class_code)
 select jsonb_build_object('server_time',now(),'today',count(*) filter(where submitted_at>=day_start and submitted_at<day_end),'today_due',count(*) filter(where submitted_at>=day_start and submitted_at<=stamp),'due',count(*) filter(where submitted_at<=stamp),'total',count(*),'next_time',min(submitted_at) filter(where submitted_at>stamp),'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.class_code) from classes c),'[]'::jsonb)) into result from scoped;
 return result;
end;
$function$
;
revoke all on function public.bes_weekly_plan_timeline(text,text,integer,text,text,text[]) from public,anon;
grant execute on function public.bes_weekly_plan_timeline(text,text,integer,text,text,text[]) to authenticated;
