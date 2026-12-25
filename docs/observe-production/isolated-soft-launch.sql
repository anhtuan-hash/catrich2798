-- Applied ONLY to the dedicated Observe Preview project. Do not apply to Brian or PEK production.
create table public.observe_prod_snapshots (
 owner_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 2097152),
 revision bigint not null default 1 check (revision > 0),
 updated_at timestamptz not null default now()
);
alter table public.observe_prod_snapshots enable row level security;
revoke all on table public.observe_prod_snapshots from anon, authenticated;
grant select, insert, update on table public.observe_prod_snapshots to authenticated;
create policy observe_owner_select on public.observe_prod_snapshots for select to authenticated using ((select auth.uid()) = owner_id);
create policy observe_owner_insert on public.observe_prod_snapshots for insert to authenticated with check ((select auth.uid()) = owner_id);
create policy observe_owner_update on public.observe_prod_snapshots for update to authenticated using ((select auth.uid()) = owner_id) with check ((select auth.uid()) = owner_id);
create function public.observe_prod_revision() returns trigger language plpgsql security invoker set search_path = '' as $$
begin
 if new.owner_id <> old.owner_id or new.revision <> old.revision+1 then raise exception 'invalid snapshot revision'; end if;
 new.updated_at=now();
 return new;
end;
$$;
revoke all on function public.observe_prod_revision() from public, anon, authenticated;
create trigger observe_prod_revision_check before update on public.observe_prod_snapshots for each row execute function public.observe_prod_revision();

