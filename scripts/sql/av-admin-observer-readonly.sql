-- DEMO admin observer: staged migration. Do not apply until UI and negative
-- authorization tests pass. No changes to existing RLS, teacher or admin roles.
begin;
create table if not exists private.av_admin_observer_grants (
  observer_id uuid primary key references public.profiles(id) on delete cascade,
  source_id uuid not null references public.profiles(id) on delete cascade,
  active boolean not null default false,
  check (observer_id <> source_id)
);
alter table private.av_admin_observer_grants enable row level security;
revoke all on private.av_admin_observer_grants from public, anon, authenticated;

-- Explicit, bounded read-only RPC. No arbitrary table name, user ID or SQL
-- from the client; never impersonates the source account.
create or replace function private.av_admin_observer_read(
  p_module text, p_workspace_id text default null, p_class_name text default null,
  p_school_year text default null, p_offset integer default 0
) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare target uuid; result jsonb;
  page_offset integer := greatest(0, least(coalesce(p_offset,0),100000));
begin
  select g.source_id into target
  from private.av_admin_observer_grants g
  join public.profiles v on v.id = g.observer_id
  join public.profiles a on a.id = g.source_id
  where g.active and g.observer_id = auth.uid()
    and v.username = 'demo' and v.email = 'demo@accounts.brianenglish.studio'
    and v.role = 'teacher' and v.approved and v.must_change_password is false
    and a.email = 'anhtuan@pek.edu.vn' and a.approved and a.role = 'admin';
  if p_module = 'access' then
    return jsonb_build_object('allowed', target is not null);
  end if;
  if target is null then
    raise exception 'Observer access denied' using errcode = '42501';
  end if;
  if p_module = 'classes' then
    return jsonb_build_object(
      'gradebook', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select workspace_id, class_name, school_year, updated_at
        from public.bes_gradebook_workspaces w
        where w.owner_id=target and w.status='active'
        order by school_year desc,class_name,updated_at desc limit 100
      ) x),'[]'::jsonb),
      'homeroom', coalesce((select jsonb_agg(to_jsonb(x)) from (
        select workspace_id, class_name, school_year, updated_at
        from public.bes_homeroom_workspaces w
        where w.owner_id=target and w.status='active'
        order by school_year desc,class_name,updated_at desc limit 100
      ) x),'[]'::jsonb)
    );
  elsif p_module = 'gradebook' then
    select private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'subject')
      into result from public.bes_gradebook_workspaces w
      where w.owner_id=target and w.status='active'
        and w.workspace_id=p_workspace_id and w.class_name=p_class_name
        and w.school_year is not distinct from p_school_year
      order by w.updated_at desc limit 1;
  elsif p_module = 'homeroom' then
    select private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'homeroom')
      into result from public.bes_homeroom_workspaces w
      where w.owner_id=target and w.status='active'
        and w.workspace_id=p_workspace_id and w.class_name=p_class_name
        and w.school_year is not distinct from p_school_year
      order by w.updated_at desc limit 1;
  elsif p_module = 'ttcm' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select department_id,department_name,department_short_name,member->>'teachingSubject' as subject,member->>'homeroomClass' as homeroom_class,member->'teachingClasses' as teaching_classes,member->'weeklyPeriods' as weekly_periods,source_updated_at
      from public.department_teacher_sync where department_head_id=target
      order by source_updated_at desc,teacher_id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.department_teacher_sync where department_head_id=target))
    into result;
  elsif p_module = 'reports' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,department_id,report_month,school_year,status,reviewer_comment,submitted_at,reviewed_at,updated_at
      from public.department_monthly_reports where department_head_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.department_monthly_reports where department_head_id=target))
    into result;
  elsif p_module = 'learning-reports' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,department_id,report_kind,period,due_at,status,reviewer_comment,submitted_at,reviewed_at,updated_at
      from public.bes_learning_report_tasks where head_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.bes_learning_report_tasks where head_id=target))
    into result;
  elsif p_module = 'lesson-check' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,title,book_key,grade,unit_no,unit_title,lesson_title,class_label,activity_type,focus_area,notes,created_at,updated_at
      from public.lesson_check_activities where created_by=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.lesson_check_activities where created_by=target))
    into result;
  elsif p_module = 'question-bank' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,question_type,stem,options,correct_answer,explanation,skill,cefr,topic,difficulty,grade,unit_name,status,updated_at
      from public.assessment_items where owner_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.assessment_items where owner_id=target))
    into result;
  elsif p_module = 'tests' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,title,status,grade,school_year,tags,visibility,created_at,updated_at
      from public.assessment_tests where owner_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.assessment_tests where owner_id=target))
    into result;
  elsif p_module = 'work-hub' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,title,description,item_type,status,priority,start_at,due_at,completed_at,updated_at
      from public.work_hub_items where owner_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.work_hub_items where owner_id=target))
    into result;
  elsif p_module = 'resources' then
    select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x)) from (
      select id,title,description,category,grade,school_year,unit_name,cefr,skills,tags,visibility,status,file_name,updated_at
      from public.resource_items where owner_id=target
      order by updated_at desc,id limit 50 offset page_offset
    ) x),'[]'::jsonb),'total',(select count(*) from public.resource_items where owner_id=target))
    into result;
  else
    raise exception 'Observer module not allowed' using errcode='22023';
  end if;
  if result is null then
    raise exception 'Workspace not found or unavailable' using errcode='42501';
  end if;
  return result;
end;
$$;
revoke all on function private.av_admin_observer_read(text,text,text,text,integer) from public,anon,authenticated;
grant execute on function private.av_admin_observer_read(text,text,text,text,integer) to authenticated;
create or replace function public.av_admin_observer_read(
  p_module text, p_workspace_id text default null, p_class_name text default null,
  p_school_year text default null, p_offset integer default 0
) returns jsonb language sql stable security invoker set search_path='' as $observer_wrapper$
  select private.av_admin_observer_read(p_module,p_workspace_id,p_class_name,p_school_year,p_offset);
$observer_wrapper$;
revoke all on function public.av_admin_observer_read(text,text,text,text,integer) from public,anon,authenticated;
grant execute on function public.av_admin_observer_read(text,text,text,text,integer) to authenticated;
-- Explicitly disabled by default. A separately reviewed activation must set
-- active=true for the specific verified observer/source pair only.
insert into private.av_admin_observer_grants(observer_id,source_id,active)
select v.id,a.id,false from public.profiles v cross join public.profiles a
where v.username='demo' and v.email='demo@accounts.brianenglish.studio'
  and v.role='teacher' and v.approved
  and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved
on conflict(observer_id) do nothing;
commit;
