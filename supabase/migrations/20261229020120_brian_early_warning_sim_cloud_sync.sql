-- Brian Early Warning PILOT only. Additive, isolated. No real learner tables.
begin;
create function private.bes_ew_actor_role() returns text
language sql stable security invoker set search_path = '' as $$
  select case
    when lower(trim(p.role)) in ('admin','administrator') then 'admin'
    when lower(trim(p.role)) in ('department_head','department-head','ttcm','leader','head','manager','department leader','department_leader','subject_leader','subject leader','to_truong','tổ trưởng') then 'department_head'
    when lower(trim(p.role)) in ('teacher','editor') then 'teacher'
  end
  from public.profiles p
  where p.id=(select auth.uid()) and p.approved is true
    and (lower(trim(p.role)) in ('admin','administrator')
      or coalesce(p.permissions->>'mode','all') <> 'custom'
      or (jsonb_typeof(p.permissions->'allowed')='array' and (p.permissions->'allowed') ? 'route:early-warning'))
$$;
revoke all on function private.bes_ew_actor_role() from public, anon, authenticated;
grant execute on function private.bes_ew_actor_role() to authenticated;

create function private.bes_ew_valid_date(v jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare s text;
begin
  if jsonb_typeof(v) is distinct from 'string' then return false; end if;
  s:=v#>>'{}';
  return s ~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' and s not like '0000-%' and (s::date)::text=s;
exception when others then return false;
end $$;
create function private.bes_ew_valid_text(v jsonb, max_len integer, require_nonempty boolean) returns boolean
language sql immutable security invoker set search_path='' as $$
  select coalesce(jsonb_typeof(v)='string' and length(v#>>'{}')<=max_len and (not require_nonempty or (v#>>'{}') ~ '[^[:space:]]'), false)
$$;
create function private.bes_ew_valid_payload(payload jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare k text; v jsonb; j jsonb; s text; session_n integer:=0;
begin
  if jsonb_typeof(payload) is distinct from 'object' or not (payload ?& array['reviews','plans']) or payload-array['reviews','plans'] <> '{}'::jsonb or octet_length(payload::text)>900000 then return false; end if;
  if jsonb_typeof(payload->'reviews') is distinct from 'object' or jsonb_typeof(payload->'plans') is distinct from 'object' then return false; end if;
  for k,v in select * from jsonb_each(payload->'reviews') loop
    if k !~ '^PILOT-(00[1-9]|0[1-9][0-9]|[1-3][0-9][0-9]|4[0-4][0-9]|45[0-8])$' or jsonb_typeof(v) is distinct from 'object' or v-array['decision','reason','updatedAt'] <> '{}'::jsonb then return false; end if;
    if not coalesce(v->>'decision' in ('Chưa rà soát','Xác nhận hỗ trợ','Tiếp tục theo dõi','Không xác nhận'),false) or not private.bes_ew_valid_text(v->'reason',1000,true) or not private.bes_ew_valid_text(v->'updatedAt',30,false) then return false; end if;
  end loop;
  for k,v in select * from jsonb_each(payload->'plans') loop
    if k !~ '^PILOT-(00[1-9]|0[1-9][0-9]|[1-3][0-9][0-9]|4[0-4][0-9]|45[0-8])$' or jsonb_typeof(v) is distinct from 'object' or v-array['tier','skill','objective','reviewDate','status','notes','sessions','updatedAt'] <> '{}'::jsonb then return false; end if;
    if not coalesce(v->>'tier' in ('Phổ quát','Có mục tiêu','Chuyên sâu') and v->>'skill' in ('Nghe','Nói','Đọc','Viết','Kiến thức ngôn ngữ') and v->>'status' in ('Chưa thực hiện','Đang can thiệp','Đã rà soát','Hoàn thành'),false) or not private.bes_ew_valid_text(v->'objective',1000,true) or not private.bes_ew_valid_text(v->'notes',2000,false) or not private.bes_ew_valid_text(v->'updatedAt',30,false) or not private.bes_ew_valid_date(v->'reviewDate') or jsonb_typeof(v->'sessions') is distinct from 'array' then return false; end if;
    if jsonb_array_length(v->'sessions')>300 then return false; end if;
    session_n:=session_n+jsonb_array_length(v->'sessions');
    if session_n>5000 then return false; end if;
    for j in select value from jsonb_array_elements(v->'sessions') loop
      if jsonb_typeof(j) is distinct from 'object' or j-array['date','score','note'] <> '{}'::jsonb or not private.bes_ew_valid_date(j->'date') or not private.bes_ew_valid_text(j->'note',1000,true) or not private.bes_ew_valid_text(j->'score',32,false) then return false; end if;
      s:=j->>'score';
      if s<>'' and (s !~ '^[0-9]+(\.[0-9]+)?$' or s::numeric not between 0 and 100) then return false; end if;
    end loop;
  end loop;
  return true;
exception when others then return false;
end $$;
revoke all on function private.bes_ew_valid_date(jsonb), private.bes_ew_valid_text(jsonb,integer,boolean), private.bes_ew_valid_payload(jsonb) from public, anon, authenticated;
grant execute on function private.bes_ew_valid_date(jsonb), private.bes_ew_valid_text(jsonb,integer,boolean), private.bes_ew_valid_payload(jsonb) to authenticated;

create table public.bes_early_warning_sim_workspaces (
  owner_id uuid primary key references public.profiles(id) on delete cascade,
  payload jsonb not null check (private.bes_ew_valid_payload(payload)),
  revision integer not null default 1 check (revision>0),
  updated_at timestamptz not null default now()
);
comment on table public.bes_early_warning_sim_workspaces is 'Account-owned synthetic PILOT-only review, intervention and journal. No real learner identity.';
alter table public.bes_early_warning_sim_workspaces enable row level security;
revoke all on table public.bes_early_warning_sim_workspaces from public, anon, authenticated;
grant select, insert, update on table public.bes_early_warning_sim_workspaces to authenticated;
create policy ew_sim_own_read on public.bes_early_warning_sim_workspaces for select to authenticated using (owner_id=(select auth.uid()) and (select private.bes_ew_actor_role()) in ('admin','teacher','department_head'));
create policy ew_sim_own_insert on public.bes_early_warning_sim_workspaces for insert to authenticated with check (owner_id=(select auth.uid()) and revision=1 and (select private.bes_ew_actor_role()) in ('admin','teacher','department_head'));
create policy ew_sim_own_update on public.bes_early_warning_sim_workspaces for update to authenticated using (owner_id=(select auth.uid()) and (select private.bes_ew_actor_role()) in ('admin','teacher','department_head')) with check (owner_id=(select auth.uid()) and (select private.bes_ew_actor_role()) in ('admin','teacher','department_head'));

create function private.bes_ew_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
  if TG_OP='UPDATE' then
    if new.owner_id<>old.owner_id or new.revision<>old.revision+1 then raise exception 'Invalid revision or owner' using errcode='23514'; end if;
  else
    if new.revision<>1 then raise exception 'Invalid initial revision' using errcode='23514'; end if;
  end if;
  new.updated_at:=now();
  return new;
end $$;
revoke all on function private.bes_ew_revision() from public, anon, authenticated;
create trigger ew_sim_revision before insert or update on public.bes_early_warning_sim_workspaces for each row execute function private.bes_ew_revision();

create table public.bes_early_warning_sim_summaries (
  owner_id uuid primary key references public.bes_early_warning_sim_workspaces(owner_id) on delete cascade,
  reviewed integer not null check(reviewed between 0 and 458),
  confirmed integer not null check(confirmed between 0 and 458),
  planned integer not null check(planned between 0 and 458),
  active integer not null check(active between 0 and 458),
  completed integer not null check(completed between 0 and 458),
  sessions integer not null check(sessions between 0 and 5000),
  updated_at timestamptz not null
);
comment on table public.bes_early_warning_sim_summaries is 'Privacy-minimized synthetic workspace counters; no learner IDs or notes. TTCM sees assigned teachers only; admin sees aggregate counters.';
alter table public.bes_early_warning_sim_summaries enable row level security;
revoke all on table public.bes_early_warning_sim_summaries from public, anon, authenticated;
grant select on table public.bes_early_warning_sim_summaries to authenticated;
create policy ew_sim_summary_read on public.bes_early_warning_sim_summaries for select to authenticated
using ((select private.bes_ew_actor_role())='admin'
 or (owner_id=(select auth.uid()) and (select private.bes_ew_actor_role()) in ('teacher','department_head'))
 or ((select private.bes_ew_actor_role())='department_head' and exists(
  select 1 from public.department_teacher_sync d where d.department_head_id=(select auth.uid()) and d.teacher_id=owner_id
 )));

-- The only SECURITY DEFINER code is a non-exposed trigger, not an API.
-- It cannot be executed by client roles and never returns raw payload data.
create function private.bes_ew_update_summary() returns trigger
language plpgsql security definer set search_path='' as $$
declare reviewed_n int; confirmed_n int; planned_n int; active_n int; completed_n int; sessions_n int;
begin
  if (select auth.uid()) is null or new.owner_id<>(select auth.uid()) then
    raise exception 'Actor must own the simulated workspace' using errcode='42501';
  end if;
  select count(*) filter(where value->>'decision'<>'Chưa rà soát'), count(*) filter(where value->>'decision'='Xác nhận hỗ trợ')
    into reviewed_n,confirmed_n from jsonb_each(new.payload->'reviews');
  select count(*),count(*) filter(where value->>'status'='Đang can thiệp'),count(*) filter(where value->>'status'='Hoàn thành'),coalesce(sum(jsonb_array_length(value->'sessions')),0)
    into planned_n,active_n,completed_n,sessions_n from jsonb_each(new.payload->'plans');
  insert into public.bes_early_warning_sim_summaries(owner_id,reviewed,confirmed,planned,active,completed,sessions,updated_at)
    values(new.owner_id,reviewed_n,confirmed_n,planned_n,active_n,completed_n,sessions_n,new.updated_at)
    on conflict(owner_id) do update set reviewed=excluded.reviewed,confirmed=excluded.confirmed,planned=excluded.planned,active=excluded.active,completed=excluded.completed,sessions=excluded.sessions,updated_at=excluded.updated_at;
  return new;
end $$;
revoke all on function private.bes_ew_update_summary() from public, anon, authenticated;
create trigger ew_sim_summary after insert or update on public.bes_early_warning_sim_workspaces for each row execute function private.bes_ew_update_summary();

commit;
