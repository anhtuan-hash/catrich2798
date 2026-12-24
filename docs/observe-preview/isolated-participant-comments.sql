-- Apply only to dedicated Observe Preview project; never to Brian/PEK production.
create table public.observe_preview_report_comments (
 id uuid primary key default gen_random_uuid(),
 share_id uuid not null references public.observe_preview_shared_reports(id) on delete cascade,
 author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('feedback','reflection','acknowledgment')),
 body text not null check(char_length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.observe_preview_report_comments enable row level security;
revoke all on public.observe_preview_report_comments from anon,authenticated;
grant select,insert on public.observe_preview_report_comments to authenticated;
create index observe_preview_comments_share_idx on public.observe_preview_report_comments(share_id,created_at);
create index observe_preview_comments_author_idx on public.observe_preview_report_comments(author_id);
create policy observe_comments_read on public.observe_preview_report_comments for select to authenticated using (
 exists(select 1 from public.observe_preview_shared_reports s where s.id=share_id and (select auth.uid()) in (s.owner_id,s.recipient_id))
);
create policy observe_comments_append on public.observe_preview_report_comments for insert to authenticated with check (
 (select auth.uid())=author_id and exists(select 1 from public.observe_preview_shared_reports s where s.id=share_id and
 (((select auth.uid())=s.owner_id and kind='feedback') or ((select auth.uid())=s.recipient_id and kind in ('reflection','acknowledgment'))))
);