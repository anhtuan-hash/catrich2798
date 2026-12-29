-- Run after qa_schema.sql and simulation migration and field-pilot migration in isolated test db ONLY.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
do $$ declare n integer; begin
 select count(*) into n from public.bes_early_warning_real_setup; if n<>1 then raise exception 'teacher cannot read prep metadata'; end if;
 update public.bes_early_warning_real_setup set t0_date='2027-01-05',revision=2 where id=1;
 if found then raise exception 'teacher altered prep data'; end if;
 begin perform * from brian_ew_real.cases; raise exception 'teacher sees cases'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $$ begin
 if (select count(*) from public.bes_early_warning_real_setup)<>1 then raise exception 'head cannot read prep metadata'; end if;
 update public.bes_early_warning_real_setup set t0_date='2027-01-05',revision=2 where id=1;
 if found then raise exception 'head altered prep data'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000004',true);
do $$ begin if exists(select 1 from public.bes_early_warning_real_setup) then raise exception 'unapproved reads config';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000007',true);
do $$ begin if exists(select 1 from public.bes_early_warning_real_setup) then raise exception 'custom restricted reads config';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000008',true);
do $$ begin if exists(select 1 from public.bes_early_warning_real_setup) then raise exception 'student reads config';end if;end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000003',true);
do $$ begin
 update public.bes_early_warning_real_setup set t0_date='2027-01-05',approved_headcounts='{"10.1":0,"10.10":28}',revision=2 where id=1 and revision=1;
 if not found then raise exception 'admin cannot save';end if;
 if (select approved_headcounts from public.bes_early_warning_real_setup) <> '{"10.1":0,"10.10":28}'::jsonb then raise exception 'counts conflated';end if;
 update public.bes_early_warning_real_setup set revision=2 where id=1 and revision=1; if found then raise exception 'CAS stale update accepted';end if;
 begin update public.bes_early_warning_real_setup set revision=3,approved_headcounts='{"PILOT-001":1}' where id=1;raise exception 'invalid counts accepted';exception when check_violation then null;end;
 begin update public.bes_early_warning_real_setup set mode='ACTIVE',revision=3 where id=1;raise exception 'mode activation allowed';exception when insufficient_privilege then null;end;
 begin insert into brian_ew_real.cases(case_code,class_code) values ('REAL-DEADBEEF0123','10.1');raise exception 'admin wrote a real case';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role anon;
do $$ begin
 begin perform * from public.bes_early_warning_real_setup;raise exception 'anon reads config'; exception when insufficient_privilege then null;end;
 begin perform * from brian_ew_real.cases; raise exception 'anon sees cases';exception when insufficient_privilege then null;end;
end $$;
reset role;
set local role service_role;
do $$ begin
 begin perform * from brian_ew_real.cases; raise exception 'service API sees locked records';exception when insufficient_privilege then null;end;
end $$;
reset role;
rollback;
