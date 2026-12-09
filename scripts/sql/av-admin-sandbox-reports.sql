-- Report and practice snapshot: only the designated source administrator's scope.
create or replace function private.av_admin_sandbox_reports()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
declare target uuid;
begin
 select g.source_id into target from private.av_admin_sandbox_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return jsonb_build_object(
 'department_team_workspaces',coalesce((select jsonb_agg(jsonb_build_object('owner_id','offline-demo-admin','updated_at',w.updated_at,'payload',jsonb_build_object('version',2,'activeDepartmentId',w.payload->'activeDepartmentId','preferences',w.payload->'preferences','departments',
 coalesce((select jsonb_agg(jsonb_build_object('id',d->'id','name',d->'name','shortName',d->'shortName','schoolLevel',d->'schoolLevel','subject',d->'subject','color',d->'color','description',d->'description','headAccountId','offline-demo-admin','members',
 coalesce((select jsonb_agg(coalesce((select jsonb_object_agg(k,v) from jsonb_each(m) kv(k,v) where k in ('id','role','teachingSubject','teachingGrades','teachingClasses','weeklyPeriods','homeroomClass','employmentType','contractType','professionalTitle','teacherRank','qualification','degreeMajor','trainingInstitution','graduationYear','yearsOfExperience','additionalDuties','status')),'{}'::jsonb) || jsonb_build_object('teacherAccountId',case when m->>'teacherAccountId'=target::text then 'offline-demo-admin' else m->>'teacherAccountId' end)) from jsonb_array_elements(case when jsonb_typeof(d->'members')='array' then d->'members' else '[]'::jsonb end) m),'[]'::jsonb),
 'assignments',d->'assignments','documentRequirements',d->'documentRequirements','absences','[]'::jsonb,'evaluations','[]'::jsonb)) from jsonb_array_elements(case when jsonb_typeof(w.payload->'departments')='array' then w.payload->'departments' else '[]'::jsonb end) d),'[]'::jsonb)))) from public.department_team_workspaces w where w.owner_id=target),'[]'::jsonb),
 'report_directory',coalesce((select jsonb_agg(to_jsonb(t)) from (select case when p.id=target then 'offline-demo-admin' else p.id::text end as id,p.full_name,p.role,p.approved from public.profiles p where p.approved and (p.id=target or exists(select 1 from public.department_teacher_sync s where s.department_head_id=target and s.teacher_id=p.id))) t),'[]'::jsonb),
 'department_monthly_reports',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as department_head_id,department_id,case when teacher_id=target then 'offline-demo-admin' else teacher_id::text end as teacher_id,report_month,school_year,status,payload,reviewer_comment,submitted_at,reviewed_at,created_at,updated_at from public.department_monthly_reports where department_head_id=target limit 500) t),'[]'::jsonb),
 'department_monthly_report_settings',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as department_head_id,department_id,report_month,deadline_at,created_at,updated_at from public.department_monthly_report_settings where department_head_id=target limit 500) t),'[]'::jsonb),
 'bes_learning_report_tasks',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,campaign_id,'offline-demo-admin'::text as head_id,department_id,case when teacher_id=target then 'offline-demo-admin' else teacher_id::text end as teacher_id,report_kind,period,due_at,notify_enabled,notified_read_at,status,payload,reviewer_comment,submitted_at,reviewed_at,created_at,updated_at from public.bes_learning_report_tasks where head_id=target limit 400) t),'[]'::jsonb),
 'bes_learning_report_deadlines',coalesce((select jsonb_agg(to_jsonb(t)) from (select 'offline-demo-admin'::text as head_id,department_id,report_kind,period,due_at,cleared,updated_at from public.bes_learning_report_deadlines where head_id=target limit 400) t),'[]'::jsonb),
 'bes_learning_report_sessions',coalesce((select jsonb_agg(to_jsonb(s)||jsonb_build_object('teacher_id',case when s.teacher_id=target then 'offline-demo-admin' else s.teacher_id::text end)) from public.bes_learning_report_sessions s join public.bes_learning_report_tasks t on t.id=s.task_id where t.head_id=target),'[]'::jsonb),
 'assessment_practice_sets',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,visibility,title,status,settings,grade,school_year,created_at,updated_at from public.assessment_practice_sets where owner_id=target limit 100) t),'[]'::jsonb),
 'assessment_practice_items',coalesce((select jsonb_agg(to_jsonb(j)) from public.assessment_practice_items j join public.assessment_practice_sets t on t.id=j.practice_id join public.assessment_items i on i.id=j.item_id where t.owner_id=target and i.owner_id=target),'[]'::jsonb)
 );
end $func$;
revoke all on function private.av_admin_sandbox_reports() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_reports() to authenticated;
create or replace function public.av_admin_sandbox_seed_v2()
returns jsonb language plpgsql stable security invoker set search_path='' as $func$
declare s jsonb;
begin
 s:=public.av_admin_sandbox_seed();
 s:=jsonb_set(s,'{presentation}',(s->'presentation')||private.av_admin_sandbox_bank()||private.av_admin_sandbox_reports());
 if octet_length(s::text)>12582912 then raise exception 'Sandbox snapshot exceeds safe size' using errcode='54000'; end if;
 return s;
end $func$;
revoke all on function public.av_admin_sandbox_seed_v2() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed_v2() to authenticated;
