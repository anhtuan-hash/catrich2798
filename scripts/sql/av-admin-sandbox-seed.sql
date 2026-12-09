-- Sandbox seed: explicit grant and read-only projection. Apply only after the
-- dedicated static host passes browser isolation checks. No live account or role elevation.
create table if not exists private.av_admin_sandbox_grants (
  observer_id uuid primary key references public.profiles(id) on delete cascade,
  source_id uuid not null references public.profiles(id) on delete cascade,
  active boolean not null default false,
  check(observer_id <> source_id)
);
alter table private.av_admin_sandbox_grants enable row level security;
revoke all on private.av_admin_sandbox_grants from public,anon,authenticated;

create or replace function private.av_admin_sandbox_workspace(p jsonb, p_id text, p_name text, p_year text, p_kind text)
returns jsonb language sql immutable security invoker set search_path='' as $$
select jsonb_build_object(
 'id',p_id,'status','active','semester',coalesce(p->>'semester','Học kỳ I'),
 'classProfile',jsonb_build_object('className',p_name,'schoolYear',p_year,
  'classType',p_kind,'grade',p->'classProfile'->>'grade','room',p->'classProfile'->>'room',
  'schoolName',p->'classProfile'->>'schoolName','adviserName',p->'classProfile'->>'adviserName'),
 'settings',jsonb_build_object('privacyMode','device-only'),
 'students',coalesce((select jsonb_agg(jsonb_build_object(
    'id',s->>'id','fullName',s->>'fullName','active',s->'active',
    'lifecycleStatus',s->>'lifecycleStatus','gender',s->>'gender'
  ) order by n) from jsonb_array_elements(case when jsonb_typeof(p->'students')='array' then p->'students' else '[]'::jsonb end) with ordinality t(s,n)),'[]'::jsonb),
 'learningGradebook',jsonb_build_object('version',p->'learningGradebook'->'version','activeSubject',p->'learningGradebook'->'activeSubject',
  'subjects',coalesce((select jsonb_object_agg(k,jsonb_build_object('name',v->>'name','semesters',v->'semesters'))
  from jsonb_each(case when jsonb_typeof(p->'learningGradebook'->'subjects')='object' then p->'learningGradebook'->'subjects' else '{}'::jsonb end) x(k,v)),'{}'::jsonb)),
 'attendance',case when p_kind='homeroom' then coalesce((select jsonb_object_agg(d.day,coalesce((select jsonb_object_agg(a.student,jsonb_build_object('status',a.cell->>'status','markedAt',a.cell->>'markedAt'))
   from jsonb_each(case when jsonb_typeof(d.cells)='object' then d.cells else '{}'::jsonb end) a(student,cell)),'{}'::jsonb))
   from jsonb_each(case when jsonb_typeof(p->'attendance')='object' then p->'attendance' else '{}'::jsonb end) d(day,cells)),'{}'::jsonb) else '{}'::jsonb end,
 'conductRecords',case when p_kind='homeroom' then coalesce((select jsonb_agg(jsonb_build_object('id',r->>'id','studentId',r->>'studentId','date',r->>'date','title',r->>'title','status',r->>'status','category',r->>'category','ruleId',r->>'ruleId','entryType',r->>'entryType','deduction',r->'deduction','bonus',r->'bonus')) from jsonb_array_elements(case when jsonb_typeof(p->'conductRecords')='array' then p->'conductRecords' else '[]'::jsonb end) t(r)),'[]'::jsonb) else '[]'::jsonb end
);
$$;
revoke all on function private.av_admin_sandbox_workspace(jsonb,text,text,text,text) from public,anon,authenticated;

create or replace function private.av_admin_sandbox_seed()
returns jsonb language plpgsql stable security definer set search_path='' as $$
declare target uuid; h jsonb; g jsonb;
begin
 select grant_row.source_id into target
 from private.av_admin_sandbox_grants grant_row
 join public.profiles observer on observer.id=grant_row.observer_id
 join public.profiles source on source.id=grant_row.source_id
 where grant_row.active and grant_row.observer_id=auth.uid()
 and observer.username='vanthanhpek' and observer.email='vanthanhpek@accounts.brianenglish.studio'
 and observer.approved and observer.must_change_password is false
 and source.email='anhtuan@pek.edu.vn' and source.approved and source.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 with assignments as (
  select distinct trim(member->>'homeroomClass') as name from public.department_teacher_sync
  where teacher_id=target and trim(member->>'homeroomClass')<>''
 ), chosen as (
  select distinct on(w.class_name) w.payload,w.workspace_id,w.class_name,w.school_year
  from public.bes_homeroom_workspaces w join assignments a on a.name=w.class_name
  where w.owner_id=target and w.status='active'
  order by w.class_name,(w.workspace_id='default'),w.updated_at desc
 )
 select coalesce(jsonb_agg(private.av_admin_sandbox_workspace(payload,workspace_id,class_name,school_year,'homeroom')),'[]'::jsonb) into h from chosen;
 with assignments as (
  select distinct trim(v.name) as name from public.department_teacher_sync s cross join lateral
  jsonb_array_elements_text(case when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses' else '[]'::jsonb end) v(name)
  where s.teacher_id=target and trim(v.name)<>''
 ), chosen as (
  select distinct on(w.class_name) w.payload,w.workspace_id,w.class_name,w.school_year
  from public.bes_gradebook_workspaces w join assignments a on a.name=w.class_name
  where w.owner_id=target and w.status='active'
  order by w.class_name,(w.workspace_id='default'),w.updated_at desc
 )
 select coalesce(jsonb_agg(private.av_admin_sandbox_workspace(payload,workspace_id,class_name,school_year,'subject')),'[]'::jsonb) into g from chosen;
 return jsonb_build_object('version',1,'capturedAt',statement_timestamp(),'homeroom',h,'gradebook',g);
end; $$;
revoke all on function private.av_admin_sandbox_seed() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_seed() to authenticated;
create or replace function public.av_admin_sandbox_seed()
returns jsonb language sql stable security invoker set search_path='' as $$ select private.av_admin_sandbox_seed(); $$;
revoke all on function public.av_admin_sandbox_seed() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed() to authenticated;

-- Intentionally provision disabled. Activation is a separate release gate.
insert into private.av_admin_sandbox_grants(observer_id,source_id,active)
select v.id,a.id,false from public.profiles v cross join public.profiles a
where v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and v.approved
 and a.email='anhtuan@pek.edu.vn' and a.approved and a.role='admin'
on conflict(observer_id) do nothing;
