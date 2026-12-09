begin;
-- Owned, non-system work only. No general admin impersonation or raw metadata.
create or replace function private.av_demo_native_dashboard()
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare subject_id uuid;
begin
 if public.av_admin_observer_read('access')->>'allowed' is distinct from 'true' then
   raise exception 'Observer access denied' using errcode='42501';
 end if;
 select g.source_id into subject_id from private.av_admin_observer_grants g
 join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.observer_id=auth.uid() and g.active and v.username='demo'
 and v.email='demo@accounts.brianenglish.studio' and v.role='teacher' and v.approved
 and v.must_change_password is false and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved;
 if subject_id is null then raise exception 'Observer access denied' using errcode='42501';end if;
 return coalesce((select jsonb_agg(to_jsonb(x)) from (
 select id,title,description,item_type,status,priority,visibility,due_at,updated_at,source_module,
 jsonb_strip_nulls(jsonb_build_object('schedule_event',metadata->'schedule_event','schedule_start_at',metadata->'schedule_start_at',
 'schedule_owner_text',metadata->'schedule_owner_text','schedule_notify_all',metadata->'schedule_notify_all',
 'assignment_scope',metadata->'assignment_scope')) as metadata
 from public.work_hub_items
 where owner_id=subject_id and coalesce(source_module,'')<>'english-hub-ai-websites'
 and coalesce(metadata->>'hidden_from_work_hub','false')<>'true'
 order by updated_at desc,id limit 500
 ) x),'[]'::jsonb);
end;
$fn$;
revoke all on function private.av_demo_native_dashboard() from public,anon,authenticated;
grant execute on function private.av_demo_native_dashboard() to authenticated;
create or replace function public.av_demo_native_dashboard()
returns jsonb language sql stable security invoker set search_path='' as $wrap$
select private.av_demo_native_dashboard();
$wrap$;
revoke all on function public.av_demo_native_dashboard() from public,anon,authenticated;
grant execute on function public.av_demo_native_dashboard() to authenticated;
commit;