-- Applied ONLY to dedicated Observe Preview. Never apply to Brian/PEK.
create table public.observe_prod_shared_reports (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 report jsonb not null check(jsonb_typeof(report)='object' and octet_length(report::text)<=524288),
 created_at timestamptz not null default now(), check(owner_id<>recipient_id)
);
alter table public.observe_prod_shared_reports enable row level security;
revoke all on public.observe_prod_shared_reports from anon, authenticated;
grant select,insert,delete on public.observe_prod_shared_reports to authenticated;
create index observe_prod_shared_owner_idx on public.observe_prod_shared_reports(owner_id);
create index observe_prod_shared_recipient_idx on public.observe_prod_shared_reports(recipient_id);
create policy observe_shared_read on public.observe_prod_shared_reports for select to authenticated using ((select auth.uid()) in (owner_id,recipient_id));
create policy observe_shared_create on public.observe_prod_shared_reports for insert to authenticated with check ((select auth.uid())=owner_id);
create policy observe_shared_revoke on public.observe_prod_shared_reports for delete to authenticated using ((select auth.uid())=owner_id);
insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values ('observe-prod-evidence','observe-prod-evidence',false,8388608,array['image/png','image/jpeg','image/webp','application/pdf','application/vnd.openxmlformats-officedocument.wordprocessingml.document']);
create policy observe_prod_evidence_read on storage.objects for select to authenticated using (bucket_id='observe-prod-evidence' and (select auth.uid())='35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy observe_prod_evidence_create on storage.objects for insert to authenticated with check (bucket_id='observe-prod-evidence' and (select auth.uid())='35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);
create policy observe_prod_evidence_remove on storage.objects for delete to authenticated using (bucket_id='observe-prod-evidence' and (select auth.uid())='35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid and (storage.foldername(name))[1]=(select auth.uid())::text);

-- Apply only to dedicated Observe Preview project; never to Brian/PEK production.
create table public.observe_prod_report_comments (
 id uuid primary key default gen_random_uuid(),
 share_id uuid not null references public.observe_prod_shared_reports(id) on delete cascade,
 author_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
 kind text not null check(kind in ('feedback','reflection','acknowledgment')),
 body text not null check(char_length(btrim(body)) between 1 and 4000),
 created_at timestamptz not null default now()
);
alter table public.observe_prod_report_comments enable row level security;
revoke all on public.observe_prod_report_comments from anon,authenticated;
grant select,insert on public.observe_prod_report_comments to authenticated;
create index observe_prod_comments_share_idx on public.observe_prod_report_comments(share_id,created_at);
create index observe_prod_comments_author_idx on public.observe_prod_report_comments(author_id);
create policy observe_comments_read on public.observe_prod_report_comments for select to authenticated using (
 exists(select 1 from public.observe_prod_shared_reports s where s.id=share_id and (select auth.uid()) in (s.owner_id,s.recipient_id))
);
create policy observe_comments_append on public.observe_prod_report_comments for insert to authenticated with check (
 (select auth.uid())=author_id and exists(select 1 from public.observe_prod_shared_reports s where s.id=share_id and
 (((select auth.uid())=s.owner_id and kind='feedback') or ((select auth.uid())=s.recipient_id and kind in ('reflection','acknowledgment'))))
);

-- Observe isolated preview ONLY. No changes to Brian/PEK production or existing snapshot tables.
create schema if not exists observe_prod_registration_private;
revoke all on schema observe_prod_registration_private from public, anon, authenticated;
grant usage on schema observe_prod_registration_private to authenticated;
create table public.observe_prod_members (
 user_id uuid primary key references auth.users(id) on delete cascade,
 department text not null check(char_length(department) between 1 and 80),
 display_name text not null check(char_length(trim(display_name)) between 1 and 120),
 member_role text not null check(member_role in ('teacher','leader')),
 active boolean not null default true
);
create index observe_prod_members_department_idx on public.observe_prod_members(department) where active;
alter table public.observe_prod_members enable row level security;
revoke all on public.observe_prod_members from public, anon, authenticated;
grant select on public.observe_prod_members to authenticated;
-- Only these private, parameterless helpers read the caller's membership. No client writes or self-promotion.
create function observe_prod_registration_private.department() returns text
 language sql stable security definer set search_path='' as $$
 select m.department from public.observe_prod_members m where m.user_id=(select auth.uid()) and m.active
 $$;
create function observe_prod_registration_private.leader() returns boolean
 language sql stable security definer set search_path='' as $$
 select coalesce((select m.member_role='leader' from public.observe_prod_members m where m.user_id=(select auth.uid()) and m.active),false)
 $$;
revoke all on function observe_prod_registration_private.department(),observe_prod_registration_private.leader() from public,anon,authenticated;
grant execute on function observe_prod_registration_private.department(),observe_prod_registration_private.leader() to authenticated;
create policy observe_members_read on public.observe_prod_members for select to authenticated using(active and department=(select observe_prod_registration_private.department()));

create table public.observe_prod_registrations (
 id uuid primary key default gen_random_uuid(),
 department text not null check(char_length(department) between 1 and 80),
 owner_id uuid not null references public.observe_prod_members(user_id) on delete cascade,
 title text not null check(char_length(trim(title)) between 1 and 200),
 class_name text not null check(char_length(trim(class_name)) between 1 and 40),
 lesson_date date not null,
 shift text not null check(shift in ('morning','afternoon')),
 period int not null check(period between 1 and 12),
 purpose text not null check(char_length(trim(purpose)) between 1 and 2000),
 status text not null default 'pending' check(status in ('pending','approved','needs_changes','rejected','cancelled')),
 review_note text not null default '' check(char_length(review_note)<=2000),
 reviewed_by uuid references public.observe_prod_members(user_id) on delete set null,
 reviewed_at timestamptz,
 approved_at timestamptz,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index observe_prod_registration_dept_date_idx on public.observe_prod_registrations(department,lesson_date);
create index observe_prod_registration_owner_idx on public.observe_prod_registrations(owner_id);
create index observe_prod_registration_reviewer_idx on public.observe_prod_registrations(reviewed_by);
create unique index observe_prod_registration_slot_idx on public.observe_prod_registrations(owner_id,lesson_date,shift,period) where status in ('pending','approved');
alter table public.observe_prod_registrations enable row level security;
revoke all on public.observe_prod_registrations from public,anon,authenticated;
grant select,insert,update on public.observe_prod_registrations to authenticated;
create policy observe_registration_read on public.observe_prod_registrations for select to authenticated using(department=(select observe_prod_registration_private.department()) and (status='approved' or (status='cancelled' and approved_at is not null) or owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader())));
create policy observe_registration_insert on public.observe_prod_registrations for insert to authenticated with check(department=(select observe_prod_registration_private.department()) and owner_id=(select auth.uid()) and status='pending');
create policy observe_registration_update on public.observe_prod_registrations for update to authenticated using(department=(select observe_prod_registration_private.department()) and (owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader()))) with check(department=(select observe_prod_registration_private.department()) and (owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader())));
create function observe_prod_registration_private.guard_registration() returns trigger
 language plpgsql security invoker set search_path='' as $$
 declare caller uuid:=auth.uid(); isleader boolean:=observe_prod_registration_private.leader(); content_changed boolean;
 begin
 if caller is null or observe_prod_registration_private.department() is distinct from new.department then raise exception 'Không có quyền trong tổ chuyên môn.' using errcode='42501'; end if;
 if tg_op='INSERT' then
  if new.owner_id<>caller or new.status<>'pending' or new.review_note<>'' or new.reviewed_by is not null or new.reviewed_at is not null or new.approved_at is not null then raise exception 'Chỉ được gửi đăng ký chờ duyệt của chính mình.' using errcode='42501'; end if;
  new.created_at=now();new.updated_at=now();return new;
 end if;
 if new.id<>old.id or new.owner_id<>old.owner_id or new.department<>old.department or new.created_at<>old.created_at or new.reviewed_by is distinct from old.reviewed_by or new.reviewed_at is distinct from old.reviewed_at or new.approved_at is distinct from old.approved_at then raise exception 'Không được thay đổi định danh hoặc lịch sử phê duyệt.' using errcode='42501'; end if;
 content_changed:=row(new.title,new.class_name,new.lesson_date,new.shift,new.period,new.purpose) is distinct from row(old.title,old.class_name,old.lesson_date,old.shift,old.period,old.purpose);
 if isleader then
  if new.status=old.status then
   if old.status not in ('pending','needs_changes','approved') or new.review_note is distinct from old.review_note then raise exception 'Trạng thái hồ sơ đã khóa.' using errcode='42501'; end if;
  elsif old.status='pending' and new.status in ('approved','needs_changes','rejected') then
   if content_changed or (new.status in ('needs_changes','rejected') and trim(new.review_note)='') then raise exception 'Chỉ duyệt trạng thái; yêu cầu sửa hoặc từ chối phải có lý do.' using errcode='42501';end if;
   new.reviewed_by=caller;new.reviewed_at=now();if new.status='approved' then new.approved_at=now();end if;
  elsif old.status in ('pending','needs_changes','approved') and new.status='cancelled' then
   if content_changed or new.review_note is distinct from old.review_note then raise exception 'Hủy không được thay nội dung.' using errcode='42501';end if;
  elsif old.owner_id=caller and old.status='needs_changes' and new.status='pending' then
   if new.review_note is distinct from old.review_note then raise exception 'Không được sửa nhận xét của tổ trưởng.' using errcode='42501';end if;
   new.review_note='';new.reviewed_by=null;new.reviewed_at=null;
  else raise exception 'Chuyển trạng thái không hợp lệ.' using errcode='42501';end if;
 else
  if old.owner_id<>caller or new.review_note is distinct from old.review_note then raise exception 'Chỉ được sửa đăng ký của mình.' using errcode='42501';end if;
  if old.status in ('pending','needs_changes') and new.status='pending' then
   if old.status='needs_changes' then new.review_note='';new.reviewed_by=null;new.reviewed_at=null;end if;
  elsif old.status in ('pending','needs_changes','approved') and new.status='cancelled' and not content_changed then null;
  else raise exception 'Chỉ tổ trưởng được duyệt hoặc thay đổi lịch đã duyệt.' using errcode='42501';end if;
 end if;
 new.updated_at=now();return new;
 end $$;
