-- Run only on a staging database after applying av-admin-observer-readonly.sql.
-- No changes to real user profiles. Disabled-by-default access tests.
begin;
do $$
begin
  if has_function_privilege('anon','public.av_admin_observer_read(text,text,text,text,integer)','EXECUTE') then
    raise exception 'FAIL: anonymous execution';
  end if;
  if not has_function_privilege('authenticated','public.av_admin_observer_read(text,text,text,text,integer)','EXECUTE') then
    raise exception 'FAIL: authenticated wrapper unavailable';
  end if;
  if has_table_privilege('authenticated','private.av_admin_observer_grants','SELECT,INSERT,UPDATE,DELETE') then
    raise exception 'FAIL: direct grants table access';
  end if;
  if exists(select 1 from private.av_admin_observer_grants g join public.profiles p on p.id=g.observer_id
    where p.email <> 'demo@accounts.brianenglish.studio' or g.active) then
    raise exception 'FAIL: unexpected or active observer grant';
  end if;
end $$;
select set_config('request.jwt.claim.sub',(select id::text from public.profiles where email='demo@accounts.brianenglish.studio'),true);
set local role authenticated;
do $$
begin
  if public.av_admin_observer_read('access')->>'allowed' is distinct from 'false' then
    raise exception 'FAIL: disabled demo access';
  end if;
  begin
    perform public.av_admin_observer_read('classes');
    raise exception 'FAIL: disabled demo retrieved data';
  exception when insufficient_privilege then null;
  end;
end $$;
reset role;
-- An arbitrary authenticated ID not associated with any observer.
select set_config('request.jwt.claim.sub','00000000-0000-4000-8000-000000000001',true);
set local role authenticated;
do $$
begin
  if public.av_admin_observer_read('access')->>'allowed' is distinct from 'false' then
    raise exception 'FAIL: unrelated identity granted access';
  end if;
  begin
    perform public.av_admin_observer_read('question-bank',null,null,null,0);
    raise exception 'FAIL: unrelated identity retrieved data';
  exception when insufficient_privilege then null;
  end;
end $$;
rollback;
