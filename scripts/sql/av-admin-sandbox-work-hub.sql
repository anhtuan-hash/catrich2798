-- Authorized copy of the administrator's own work-hub metadata.
create or replace function private.av_admin_sandbox_work_hub()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
declare target uuid;
begin
 select g.source_id into target from private.av_admin_sandbox_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return jsonb_build_object(
 'work_hub_items',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,title,description,item_type,status,priority,visibility,'offline-demo-admin'::text as owner_id,'offline-demo-admin'::text as created_by,
 array(select case when u=target then 'offline-demo-admin' else u::text end from unnest(assignee_ids) u) as assignee_ids,
 array(select case when u=target then 'offline-demo-admin' else u::text end from unnest(watcher_ids) u) as watcher_ids,
 due_at,source_module,created_at,updated_at,submitted_at,reviewed_at,completed_at,
 coalesce((select jsonb_object_agg(k,v) from jsonb_each(case when jsonb_typeof(metadata)='object' then metadata else '{}'::jsonb end) kv(k,v)
 where k in ('ttcm','ttcm_kind','ttcm_action_required','recipient_count','schedule_event','schedule_only','schedule_start_at','schedule_end_at','schedule_location','schedule_owner_text','schedule_attendees','schedule_note','schedule_fingerprint','schedule_source_file','schedule_source_row','schedule_import_id','schedule_import_managed','schedule_import_key','schedule_imported_at','schedule_has_explicit_time','schedule_has_explicit_end_time','schedule_storage_type','schedule_requested_type')),'{}'::jsonb) as metadata,
 coalesce((select jsonb_agg(jsonb_build_object('name',f->>'name','mime',f->>'mime','size',f->'size','sandbox_metadata_only',true)) from jsonb_array_elements(case when jsonb_typeof(attachments)='array' then attachments else '[]'::jsonb end) f),'[]'::jsonb) as attachments
 from public.work_hub_items where created_by=target order by created_at desc limit 1000) t),'[]'::jsonb),
 'work_hub_comments',coalesce((select jsonb_agg(to_jsonb(t)) from (select c.id,c.item_id,case when c.author_id=target then 'offline-demo-admin' else c.author_id::text end as author_id,c.body,c.comment_type,c.created_at,c.updated_at,'[]'::jsonb as attachments from public.work_hub_comments c join public.work_hub_items i on i.id=c.item_id where i.created_by=target order by c.created_at desc limit 1000) t),'[]'::jsonb),
 'profiles',coalesce((select jsonb_agg(to_jsonb(t)) from (select case when p.id=target then 'offline-demo-admin' else p.id::text end as id,p.full_name,p.role,p.approved from public.profiles p where p.approved and (p.id=target or (p.role in ('teacher','department_head','admin') and exists(select 1 from public.work_hub_items i where i.created_by=target and (p.id=any(i.assignee_ids) or p.id=any(i.watcher_ids))))) limit 500) t),'[]'::jsonb)
 );
end $func$;
revoke all on function private.av_admin_sandbox_work_hub() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_work_hub() to authenticated;
create or replace function public.av_admin_sandbox_seed()
returns jsonb language sql stable security invoker set search_path='' as $func$
 select private.av_admin_sandbox_seed() || jsonb_build_object('presentation',private.av_admin_sandbox_presentation() || private.av_admin_sandbox_teaching() || private.av_admin_sandbox_work_hub());
$func$;
revoke all on function public.av_admin_sandbox_seed() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed() to authenticated;