revoke all on function observe_prod_registration_private.guard_registration() from public,anon,authenticated;
create trigger observe_registration_guard before insert or update on public.observe_prod_registrations for each row execute function observe_prod_registration_private.guard_registration();

create table public.observe_prod_attendance (
 registration_id uuid not null references public.observe_prod_registrations(id) on delete cascade,
 participant_id uuid not null references public.observe_prod_members(user_id) on delete cascade,
 kind text not null check(kind in ('self','invite','assigned')),
 status text not null check(status in ('invited','confirmed','declined','withdrawn')),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 primary key(registration_id,participant_id)
);
create index observe_prod_attendance_user_idx on public.observe_prod_attendance(participant_id);
alter table public.observe_prod_attendance enable row level security;
revoke all on public.observe_prod_attendance from public,anon,authenticated;
grant select,insert,update on public.observe_prod_attendance to authenticated;
create policy observe_attendance_read on public.observe_prod_attendance for select to authenticated using(exists(select 1 from public.observe_prod_registrations r where r.id=registration_id and r.department=(select observe_prod_registration_private.department()) and (participant_id=(select auth.uid()) or r.owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader()))));
create policy observe_attendance_insert on public.observe_prod_attendance for insert to authenticated with check(exists(select 1 from public.observe_prod_registrations r where r.id=registration_id and r.status='approved' and r.department=(select observe_prod_registration_private.department()) and (participant_id=(select auth.uid()) or r.owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader()))));
create policy observe_attendance_update on public.observe_prod_attendance for update to authenticated using(exists(select 1 from public.observe_prod_registrations r where r.id=registration_id and r.status='approved' and r.department=(select observe_prod_registration_private.department()) and (participant_id=(select auth.uid()) or r.owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader())))) with check(exists(select 1 from public.observe_prod_registrations r where r.id=registration_id and r.status='approved' and r.department=(select observe_prod_registration_private.department()) and (participant_id=(select auth.uid()) or r.owner_id=(select auth.uid()) or (select observe_prod_registration_private.leader()))));
create function observe_prod_registration_private.guard_attendance() returns trigger
 language plpgsql security invoker set search_path='' as $$
 declare caller uuid:=auth.uid(); r public.observe_prod_registrations%rowtype; isleader boolean:=observe_prod_registration_private.leader();
 begin
 select * into r from public.observe_prod_registrations where id=new.registration_id;
 if caller is null or r.id is null or r.status<>'approved' or r.department is distinct from observe_prod_registration_private.department() or new.participant_id=r.owner_id or not exists(select 1 from public.observe_prod_members m where m.user_id=new.participant_id and m.department=r.department and m.active) then raise exception 'Tiết chưa được duyệt hoặc người tham dự không hợp lệ.' using errcode='42501';end if;
 if tg_op='UPDATE' then
  if new.registration_id<>old.registration_id or new.participant_id<>old.participant_id or new.created_at<>old.created_at then raise exception 'Không thể chuyển đăng ký tham dự sang người khác.' using errcode='42501';end if;
  if new.kind=old.kind and new.participant_id=caller and ((old.status='invited' and new.status in ('confirmed','declined')) or (old.status='confirmed' and new.status='withdrawn') or (old.kind='self' and old.status='withdrawn' and new.status='confirmed')) then new.updated_at=now();return new;end if;
  if new.kind=old.kind and (isleader or r.owner_id=caller) and old.status in ('invited','confirmed') and new.status='withdrawn' then new.updated_at=now();return new;end if;
  if old.status not in ('declined','withdrawn') then raise exception 'Đăng ký tham dự đang có hiệu lực.' using errcode='42501';end if;
 end if;
 if not ((new.participant_id=caller and new.kind='self' and new.status='confirmed') or (r.owner_id=caller and new.kind='invite' and new.status='invited') or (isleader and new.kind='assigned' and new.status='confirmed')) then raise exception 'Không có quyền đăng ký, mời hoặc phân công người này.' using errcode='42501';end if;
 if tg_op='INSERT' then new.created_at=now();end if;
 new.updated_at=now();return new;
 end $$;
