-- Authorized presentation-only snapshot. No arbitrary table names, credentials, or live writes.
create or replace function private.av_admin_sandbox_presentation()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
begin
 if not exists(select 1 from private.av_admin_sandbox_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin') then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return jsonb_build_object(
 'brian_global_font_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,font_preset,custom_font_name,custom_font_url,custom_font_path,custom_font_format,custom_font_size,region_fonts,updated_at from public.brian_global_font_settings limit 100) t),'[]'::jsonb),
 'brian_global_motion_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,preset,config,version,updated_at from public.brian_global_motion_settings limit 100) t),'[]'::jsonb),
 'brian_global_display_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,show_subtitles,show_action_dock,show_newswire,updated_at from public.brian_global_display_settings limit 100) t),'[]'::jsonb),
 'bes_navigation_theme_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,halloween_enabled,halloween_footer_enabled,halloween_home_enabled,november_home_enabled,november_avatar_url,dashboard_scrapbook_enabled,apps_scrapbook_enabled,attendance_scrapbook_enabled,gradebook_scrapbook_enabled,ttcm_scrapbook_enabled,assessment_scrapbook_enabled,login_scrapbook_enabled,christmas_mode,updated_at from public.bes_navigation_theme_settings limit 100) t),'[]'::jsonb),
 'bes_launcher_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,config,updated_at from public.bes_launcher_settings limit 100) t),'[]'::jsonb),
 'app_visibility_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select app_id,app_kind,slug,route,title,title_vi,is_hidden,hidden_roles,updated_at from public.app_visibility_settings limit 500) t),'[]'::jsonb),
 'vietnam_atmosphere_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select workspace_key,enabled,show_built_ins,opacity,speed,density,images,updated_at from public.vietnam_atmosphere_settings limit 100) t),'[]'::jsonb),
 'dashboard_hero_public',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,published_config,updated_at from public.dashboard_hero_public limit 100) t),'[]'::jsonb),
 'gradebook_hero_public',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,published_config,updated_at from public.gradebook_hero_public limit 100) t),'[]'::jsonb),
 'homeroom_hero_public',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,published_config,updated_at from public.homeroom_hero_public limit 100) t),'[]'::jsonb),
 'lesson_check_hero_public',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,published_config,updated_at from public.lesson_check_hero_public limit 100) t),'[]'::jsonb),
 'homepage_hero_public',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,published_config,published_at,updated_at from public.homepage_hero_public limit 100) t),'[]'::jsonb)
 );
end $func$;
revoke all on function private.av_admin_sandbox_presentation() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_presentation() to authenticated;
create or replace function public.av_admin_sandbox_seed()
returns jsonb language sql stable security invoker set search_path='' as $func$
 select private.av_admin_sandbox_seed() || jsonb_build_object('presentation',private.av_admin_sandbox_presentation());
$func$;
revoke all on function public.av_admin_sandbox_seed() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed() to authenticated;
