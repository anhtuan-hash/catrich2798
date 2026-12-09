-- Teaching catalogue snapshot for the designated, authorized practice account.
create or replace function private.av_admin_sandbox_teaching()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
declare target uuid;
begin
 select g.source_id into target from private.av_admin_sandbox_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return jsonb_build_object(
 'lesson_check_activities',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,title,book_key,grade,unit_no,unit_title,lesson_key,lesson_title,class_label,activity_type,focus_area,notes,source_host,embed_kind,created_at,updated_at,thumbnail_url,thumbnail_generated_at,thumbnail_source_updated_at,'offline-demo-admin'::text as created_by,true as has_access,''::text as request_status,0 as grant_count from public.lesson_check_activities where created_by=target order by updated_at desc limit 1000) t),'[]'::jsonb),
 'lesson_check_activity_content',coalesce((select jsonb_agg(jsonb_build_object('activity_id',c.activity_id,'embed_kind',a.embed_kind,'embed_code',c.embed_code,'updated_at',c.updated_at)) from public.lesson_check_activity_content c join public.lesson_check_activities a on a.id=c.activity_id where a.created_by=target and octet_length(c.embed_code)<=65536),'[]'::jsonb),
 'lesson_check_activity_attributes',coalesce((select jsonb_agg(to_jsonb(t)) from (select b.activity_id,b.difficulty,b.duration_minutes,b.delivery_mode,b.keywords,b.learning_goal,b.updated_at from public.lesson_check_activity_attributes b join public.lesson_check_activities a on a.id=b.activity_id where a.created_by=target) t),'[]'::jsonb),
 'lesson_check_workspace_state',coalesce((select jsonb_agg(jsonb_build_object('user_id','offline-demo-admin','favorites',favorites,'recent_ids',recent_ids,'collections',collections,'runner','{}'::jsonb,'updated_at',updated_at)) from public.lesson_check_workspace_state where user_id=target),'[]'::jsonb),
 'resource_items',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,title,description,category,category_id,grade,school_year,unit_name,cefr,skills,tags,source,copyright_status,visibility,allow_download,status,is_featured,'offline-demo-admin'::text as uploader_id,uploader_name,mime_type,file_name,file_size,version_number,created_at,updated_at,approved_at,views,downloads,deleted_at from public.resource_items where deleted_at is null and status='approved' and (owner_id=target or uploader_id=target or visibility='public') order by updated_at desc limit 500) t),'[]'::jsonb)
 );
end $func$;
revoke all on function private.av_admin_sandbox_teaching() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_teaching() to authenticated;
create or replace function public.av_admin_sandbox_seed()
returns jsonb language sql stable security invoker set search_path='' as $func$
 select private.av_admin_sandbox_seed() || jsonb_build_object('presentation',private.av_admin_sandbox_presentation() || private.av_admin_sandbox_teaching());
$func$;
revoke all on function public.av_admin_sandbox_seed() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed() to authenticated;