revoke all on function observe_prod_registration_private.guard_attendance() from public,anon,authenticated;
create trigger observe_attendance_guard before insert or update on public.observe_prod_attendance for each row execute function observe_prod_registration_private.guard_attendance();


create table public.observe_prod_study_spaces (
 id uuid primary key default gen_random_uuid(),
 owner_id uuid not null references auth.users(id) on delete cascade,
 recipient_id uuid not null references auth.users(id) on delete cascade,
 study jsonb not null check (jsonb_typeof(study)='object' and octet_length(study::text)<=524288 and jsonb_typeof(study->'id')='string' and jsonb_typeof(study->'title')='string'),
 revision integer not null default 1 check (revision>0),
 updated_by uuid not null default auth.uid(),
 updated_at timestamptz not null default now(),
 check(owner_id<>recipient_id)
);
create index observe_prod_study_owner_idx on public.observe_prod_study_spaces(owner_id);
create index observe_prod_study_recipient_idx on public.observe_prod_study_spaces(recipient_id);
alter table public.observe_prod_study_spaces enable row level security;
revoke all on public.observe_prod_study_spaces from public, anon, authenticated;
grant select, delete on public.observe_prod_study_spaces to authenticated;
grant insert(owner_id,recipient_id,study) on public.observe_prod_study_spaces to authenticated;
grant update(study,revision) on public.observe_prod_study_spaces to authenticated;
create policy study_space_read on public.observe_prod_study_spaces for select to authenticated using (
 ((select auth.uid())=owner_id and exists(select 1 from public.observe_prod_members m where m.user_id=owner_id and m.active))
 or ((select auth.uid())=recipient_id and exists(select 1 from public.observe_prod_members m where m.user_id=owner_id and m.active))
);
create policy study_space_create on public.observe_prod_study_spaces for insert to authenticated with check(
 (select auth.uid())=owner_id and exists(select 1 from public.observe_prod_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_prod_members m where m.user_id=recipient_id and m.active)
);
create policy study_space_update on public.observe_prod_study_spaces for update to authenticated using (
 (select auth.uid()) in (owner_id,recipient_id)
 and exists(select 1 from public.observe_prod_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_prod_members m where m.user_id=recipient_id and m.active)
) with check (
 (select auth.uid()) in (owner_id,recipient_id)
 and exists(select 1 from public.observe_prod_members m where m.user_id=owner_id and m.active)
 and exists(select 1 from public.observe_prod_members m where m.user_id=recipient_id and m.active)
);
create policy study_space_revoke on public.observe_prod_study_spaces for delete to authenticated using ((select auth.uid())=owner_id);
create function observe_prod_registration_private.study_revision_guard() returns trigger language plpgsql set search_path='' as $$
begin
 if new.revision<>old.revision+1 or new.study->>'id' is distinct from old.study->>'id' then
  raise exception 'Revision conflict or immutable study ID' using errcode='40001';
 end if;
 new.updated_by=auth.uid(); new.updated_at=clock_timestamp();
 return new;
end $$;
revoke all on function observe_prod_registration_private.study_revision_guard() from public, anon, authenticated;
create trigger study_revision_guard before update on public.observe_prod_study_spaces for each row execute function observe_prod_registration_private.study_revision_guard();

create policy observe_soft_launch_only on public.observe_prod_snapshots as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_members as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_registrations as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_attendance as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_shared_reports as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_report_comments as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
create policy observe_soft_launch_only on public.observe_prod_study_spaces as restrictive for all to authenticated using ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid) with check ((select auth.uid()) = '35085699-8cc0-4e2e-a24a-2d65c8fc2413'::uuid);
