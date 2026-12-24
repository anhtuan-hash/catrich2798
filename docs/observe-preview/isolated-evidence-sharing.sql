-- Applied ONLY to dedicated Observe Preview. Never apply to Brian/PEK.
create table public.observe_preview_shared_reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 report jsonb not null check(jsonb_typeof(report)='object' and octet_length(report::text)<=524288),
 created_at timestamptz not null default now(), check(owner_id<>recipient_id)
);
alter table public.observe_preview_shared_reports enable row level security;
revoke all on public.observe_preview_shared_reports from anon, authenticated;
grant select,insert,delete on public.observe_preview_shared_reports to authenticated;
create index observe_preview_shared_owner_idx on public.observe_preview_shared_reports(owner_id);
create index observe_preview_shared_recipient_idx on public.observe_preview_shared_reports(recipient_id);
create policy observe_shared_read on public.observe_preview_shared_reports for select to authenticated using ((select auth.uid()) in (owner_id,recipient_id));
create policy observe_shared_create on public.observe_preview_shared_reports for insert to authenticated with check ((select auth.uid())=owner_id);
create policy observe_shared_revoke on public.observe_preview_shared_reports for delete to authenticated using ((select auth.uid())=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('observe-preview-evidence','observe-preview-evidence',false,8388608,array['image/png','image/jpeg','image/webp','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy observe_evidence_read on storage.objects for select to authenticated using (bucket_id='observe-preview-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy observe_evidence_create on storage.objects for insert to authenticated with check (bucket_id='observe-preview-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy observe_evidence_remove on storage.objects for delete to authenticated using (bucket_id='observe-preview-evidence' and (storage.foldername(name))[1]=(select auth.uid())::text);