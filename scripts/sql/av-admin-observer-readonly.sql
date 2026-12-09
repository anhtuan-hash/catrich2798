-- DEMO admin observer: staged migration. Do not apply until UI and negative
-- authorization tests pass. No changes to existing RLS, teacher or admin roles.
begin;
create table if not exists private.av_admin_observer_grants (
  observer_id uuid primary key references public.profiles(id) on delete cascade,
  source_id uuid not null references public.profiles(id) on delete cascade,
  active boolean not null default false,
  check (observer_id <> source_id)
);
alter table private.av_admin_observer_grants enable row level security;
revoke all on private.av_admin_observer_grants from public, anon, authenticated;

-- Explicit, bounded read-only RPC. No arbitrary table name, user ID or SQL
-- from the client; never impersonates the source account.
create or replace function public.av_admin_observer_read(
  p_module text, p_workspace_id text default null, p_class_name text default null
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare target uuid; result jsonb;
begin
  select g.source_id into target
  from private.av_admin_observer_grants g
  join public.profiles v on v.id = g.observer_id
  join public.profiles a on a.id = g.source_id
  where g.active and g.observer_id = auth.uid()
    and v.username = 'demo' and v.email = 'demo@accounts.brianenglish.studio'
    and v.role = 'teacher' and v.approved and v.must_change_password is false
    and a.email = 'anhtuan@pek.edu.vn' and a.approved and a.role = 'admin';
  if p_module = 'access' then
    return jsonb_build_object('allowed', target is not null);
  end if;
  if target is null then
    raise exception 'Observer access denied' using errcode = '42501';
  end if;
  if p_module = 'classes' then
    return jsonb_build_object(
      'gradebook', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select workspace_id, class_name, school_year, updated_at
        from public.bes_gradebook_workspaces w
        where w.owner_id=target and w.status='active'
        order by school_year desc,class_name,updated_at desc limit 100
      ) x),'[]'::jsonb),
      'homeroom', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select workspace_id, class_name, school_year, updated_at
        from public.bes_homeroom_workspaces w
        where w.owner_id=target and w.status='active'
        order by school_year desc,class_name,updated_at desc limit 100
      ) x),'[]'::jsonb)
    );
  elsif p_module = 'gradebook' then
    select private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'subject')
      into result from public.bes_gradebook_workspaces w
      where w.owner_id=target and w.status='active'
        and w.workspace_id=p_workspace_id and w.class_name=p_class_name
      order by w.updated_at desc limit 1;
  elsif p_module = 'homeroom' then
    select private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'homeroom')
      into result from public.bes_homeroom_workspaces w
      where w.owner_id=target and w.status='active'
        and w.workspace_id=p_workspace_id and w.class_name=p_class_name
      order by w.updated_at desc limit 1;
  else
    raise exception 'Observer module not allowed' using errcode='22023';
  end if;
  if result is null then
    raise exception 'Workspace not found or unavailable' using errcode='42501';
  end if;
  return result;
end;
$$;
revoke all on function public.av_admin_observer_read(text,text,text) from public,anon,authenticated;
grant execute on function public.av_admin_observer_read(text,text,text) to authenticated;
-- Explicitly disabled by default. A separately reviewed activation must set
-- active=true for the specific verified observer/source pair only.
insert into private.av_admin_observer_grants(observer_id,source_id,active)
select v.id,a.id,false from public.profiles v cross join public.profiles a
where v.username='demo' and v.email='demo@accounts.brianenglish.studio'
  and v.role='teacher' and v.approved
  and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved
on conflict(observer_id) do nothing;
commit;
