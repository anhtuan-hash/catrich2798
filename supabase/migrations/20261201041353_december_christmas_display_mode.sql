alter table public.bes_navigation_theme_settings
  add column christmas_mode text not null default 'auto'
  check (christmas_mode in ('auto', 'on', 'off'));

-- All existing theme switches keep their original write paths.
grant update (christmas_mode) on public.bes_navigation_theme_settings to authenticated;

create policy "Approved administrators set Christmas mode"
  on public.bes_navigation_theme_settings for update to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.approved is true
      and lower(p.role) in ('admin', 'administrator')
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = (select auth.uid()) and p.approved is true
      and lower(p.role) in ('admin', 'administrator')
  ));

create function private.stamp_brian_christmas_mode()
returns trigger language plpgsql security invoker set search_path = '' as $$
begin
  new.updated_at := clock_timestamp();
  new.updated_by := (select auth.uid());
  return new;
end;
$$;
revoke all on function private.stamp_brian_christmas_mode() from public, anon, authenticated;

create trigger stamp_brian_christmas_mode before update of christmas_mode
  on public.bes_navigation_theme_settings for each row
  when (old.christmas_mode is distinct from new.christmas_mode)
  execute function private.stamp_brian_christmas_mode();
