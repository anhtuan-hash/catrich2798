begin;
create or replace function private.av_demo_native_report_history(p_year text default '2026–2027')
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare target uuid; dept text; year_start integer;
begin
 if public.av_admin_observer_read('access')->>'allowed' is distinct from 'true' then raise exception 'Observer access denied' using errcode='42501';end if;
 select g.source_id into target from private.av_admin_observer_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.email='demo@accounts.brianenglish.studio' and v.username='demo' and v.role='teacher' and v.approved and v.must_change_password is false and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved;
 if target is null then raise exception 'Observer access denied' using errcode='42501';end if;
 if coalesce(p_year,'') !~ '^20[0-9]{2}[-–]20[0-9]{2}$' then raise exception 'Invalid school year';end if;
 year_start:=left(p_year,4)::integer;
 select department_id into dept from public.department_teacher_sync where department_head_id=target order by source_updated_at desc,department_id limit 1;
 return jsonb_build_object(
 'department',(select jsonb_build_object('id',department_id,'name',department_name) from public.department_teacher_sync where department_head_id=target and department_id=dept limit 1),
 'members',coalesce((select jsonb_agg(coalesce((select jsonb_object_agg(k,v) from jsonb_each(s.member) t(k,v) where k in ('staffCode','role','status','qualification','degreeMajor','professionalTitle','teachingGrades','teachingClasses','teachingSubject','homeroomClass','weeklyPeriods','contractType','joinedAt')),'{}'::jsonb)||jsonb_build_object('id',coalesce(s.member->>'id',s.teacher_id::text),'teacherAccountId',s.teacher_id,'account',jsonb_build_object('id',s.teacher_id,'name',coalesce(nullif(to_jsonb(p)->>'full_name',''),nullif(to_jsonb(p)->>'name',''),nullif(s.member->>'name',''),'Giáo viên'),'email',p.email,'role',p.role))) from public.department_teacher_sync s join public.profiles p on p.id=s.teacher_id where s.department_head_id=target and s.department_id=dept),'[]'::jsonb),
 'reports',coalesce((select jsonb_agg(jsonb_build_object('id',r.id,'teacherId',r.teacher_id,'departmentId',r.department_id,'reportMonth',to_char(r.report_month,'YYYY-MM'),'schoolYear',r.school_year,'status',r.status,'professionalStats',coalesce((select jsonb_object_agg(k,v) from jsonb_each(case when jsonb_typeof(r.payload->'professionalStats')='object' then r.payload->'professionalStats' else '{}'::jsonb end) t(k,v) where k in ('observations','demonstrations','seminars','itApplications','digitalRepository') and jsonb_typeof(v) in ('number','string')),'{}'::jsonb),'hasRecommendation',nullif(trim(r.payload->>'recommendationNarrative'),'') is not null,'submittedAt',r.submitted_at,'reviewedAt',r.reviewed_at,'updatedAt',r.updated_at) order by r.report_month,r.updated_at desc)
 from public.department_monthly_reports r where r.department_head_id=target and r.department_id=dept and r.report_month>=make_date(year_start,8,1) and r.report_month<make_date(year_start+1,8,1)),'[]'::jsonb));
end;
$fn$;
revoke all on function private.av_demo_native_report_history(text) from public,anon,authenticated;
grant execute on function private.av_demo_native_report_history(text) to authenticated;
create or replace function public.av_demo_native_report_history(p_year text default '2026–2027')
returns jsonb language sql stable security invoker set search_path='' as $wrap$
select private.av_demo_native_report_history(p_year);
$wrap$;
revoke all on function public.av_demo_native_report_history(text) from public,anon,authenticated;
grant execute on function public.av_demo_native_report_history(text) to authenticated;
commit;
