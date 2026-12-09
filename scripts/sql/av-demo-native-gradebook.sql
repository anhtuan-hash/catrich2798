-- Independent DEMO observer projection. Does not modify the existing sandbox.
begin;
create or replace function private.av_demo_native_gradebook()
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare subject_id uuid;
begin
 if public.av_admin_observer_read('access')->>'allowed' is distinct from 'true' then
   raise exception 'Observer access denied' using errcode='42501';
 end if;
 select g.source_id into subject_id
 from private.av_admin_observer_grants g
 join public.profiles v on v.id=g.observer_id
 join public.profiles a on a.id=g.source_id
 where g.observer_id=auth.uid() and g.active and v.username='demo'
 and v.email='demo@accounts.brianenglish.studio' and v.role='teacher'
 and v.approved and v.must_change_password is false
 and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved;
 if subject_id is null then raise exception 'Observer access denied' using errcode='42501'; end if;
 return jsonb_build_object('assignments',coalesce((
   select jsonb_agg(jsonb_build_object('departmentId',x.department_id,'className',x.class_name,'subject',x.subject) order by x.class_name,x.subject)
   from (select distinct s.department_id,trim(c.name) as class_name,coalesce(nullif(trim(s.member->>'teachingSubject'),''),'Tiếng Anh') as subject
   from public.department_teacher_sync s
   cross join lateral jsonb_array_elements_text(case when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses' else '[]'::jsonb end) c(name)
   where s.teacher_id=subject_id and trim(c.name)<>'') x
 ),'[]'::jsonb),'workspaces',coalesce((
   select jsonb_agg(private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'subject')
      || jsonb_build_object('teachingSubject',w.payload->'classProfile'->>'teachingSubject','updatedAt',w.updated_at))
   from public.bes_gradebook_workspaces w
   where w.owner_id=subject_id and w.status='active' and exists(
     select 1 from public.department_teacher_sync s
     cross join lateral jsonb_array_elements_text(case when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses' else '[]'::jsonb end) c(name)
     where s.teacher_id=subject_id and lower(trim(c.name))=lower(trim(w.class_name))
   )
 ),'[]'::jsonb));
end;
$fn$;
revoke all on function private.av_demo_native_gradebook() from public,anon,authenticated;
grant execute on function private.av_demo_native_gradebook() to authenticated;
create or replace function public.av_demo_native_gradebook()
returns jsonb language sql stable security invoker set search_path='' as $wrap$
select private.av_demo_native_gradebook();
$wrap$;
revoke all on function public.av_demo_native_gradebook() from public,anon,authenticated;
grant execute on function public.av_demo_native_gradebook() to authenticated;
commit;
