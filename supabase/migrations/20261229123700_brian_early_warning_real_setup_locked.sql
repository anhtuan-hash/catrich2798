-- Additive only. Config is metadata, not learner data. Real records remain inaccessible even to API service_role.
-- Depends on the deployed simulation role helper private.bes_ew_actor_role().
begin;

create function private.bes_ew_real_valid_counts(x jsonb) returns boolean
language plpgsql immutable security invoker set search_path='' as $$
declare k text; v jsonb; n numeric;
begin
 if jsonb_typeof(x) is distinct from 'object' then return false; end if;
 for k,v in select * from jsonb_each(x) loop
  if k !~ '^(10\.([1-9]|1[0-2])|11\.[1-6])$' or jsonb_typeof(v) is distinct from 'number' then return false; end if;
  n:=(v#>>'{}')::numeric;
  if n<0 or n>1000 or trunc(n)<>n then return false; end if;
 end loop;
 return true;
exception when others then return false;
end $$;
revoke all on function private.bes_ew_real_valid_counts(jsonb) from public,anon,authenticated;
grant execute on function private.bes_ew_real_valid_counts(jsonb) to authenticated;

create table public.bes_early_warning_real_setup(
 id smallint primary key check(id=1),
 mode text not null default 'PREPARATION_LOCKED' check(mode='PREPARATION_LOCKED'),
 t0_date date check(t0_date between date '2020-01-01' and date '2100-12-31'),
 approved_headcounts jsonb not null default '{}'::jsonb check(private.bes_ew_real_valid_counts(approved_headcounts)),
 revision integer not null default 1 check(revision>=1),
 updated_at timestamptz not null default now()
);
comment on table public.bes_early_warning_real_setup is 'Preparation metadata ONLY; no learner IDs or scores. Cannot activate real data here.';
alter table public.bes_early_warning_real_setup enable row level security;
revoke all on public.bes_early_warning_real_setup from public,anon,authenticated,service_role;
grant select on public.bes_early_warning_real_setup to authenticated;
grant update(t0_date,approved_headcounts,revision) on public.bes_early_warning_real_setup to authenticated;
create policy ew_real_setup_staff_read on public.bes_early_warning_real_setup for select to authenticated
 using ((select private.bes_ew_actor_role()) in ('teacher','department_head','admin'));
create policy ew_real_setup_admin_update on public.bes_early_warning_real_setup for update to authenticated
 using ((select private.bes_ew_actor_role())='admin')
 with check ((select private.bes_ew_actor_role())='admin');
create function private.bes_ew_real_setup_revision() returns trigger
language plpgsql security invoker set search_path='' as $$
begin
 if new.id<>old.id or new.mode<>old.mode or new.revision<>old.revision+1 then
  raise exception 'Invalid setup revision or locked field' using errcode='23514';
 end if;
 new.updated_at:=now();return new;
end $$;
revoke all on function private.bes_ew_real_setup_revision() from public,anon,authenticated;
create trigger ew_real_setup_revision before update on public.bes_early_warning_real_setup for each row execute function private.bes_ew_real_setup_revision();
insert into public.bes_early_warning_real_setup(id) values(1);

-- Unexposed schema. No grants, no policies, no rows. Neither the frontend nor a service API
-- may write records until a future reviewed, tested activation migration explicitly changes this.
create schema brian_ew_real;
comment on schema brian_ew_real is 'LOCKED real-pilot structures, data collection prohibited until separate signed scope and UAT.';
revoke all on schema brian_ew_real from public,anon,authenticated,service_role;
create domain brian_ew_real.score as numeric(5,2) check(value between 0 and 100);
create table brian_ew_real.class_scope(
 class_code text primary key check(class_code ~ '^(10\.([1-9]|1[0-2])|11\.[1-6])$'),
 approved_headcount integer check(approved_headcount between 0 and 1000)
);
create table brian_ew_real.class_access(
 class_code text not null references brian_ew_real.class_scope(class_code),
 staff_id uuid not null references public.profiles(id),
 access_role text not null check(access_role in ('teacher','reviewer')),
 primary key(class_code,staff_id)
);
create table brian_ew_real.cases(
 case_code text primary key check(case_code ~ '^REAL-[A-Z0-9]{12,24}$'),
 class_code text not null references brian_ew_real.class_scope(class_code),
 t1 brian_ew_real.score,t2 brian_ew_real.score,t3 brian_ew_real.score,
 completion brian_ew_real.score,attendance brian_ew_real.score,participation brian_ew_real.score,
 created_at timestamptz not null default now(),baseline_locked_at timestamptz
);
create index ew_real_case_class on brian_ew_real.cases(class_code);
create table brian_ew_real.measurements(
 case_code text not null references brian_ew_real.cases(case_code),
 week smallint not null check(week in (0,2,4,6,8)),
 listening brian_ew_real.score,speaking brian_ew_real.score,reading brian_ew_real.score,
 writing brian_ew_real.score,language brian_ew_real.score,
 measured_at date not null,form_code text check(form_code in ('10A','10B','11A','11B')),
 primary key(case_code,week)
);
create table brian_ew_real.reviews(
 case_code text primary key references brian_ew_real.cases(case_code),
 reviewer_id uuid not null references public.profiles(id),
 decision text not null check(decision in ('confirm','monitor','not_confirm')),
 school_days integer check(school_days between 0 and 365),
 reviewed_at timestamptz not null default now()
);
create table brian_ew_real.plans(
 case_code text primary key references brian_ew_real.cases(case_code),
 tier smallint not null check(tier in(1,2,3)),
 skill text not null check(skill in('listening','speaking','reading','writing','language')),
 goal_score brian_ew_real.score not null,review_date date not null,
 planned_sessions integer check(planned_sessions between 0 and 1000)
);
create table brian_ew_real.sessions(
 session_id bigint generated always as identity primary key,
 case_code text not null references brian_ew_real.plans(case_code),
 session_date date not null,minutes smallint check(minutes between 0 and 240),
 attended boolean not null,score brian_ew_real.score
);
create index ew_real_sessions_case on brian_ew_real.sessions(case_code);
alter table brian_ew_real.class_scope enable row level security;
alter table brian_ew_real.class_access enable row level security;
alter table brian_ew_real.cases enable row level security;
alter table brian_ew_real.measurements enable row level security;
alter table brian_ew_real.reviews enable row level security;
alter table brian_ew_real.plans enable row level security;
alter table brian_ew_real.sessions enable row level security;
alter table brian_ew_real.class_scope force row level security;
alter table brian_ew_real.class_access force row level security;
alter table brian_ew_real.cases force row level security;
alter table brian_ew_real.measurements force row level security;
alter table brian_ew_real.reviews force row level security;
alter table brian_ew_real.plans force row level security;
alter table brian_ew_real.sessions force row level security;
revoke all on all tables in schema brian_ew_real from public,anon,authenticated,service_role;
revoke all on all sequences in schema brian_ew_real from public,anon,authenticated,service_role;
revoke all on type brian_ew_real.score from public,anon,authenticated,service_role;

commit;
