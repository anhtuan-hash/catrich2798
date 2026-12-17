-- Keep unverified imports separate from all official submission and statistics tables.
create table if not exists public.weekly_practice_csv_review_queue (
  id bigint generated always as identity primary key,
  imported_by uuid not null default auth.uid() references auth.users(id),
  source_file text not null check (char_length(source_file) between 1 and 255),
  row_number integer not null check (row_number between 2 and 200001),
  reason text not null check (char_length(reason) between 1 and 2048),
  payload jsonb not null check (jsonb_typeof(payload)='object' and octet_length(payload::text)<=65536),
  payload_hash text generated always as (md5(payload::text)) stored,
  created_at timestamptz not null default now(),
  unique (imported_by,source_file,row_number,payload_hash)
);
alter table public.weekly_practice_csv_review_queue enable row level security;
revoke all on public.weekly_practice_csv_review_queue from public,anon,authenticated;
grant select,insert on public.weekly_practice_csv_review_queue to authenticated;
grant usage,select on sequence public.weekly_practice_csv_review_queue_id_seq to authenticated;
create policy weekly_review_own_read on public.weekly_practice_csv_review_queue for select to authenticated using (imported_by=(select auth.uid()) and coalesce(public.can_publish_department(),false));
create policy weekly_review_own_insert on public.weekly_practice_csv_review_queue for insert to authenticated with check (imported_by=(select auth.uid()) and coalesce(public.can_publish_department(),false));
create or replace function public.bes_weekly_csv_queue_review_batch(p_rows jsonb) returns jsonb
language plpgsql security invoker set search_path='' as $$
declare n integer; inserted_count integer;
begin
  if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
  if jsonb_typeof(p_rows) is distinct from 'array' then raise exception 'Expected review rows'; end if;
  n:=jsonb_array_length(p_rows);
  if n not between 1 and 500 or octet_length(p_rows::text)>16000000 then raise exception 'Invalid review batch size'; end if;
  if exists(select 1 from jsonb_to_recordset(p_rows) r(source_file text,row_number integer,reason text,payload jsonb)
    where r.source_file is null or char_length(r.source_file) not between 1 and 255 or r.row_number is null or r.row_number not between 2 and 200001 or r.reason is null or char_length(r.reason) not between 1 and 2048
    or jsonb_typeof(r.payload) is distinct from 'object' or octet_length(r.payload::text)>65536
    or jsonb_typeof(r.payload->'headers') is distinct from 'array' or jsonb_typeof(r.payload->'cells') is distinct from 'array') then raise exception 'Invalid review row'; end if;
  insert into public.weekly_practice_csv_review_queue(source_file,row_number,reason,payload)
  select r.source_file,r.row_number,r.reason,r.payload from jsonb_to_recordset(p_rows) r(source_file text,row_number integer,reason text,payload jsonb)
  on conflict(imported_by,source_file,row_number,payload_hash) do nothing;
  get diagnostics inserted_count=row_count;
  return jsonb_build_object('inserted',inserted_count);
end; $$;
revoke all on function public.bes_weekly_csv_queue_review_batch(jsonb) from public,anon,authenticated;
grant execute on function public.bes_weekly_csv_queue_review_batch(jsonb) to authenticated;
