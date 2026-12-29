-- Synthetic CI only; qa_schema.sql and exact live migration have been applied.
begin;
set local role authenticated;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000002',true);
insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}');
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000005',true);
do $$ begin
 if exists(select 1 from public.bes_early_warning_sim_workspaces) then raise exception 'Leader can read private workspaces'; end if;
 if (select count(*) from public.bes_early_warning_sim_summaries)<>1 or not exists(select 1 from public.bes_early_warning_sim_summaries where owner_id='00000000-0000-4000-8000-000000000001') then raise exception 'Leader scope mismatch'; end if;
 insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}');
 if (select count(*) from public.bes_early_warning_sim_summaries)<>2 then raise exception 'Own summary missing'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000006',true);
do $$ begin
 if (select count(*) from public.bes_early_warning_sim_summaries)<>1 or not exists(select 1 from public.bes_early_warning_sim_summaries where owner_id='00000000-0000-4000-8000-000000000002') then raise exception 'Other leader scope mismatch'; end if;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000007',true);
do $$ begin
 if exists(select 1 from public.bes_early_warning_sim_summaries) then raise exception 'Custom deny bypassed'; end if;
 begin insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}'); raise exception 'Route deny bypassed'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000008',true);
do $$ begin
 if exists(select 1 from public.bes_early_warning_sim_summaries) then raise exception 'Student read accepted'; end if;
 begin insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}'); raise exception 'Student write accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: TTCM scoped to own department, notes invisible, cross-department deny, explicit permission deny, student deny' as result;
