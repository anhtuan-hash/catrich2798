-- Private per-account history, independent of existing Brian schemas.
begin;
create table if not exists public.pek_timetable_snapshots (
  id uuid primary key default gen_random_uuid(),
  owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_id text not null check (length(week_id) between 1 and 64),
  week_label text not null check (length(week_label) between 1 and 500),
  exported_at timestamptz not null,
  created_at timestamptz not null default now(),
  payload jsonb not null check (
    jsonb_typeof(payload) = 'object'
    and payload->>'schema' = 'brian.pek.timetable.v1'
    and payload->>'source' = 'https://cm.pek.edu.vn/vi/thoikhoabieu/?id=3'
    and payload->'complete' = 'true'::jsonb
    and payload->'week'->>'id' = week_id
    and payload->'week'->>'name' = week_label
    and pg_column_size(payload) < 8000000
  ),
  unique(owner_id, week_id, exported_at)
);
alter table public.pek_timetable_snapshots enable row level security;
revoke all on public.pek_timetable_snapshots from public, anon, authenticated;
grant select, insert on public.pek_timetable_snapshots to authenticated;
create policy pek_timetable_select_own on public.pek_timetable_snapshots for select to authenticated using (owner_id = (select auth.uid()));
create policy pek_timetable_insert_own on public.pek_timetable_snapshots for insert to authenticated with check (owner_id = (select auth.uid()));
create index if not exists pek_timetable_owner_history_idx on public.pek_timetable_snapshots(owner_id, exported_at desc);
commit;
