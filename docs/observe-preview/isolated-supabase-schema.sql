-- Applied ONLY to the dedicated Observe Preview project. Do not apply to Brian or PEK production.
create table public.observe_preview_snapshots (
 owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2097152),
 revision bigint not null default 1 check (revision > 0),
 updated_at timestamptz not null default now()
);
alter table public.observe_preview_snapshots enable row level security;
revoke all on table public.observe_preview_snapshots from anon, authenticated;
grant select, insert, update on table public.observe_preview_snapshots to authenticated;
create policy observe_owner_select on public.observe_preview_snapshots for select to authenticated using ((select auth.uid()) = owner_id);
create policy observe_owner_insert on public.observe_preview_snapshots for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy observe_owner_update on public.observe_preview_snapshots for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create function public.observe_preview_revision() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if new.owner_id <> old.owner_id or new.revision <> old.revision+1 then raise exception 'invalid snapshot revision'; end if;
 new.updated_at=now();
 return new;
end;
$$;
revoke all on function public.observe_preview_revision() from public, anon, authenticated;
create trigger observe_preview_revision_check before update on public.observe_preview_snapshots for each row execute function public.observe_preview_revision();