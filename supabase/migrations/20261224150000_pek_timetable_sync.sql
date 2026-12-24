-- New isolated timetable data, never alters existing gradebook or work items.
begin;
create table if not exists public.brian_pek_timetable_snapshots (
  source_version text not null,
  revision_hash text not null check (revision_hash ~ '^[a-f0-9]{64}$'),
  effective_date date not null,
  source_name text not null,
  payload jsonb not null,
  first_seen_at timestamptz not null default now(),
  observed_at timestamptz not null default now(),
  primary key (source_version, revision_hash)
);
create index if not exists brian_pek_timetable_active_idx on public.brian_pek_timetable_snapshots(effective_date desc, observed_at desc);
alter table public.brian_pek_timetable_snapshots enable row level security;
revoke all on public.brian_pek_timetable_snapshots from public, anon, authenticated;
grant select,insert,update on public.brian_pek_timetable_snapshots to service_role;

create table if not exists public.brian_pek_timetable_sync_state (
  id integer primary key check(id=1),
  lease_token uuid,
  lease_until timestamptz,
  last_success_at timestamptz,
  last_error_at timestamptz
);
insert into public.brian_pek_timetable_sync_state(id) values(1) on conflict do nothing;
alter table public.brian_pek_timetable_sync_state enable row level security;
revoke all on public.brian_pek_timetable_sync_state from public, anon, authenticated;
grant select,update on public.brian_pek_timetable_sync_state to service_role;
create or replace function public.brian_pek_timetable_acquire(p_token uuid)
returns boolean language sql security invoker set search_path=public as $$
  with updated as (
    update public.brian_pek_timetable_sync_state
      set lease_token=p_token, lease_until=now()+interval '10 minutes'
    where id=1 and (lease_until is null or lease_until<now())
    returning id
  ) select exists(select 1 from updated)
$$;
revoke all on function public.brian_pek_timetable_acquire(uuid) from public, anon, authenticated;
grant execute on function public.brian_pek_timetable_acquire(uuid) to service_role;
commit;
