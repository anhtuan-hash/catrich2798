-- Transactional proof using an approved teacher, another approved teacher,
-- an approved admin, and an unapproved teacher. No auth/profile changes.
-- This test only runs against a newly empty simulation table.
begin;
select set_config('brian.qa.teacher', (select id::text from public.profiles where role='teacher' and approved and (coalesce(permissions->>'mode','all')<>'custom' or (permissions->'allowed') ? 'route:early-warning') order by id limit 1),true);
select set_config('brian.qa.other', (select id::text from public.profiles where role='teacher' and approved and id::text<>current_setting('brian.qa.teacher') order by id limit 1),true);
select set_config('brian.qa.admin', (select id::text from public.profiles where role='admin' and approved order by id limit 1),true);
select set_config('brian.qa.unapproved', (select id::text from public.profiles where not approved order by id limit 1),true);
do $$ begin
  if exists(select 1 from public.bes_early_warning_sim_workspaces) then raise exception 'QA requires empty simulated storage'; end if;
  if current_setting('brian.qa.teacher')='' or current_setting('brian.qa.other')='' or current_setting('brian.qa.admin')='' or current_setting('brian.qa.unapproved')='' then raise exception 'Missing required test roles'; end if;
  if has_table_privilege('anon','public.bes_early_warning_sim_workspaces','SELECT') or has_table_privilege('anon','public.bes_early_warning_sim_summaries','SELECT') or has_table_privilege('authenticated','public.bes_early_warning_sim_summaries','INSERT') or has_table_privilege('authenticated','public.bes_early_warning_sim_workspaces','DELETE') then raise exception 'Unexpected grant'; end if;
end $$;
set local role authenticated;
select set_config('request.jwt.claim.sub',current_setting('brian.qa.teacher'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('brian.qa.teacher'),'role','authenticated')::text,true);
do $$
declare n int;
begin
  insert into public.bes_early_warning_sim_workspaces(owner_id,payload)
  values(auth.uid(), '{"reviews":{"PILOT-001":{"decision":"Xác nhận hỗ trợ","reason":"QA simulation","updatedAt":"2026-12-29T02:00:00.000Z"}},"plans":{"PILOT-001":{"tier":"Có mục tiêu","skill":"Nghe","objective":"QA simulation","reviewDate":"2027-01-29","status":"Đang can thiệp","notes":"","sessions":[{"date":"2026-12-29","score":"0","note":"QA session"}],"updatedAt":"2026-12-29T02:00:00.000Z"}}}'::jsonb);
  if not exists(select 1 from public.bes_early_warning_sim_summaries where owner_id=auth.uid() and reviewed=1 and confirmed=1 and planned=1 and active=1 and completed=0 and sessions=1) then raise exception 'Summary incorrect'; end if;
  update public.bes_early_warning_sim_workspaces set revision=2 where owner_id=auth.uid() and revision=1; get diagnostics n=row_count; if n<>1 then raise exception 'CAS update failed'; end if;
  update public.bes_early_warning_sim_workspaces set revision=2 where owner_id=auth.uid() and revision=1; get diagnostics n=row_count; if n<>0 then raise exception 'Stale CAS write accepted'; end if;
  begin update public.bes_early_warning_sim_workspaces set payload='{"reviews":{"PILOT-459":{}},"plans":{}}',revision=3 where owner_id=auth.uid(); raise exception 'Invalid ID accepted'; exception when check_violation then null; end;
  begin insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(current_setting('brian.qa.other')::uuid,'{"reviews":{},"plans":{}}'); raise exception 'Cross-owner insert accepted'; exception when insufficient_privilege then null; end;
end $$;
select set_config('request.jwt.claim.sub',current_setting('brian.qa.other'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('brian.qa.other'),'role','authenticated')::text,true);
do $$ declare n int; begin
  if exists(select 1 from public.bes_early_warning_sim_workspaces) or exists(select 1 from public.bes_early_warning_sim_summaries) then raise exception 'Teacher read data of another teacher'; end if;
  update public.bes_early_warning_sim_workspaces set revision=3 where owner_id=current_setting('brian.qa.teacher')::uuid; get diagnostics n=row_count; if n<>0 then raise exception 'Teacher modified foreign workspace'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('brian.qa.admin'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('brian.qa.admin'),'role','authenticated')::text,true);
do $$ begin
  if exists(select 1 from public.bes_early_warning_sim_workspaces) then raise exception 'Admin read private notes'; end if;
  if not exists(select 1 from public.bes_early_warning_sim_summaries where reviewed=1 and sessions=1) then raise exception 'Admin summary inaccessible'; end if;
end $$;
select set_config('request.jwt.claim.sub',current_setting('brian.qa.unapproved'),true);
select set_config('request.jwt.claims',jsonb_build_object('sub',current_setting('brian.qa.unapproved'),'role','authenticated')::text,true);
do $$ begin
  if exists(select 1 from public.bes_early_warning_sim_workspaces) or exists(select 1 from public.bes_early_warning_sim_summaries) then raise exception 'Unapproved read accepted'; end if;
  begin insert into public.bes_early_warning_sim_workspaces(owner_id,payload) values(auth.uid(),'{"reviews":{},"plans":{}}'); raise exception 'Unapproved write accepted'; exception when insufficient_privilege then null; end;
end $$;
reset role;
rollback;
select 'PASS: teacher own insert/update, CAS, invalid record rejection, cross-owner isolation, admin aggregate only, unapproved deny, grants; transaction rolled back' as result;
