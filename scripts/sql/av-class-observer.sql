-- Narrow delegated observation. Never grant the administrator role to the observer.
create table if not exists private.av_class_observer_grants (
 observer_id uuid primary key references public.profiles(id) on delete cascade,
 owner_id uuid not null references public.profiles(id) on delete cascade,
 active boolean not null default true,
 check (observer_id <> owner_id)
);
alter table private.av_class_observer_grants enable row level security;
revoke all on private.av_class_observer_grants from public, anon, authenticated;
create or replace function private.av_class_observation(p_kind text, p_class text default null)
returns jsonb language plpgsql stable security definer set search_path = '' as $$
declare
 actor uuid := auth.uid(); target uuid; rotated boolean; classes jsonb;
 ws jsonb; chosen text; updated timestamptz; people jsonb; grade_data jsonb;
begin
 if p_kind not in ('homeroom','gradebook') then raise exception 'Invalid kind' using errcode='22023'; end if;
 select g.owner_id, not coalesce(p.must_change_password,true)
 into target,rotated
 from private.av_class_observer_grants g
 join public.profiles p on p.id=g.observer_id
 join public.profiles o on o.id=g.owner_id
 where g.observer_id=actor and g.active and p.approved and o.approved and o.role='admin';
 if target is null then return jsonb_build_object('allowed',false,'classes','[]'::jsonb); end if;
 -- Derive visibility from actual synchronized assignments, not pre-created workspaces.
 with assigned as (
  select distinct trim(v.name) as name
  from public.department_teacher_sync s
  cross join lateral jsonb_array_elements_text(
    case when p_kind='homeroom' then jsonb_build_array(s.member->>'homeroomClass')
      when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses'
      else '[]'::jsonb end
  ) v(name)
  where s.teacher_id=target and trim(v.name)<>''
 )
 select coalesce(jsonb_agg(name order by name),'[]'::jsonb) into classes from assigned;
 if p_class is null then return jsonb_build_object('allowed',true,'rotationRequired',not rotated,'classes',classes); end if;
 if not (classes ? p_class) then raise exception 'Class not assigned' using errcode='42501'; end if;
 if not rotated then return jsonb_build_object('allowed',true,'rotationRequired',true,'classes',classes); end if;
 if p_kind='homeroom' then
  select w.payload,w.workspace_id,w.updated_at into ws,chosen,updated
  from public.bes_homeroom_workspaces w where w.owner_id=target and w.class_name=p_class and w.status='active'
  order by (w.workspace_id='default'), w.updated_at desc limit 1;
 else
  select w.payload,w.workspace_id,w.updated_at into ws,chosen,updated
  from public.bes_gradebook_workspaces w where w.owner_id=target and w.class_name=p_class and w.status='active'
  order by (w.workspace_id='default'), w.updated_at desc limit 1;
 end if;
 if ws is null then return jsonb_build_object('allowed',true,'classes',classes,'missing',true); end if;
 -- Explicitly project display fields. Never return portal PINs, contact data, backup payloads or tokens.
 select coalesce(jsonb_agg(jsonb_build_object('id',s->>'id','name',s->>'fullName','active',s->'active') order by ord),'[]'::jsonb)
 into people from jsonb_array_elements(case when jsonb_typeof(ws->'students')='array' then ws->'students' else '[]'::jsonb end) with ordinality t(s,ord)
 where coalesce(s->>'lifecycleStatus','active') not in ('deleted','archived') and coalesce(s->>'active','true')<>'false';
 if p_kind='gradebook' then
  -- Only the gradebook score grids and labels, no workspace configuration or credentials.
  select coalesce(jsonb_object_agg(subject_key,jsonb_build_object('name',subject_data->>'name','semesters',subject_data->'semesters')),'{}'::jsonb)
  into grade_data from jsonb_each(case when jsonb_typeof(ws->'learningGradebook'->'subjects')='object' then ws->'learningGradebook'->'subjects' else '{}'::jsonb end) t(subject_key,subject_data);
 else
  grade_data:='{}'::jsonb;
 end if;
 return jsonb_build_object('allowed',true,'classes',classes,'className',p_class,'updatedAt',updated,'students',people,
 'grades',grade_data,
 'attendance',case when p_kind='homeroom' then coalesce((select jsonb_agg(jsonb_build_object('studentId',a.student_ref,'date',a.attendance_date,'session',a.session_name,'status',a.status) order by a.attendance_date desc) from (select student_ref,attendance_date,session_name,status from public.bes_homeroom_attendance where owner_id=target and workspace_id=chosen order by attendance_date desc limit 1000) a),'[]'::jsonb) else '[]'::jsonb end,
 'conduct',case when p_kind='homeroom' then coalesce((select jsonb_agg(jsonb_build_object('studentId',c->>'studentId','date',c->>'date','title',c->>'title','deduction',c->'deduction','bonus',c->'bonus') order by c->>'date' desc) from (select c from jsonb_array_elements(case when jsonb_typeof(ws->'conductRecords')='array' then ws->'conductRecords' else '[]'::jsonb end) t(c) order by c->>'date' desc limit 1000) x),'[]'::jsonb) else '[]'::jsonb end);
end;
$$;
revoke all on function private.av_class_observation(text,text) from public,anon,authenticated;
grant execute on function private.av_class_observation(text,text) to authenticated;
create or replace function public.av_class_observation(p_kind text,p_class text default null)
returns jsonb language sql stable security invoker set search_path='' as $$
 select private.av_class_observation(p_kind,p_class);
$$;
revoke all on function public.av_class_observation(text,text) from public,anon,authenticated;
grant execute on function public.av_class_observation(text,text) to authenticated;
