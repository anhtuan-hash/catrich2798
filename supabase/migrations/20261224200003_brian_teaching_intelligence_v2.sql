-- Independent tables. All existing Brian data and policies stay unchanged.
create schema if not exists brian_ti_guard;
revoke all on schema brian_ti_guard from public, anon, authenticated;
grant usage on schema brian_ti_guard to authenticated;
create function brian_ti_guard.scope_for(p_actor uuid,p_class text,p_subject text)
returns text language sql stable security definer set search_path='' as $$
with actor as (
 select p.id,lower(p.role) role from public.profiles p
 where p.id=p_actor and p.approved and lower(p.role) in ('admin','department_head','teacher')
), memberships as (
 select w.owner_id, m.value member
 from public.department_team_workspaces w
 join public.profiles owner on owner.id=w.owner_id and owner.approved and lower(owner.role) in ('admin','department_head')
 cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'departments')='array' then w.payload->'departments' else '[]'::jsonb end) d
 cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value->'members')='array' then d.value->'members' else '[]'::jsonb end) m
), scoped as (
 select owner_id,member,
 exists(select 1 from jsonb_array_elements_text(case when jsonb_typeof(member->'teachingClasses')='array' then member->'teachingClasses' else '[]'::jsonb end) c where lower(btrim(c))=lower(btrim(p_class))) teaches,
 lower(btrim(coalesce(member->>'homeroomClass','')))=lower(btrim(p_class)) is_homeroom
 from memberships
)
select case
 when not exists(select 1 from actor) or nullif(btrim(p_class),'') is null then ''
 when exists(select 1 from actor where role='admin') then 'admin'
 when exists(select 1 from actor a join scoped s on s.owner_id=a.id where a.role='department_head' and s.teaches and (p_subject='' or lower(btrim(s.member->>'teachingSubject'))=lower(btrim(p_subject)))) then 'leader'
 when exists(select 1 from scoped s where s.member->>'teacherAccountId'=p_actor::text and s.is_homeroom) then 'homeroom'
 when exists(select 1 from scoped s where s.member->>'teacherAccountId'=p_actor::text and s.teaches and (p_subject='' or lower(btrim(s.member->>'teachingSubject'))=lower(btrim(p_subject)))) then 'teacher'
 else '' end
$$;
revoke all on function brian_ti_guard.scope_for(uuid,text,text) from public,anon,authenticated;
create function brian_ti_guard.is_approved() returns boolean language sql stable security definer set search_path='' as $$
 select exists(select 1 from public.profiles where id=auth.uid() and approved and lower(role) in ('admin','department_head','teacher'))
$$;
create function brian_ti_guard.can_view(p_owner uuid,p_class text,p_subject text) returns boolean language sql stable security definer set search_path='' as $$
 select brian_ti_guard.is_approved() and (p_owner=auth.uid() or brian_ti_guard.scope_for(auth.uid(),p_class,p_subject) in ('admin','leader','homeroom'))
$$;
-- A teaching record must be tied to a verified teacher/class/subject assignment. 
-- Leaders may not file actual lesson confirmations on another teacher's behalf.
create function brian_ti_guard.can_record(p_class text,p_subject text) returns boolean language sql stable security definer set search_path='' as $$
 select brian_ti_guard.is_approved() and exists (
  select 1 from public.department_team_workspaces w
  join public.profiles owner on owner.id=w.owner_id and owner.approved and lower(owner.role) in ('admin','department_head')
  cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'departments')='array' then w.payload->'departments' else '[]'::jsonb end) d
  cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value->'members')='array' then d.value->'members' else '[]'::jsonb end) m
  cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.value->'teachingClasses')='array' then m.value->'teachingClasses' else '[]'::jsonb end) c
  where m.value->>'teacherAccountId'=auth.uid()::text and lower(btrim(c))=lower(btrim(p_class))
  and lower(btrim(m.value->>'teachingSubject'))=lower(btrim(p_subject))
 )
