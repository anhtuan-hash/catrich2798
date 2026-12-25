create table public.observe_preview_study_spaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 study jsonb not null check (jsonb_typeof(study)='object' and octet_length(study::text)<=524288 and jsonb_typeof(study->'id')='string' and jsonb_typeof(study->'title')='string'),
 revision integer not null default 1 check (revision>0),
 updated_by uuid not null default auth.uid(),
 updated_at timestamptz not null default now(),
 check(owner_id<>recipient_id)
);
create index observe_study_owner_idx on public.observe_preview_study_spaces(owner_id);
create index observe_study_recipient_idx on public.observe_preview_study_spaces(recipient_id);
alter table public.observe_preview_study_spaces enable row level security;
revoke all on public.observe_preview_study_spaces from public, anon, authenticated;
grant select, delete on public.observe_preview_study_spaces to authenticated;
grant insert(owner_id,recipient_id,study) on public.observe_preview_study_spaces to authenticated;
grant update(study,revision) on public.observe_preview_study_spaces to authenticated;
create policy study_space_read on public.observe_preview_study_spaces for select to authenticated using (
 ((select auth.uid())=owner_id and exists(select 1 from public.observe_preview_members m where m.user_id=owner_id and m.active))
 or ((select auth.uid())=recipient_id and exists(select 1 from public.observe_preview_members m where m.user_id=owner_id and m.active))
);
create policy study_space_create on public.observe_preview_study_spaces for insert to authenticated with check(
 (select auth.uid())=owner_id and exists(select 1 from public.observe_preview_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_preview_members m where m.user_id=recipient_id and m.active)
);
create policy study_space_update on public.observe_preview_study_spaces for update to authenticated using (
 (select auth.uid()) in (owner_id,recipient_id)
 and exists(select 1 from public.observe_preview_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_preview_members m where m.user_id=recipient_id and m.active)
) with check (
 (select auth.uid()) in (owner_id,recipient_id)
 and exists(select 1 from public.observe_preview_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_preview_members m where m.user_id=recipient_id and m.active)
);
create policy study_space_revoke on public.observe_preview_study_spaces for delete to authenticated using ((select auth.uid())=owner_id);
create function observe_registration_private.study_revision_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.revision<>old.revision+1 or new.study->>'id' is distinct from old.study->>'id' then
  raise exception 'Revision conflict or immutable study ID' using errcode='40001';
 end if;
 new.updated_by=auth.uid(); new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function observe_registration_private.study_revision_guard() from public, anon, authenticated;
create trigger study_revision_guard before update on public.observe_preview_study_spaces for each row execute function observe_registration_private.study_revision_guard();
