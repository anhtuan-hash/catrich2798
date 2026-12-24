create function brian_ti_guard.audit_assignments() returns table(account_id uuid,display_name text,class_name text,subject text,department_name text,homeroom_class text) language sql stable security definer set search_path='' as $$
select distinct p.id,coalesce(nullif(p.full_name,''),'Tài khoản Brian'),btrim(c),btrim(m.value->>'teachingSubject'),coalesce(d.value->>'name','Tổ chuyên môn'),coalesce(m.value->>'homeroomClass','')
from public.department_team_workspaces w
join public.profiles owner on owner.id=w.owner_id and owner.approved and lower(owner.role) in ('admin','department_head')
cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'departments')='array' then w.payload->'departments' else '[]'::jsonb end) d
cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value->'members')='array' then d.value->'members' else '[]'::jsonb end) m
cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.value->'teachingClasses')='array' then m.value->'teachingClasses' else '[]'::jsonb end) c
join public.profiles p on p.id::text=m.value->>'teacherAccountId' and p.approved
join public.profiles actor on actor.id=auth.uid() and actor.approved
where lower(actor.role) in ('admin','department_head','teacher')
and (p.id=actor.id or (lower(actor.role)='department_head' and w.owner_id=actor.id) or lower(actor.role)='admin')
and nullif(btrim(c),'') is not null and nullif(btrim(m.value->>'teachingSubject'),'') is not null
$$;
revoke all on function brian_ti_guard.audit_assignments() from public,anon,authenticated;
grant execute on function brian_ti_guard.audit_assignments() to authenticated;
create function public.brian_ti_audit_assignments() returns table(account_id uuid,display_name text,class_name text,subject text,department_name text,homeroom_class text) language sql stable security invoker set search_path='' as $$
 select * from brian_ti_guard.audit_assignments()
$$;
revoke all on function public.brian_ti_audit_assignments() from public,anon,authenticated;
grant execute on function public.brian_ti_audit_assignments() to authenticated;