$$;
create function brian_ti_guard.can_handover(p_recipient uuid,p_class text,p_subject text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_recipient<>auth.uid()
 and brian_ti_guard.scope_for(auth.uid(),p_class,p_subject)<>''
 and brian_ti_guard.scope_for(p_recipient,p_class,p_subject)<>''
$$;
create function brian_ti_guard.contacts(p_class text,p_subject text)
returns table(account_id uuid,display_name text,scope text) language sql stable security definer set search_path='' as $$
 select p.id,coalesce(nullif(p.full_name,''),'Tài khoản Brian'),brian_ti_guard.scope_for(p.id,p_class,p_subject)
 from public.profiles p
 where p.id<>auth.uid() and p.approved and lower(p.role) in ('teacher','department_head')
 and brian_ti_guard.can_handover(p.id,p_class,p_subject)
 order by p.full_name
$$;
revoke all on function brian_ti_guard.is_approved(),brian_ti_guard.can_view(uuid,text,text),brian_ti_guard.can_record(text,text),brian_ti_guard.can_handover(uuid,text,text),brian_ti_guard.contacts(text,text) from public,anon,authenticated;
grant execute on function brian_ti_guard.is_approved(),brian_ti_guard.can_view(uuid,text,text),brian_ti_guard.can_record(text,text),brian_ti_guard.can_handover(uuid,text,text),brian_ti_guard.contacts(text,text) to authenticated;
-- Public wrappers are invoker functions; the privileged implementation is in a private schema.
create function public.brian_ti_contacts(p_class text,p_subject text)
returns table(account_id uuid,display_name text,scope text) language sql stable security invoker set search_path='' as $$
 select * from brian_ti_guard.contacts(p_class,p_subject)
$$;
create function public.brian_ti_can_record(p_class text,p_subject text)
returns boolean language sql stable security invoker set search_path='' as $$
 select brian_ti_guard.can_record(p_class,p_subject)
$$;
revoke all on function public.brian_ti_contacts(text,text),public.brian_ti_can_record(text,text) from public,anon,authenticated;
grant execute on function public.brian_ti_contacts(text,text),public.brian_ti_can_record(text,text) to authenticated;

create table public.brian_ti_records(
 id uuid primary key default gen_random_uuid(), owner_id uuid not null default auth.uid() references public.profiles(id),
 kind text not null check(kind in ('plan','lesson')), class_name text not null check(length(btrim(class_name)) between 1 and 40),
 subject text not null check(length(btrim(subject)) between 1 and 100),
 period_date date not null, shift text, period integer, title text not null check(length(btrim(title)) between 1 and 200),
 notes text not null default '' check(length(notes)<=1000), status text not null,
 target_periods integer, plan_id uuid references public.brian_ti_records(id),
 created_at timestamptz not null default now(),
 check((kind='plan' and shift is null and period is null and target_periods is not null and target_periods between 1 and 100 and plan_id is null and status in ('planned','archived'))
 or (kind='lesson' and shift is not null and shift in ('S','C') and period is not null and period between 1 and 5 and target_periods is null and status in ('confirmed','cancelled')))
);
create unique index brian_ti_record_lesson_slot on public.brian_ti_records(owner_id,class_name,subject,period_date,shift,period) where kind='lesson';
create index brian_ti_record_class_date on public.brian_ti_records(class_name,subject,period_date);
create index brian_ti_record_owner on public.brian_ti_records(owner_id,period_date);
alter table public.brian_ti_records enable row level security;
revoke all on public.brian_ti_records from public,anon,authenticated;
grant select on public.brian_ti_records to authenticated;
grant insert(kind,class_name,subject,period_date,shift,period,title,notes,status,target_periods,plan_id) on public.brian_ti_records to authenticated;
grant update(title,notes,status,target_periods) on public.brian_ti_records to authenticated;
create policy brian_ti_records_read on public.brian_ti_records for select to authenticated using(brian_ti_guard.can_view(owner_id,class_name,subject));
create function brian_ti_guard.plan_matches(p_id uuid,p_class text,p_subject text) returns boolean language sql stable security definer set search_path='' as $$
 select p_id is null or exists(select 1 from public.brian_ti_records p where p.id=p_id and p.owner_id=auth.uid() and p.kind='plan' and p.status='planned' and p.class_name=p_class and p.subject=p_subject)
$$;
revoke all on function brian_ti_guard.plan_matches(uuid,text,text) from public,anon,authenticated;
grant execute on function brian_ti_guard.plan_matches(uuid,text,text) to authenticated;
create policy brian_ti_records_add on public.brian_ti_records for insert to authenticated with check(owner_id=auth.uid() and brian_ti_guard.can_record(class_name,subject) and brian_ti_guard.plan_matches(plan_id,class_name,subject) and (kind<>'lesson' or period_date<=(now() at time zone 'Asia/Ho_Chi_Minh')::date));
-- Own records only; scope and attribution columns cannot be updated at all.
create policy brian_ti_records_edit on public.brian_ti_records for update to authenticated using(owner_id=auth.uid() and brian_ti_guard.can_record(class_name,subject)) with check(owner_id=auth.uid() and brian_ti_guard.can_record(class_name,subject));

create table public.brian_ti_handovers(
 id uuid primary key default gen_random_uuid(), sender_id uuid not null default auth.uid() references public.profiles(id),
 recipient_id uuid not null references public.profiles(id), class_name text not null check(length(btrim(class_name)) between 1 and 40),
 subject text not null check(length(btrim(subject)) between 1 and 100), title text not null check(length(btrim(title)) between 1 and 200),
 message text not null check(length(btrim(message)) between 1 and 1000), created_at timestamptz not null default now(),
 acknowledged_at timestamptz, check(sender_id<>recipient_id)
);
create index brian_ti_handover_inbox on public.brian_ti_handovers(recipient_id,created_at desc);
create index brian_ti_handover_outbox on public.brian_ti_handovers(sender_id,created_at desc);
alter table public.brian_ti_handovers enable row level security;
revoke all on public.brian_ti_handovers from public,anon,authenticated;
grant select on public.brian_ti_handovers to authenticated;
grant insert(recipient_id,class_name,subject,title,message) on public.brian_ti_handovers to authenticated;
grant update(acknowledged_at) on public.brian_ti_handovers to authenticated;
create policy brian_ti_handover_read on public.brian_ti_handovers for select to authenticated using(brian_ti_guard.is_approved() and auth.uid() in (sender_id,recipient_id));
create policy brian_ti_handover_send on public.brian_ti_handovers for insert to authenticated with check(sender_id=auth.uid() and acknowledged_at is null and brian_ti_guard.can_handover(recipient_id,class_name,subject));
create policy brian_ti_handover_ack on public.brian_ti_handovers for update to authenticated using(recipient_id=auth.uid() and acknowledged_at is null and brian_ti_guard.is_approved()) with check(recipient_id=auth.uid() and acknowledged_at is not null and brian_ti_guard.is_approved());
