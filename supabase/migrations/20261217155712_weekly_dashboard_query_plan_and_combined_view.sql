alter function public.bes_weekly_submission_scope(uuid[],text,date,date,integer,integer) set enable_nestloop to off;
alter function public.bes_weekly_learning_analytics(text,text,integer,text,text) set enable_nestloop to off;
alter function public.bes_weekly_simulation_analytics(text,text,integer,text,text) set enable_nestloop to off;
alter policy "Publishers can read weekly practice events" on public.weekly_practice_events using ((select public.can_publish_department()));
create or replace function public.bes_weekly_dashboard_analytics(p_year text,p_term text,p_week integer default 0,p_grade text default '',p_class text default '') returns jsonb language plpgsql security invoker set search_path='' as $function$
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 return jsonb_build_object('official',public.bes_weekly_learning_analytics(p_year,p_term,p_week,p_grade,p_class),'simulation',public.bes_weekly_simulation_analytics(p_year,p_term,p_week,p_grade,p_class));
end;
$function$;
revoke all on function public.bes_weekly_dashboard_analytics(text,text,integer,text,text) from public,anon;
grant execute on function public.bes_weekly_dashboard_analytics(text,text,integer,text,text) to authenticated;