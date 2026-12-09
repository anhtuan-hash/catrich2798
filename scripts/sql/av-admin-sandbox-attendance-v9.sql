-- V9: bounded, read-only attendance aggregates and notification snapshot.
create or replace function private.av_admin_sandbox_attendance_v9()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
declare target uuid;
begin
 select g.source_id into target from private.av_admin_sandbox_grants g
 join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false
 and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio'
 and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return (
 with tasks as (
 select id,head_id,teacher_id,department_id,report_kind,period from public.bes_learning_report_tasks
 where head_id=target order by period desc,id limit 400
 ), links as (
 select distinct t.id as task_id,t.period,t.report_kind,c.id as class_id,c.class_name,c.subject,c.grade_level,c.school_year,c.active,b.attendance_teacher_name,
 (select count(*) from public.bes_extra_class_members m where m.class_id=c.id and m.active=true) as registered
 from tasks t join public.bes_learning_report_class_bindings b
 on b.head_id=t.head_id and b.teacher_id=t.teacher_id and b.report_kind=t.report_kind
 join public.bes_extra_classes c on c.id=b.class_id and c.class_type=t.report_kind
 where nullif(btrim(b.attendance_teacher_name),'') is not null
 and exists(select 1 from public.bes_extra_class_teachers ct where ct.class_id=c.id and lower(regexp_replace(btrim(ct.teacher_name),'\s+',' ','g'))=lower(regexp_replace(btrim(b.attendance_teacher_name),'\s+',' ','g')))
 ), sessions as (
 select distinct l.task_id,s.id,s.class_id,s.attendance_date,s.class_name,s.teacher_name,s.lesson_periods,s.total_students,s.present_count,s.absent_count,
 coalesce((select count(*) from public.bes_extra_attendance_records r where r.session_id=s.id and r.status='late'),0) as late_count
 from links l join public.bes_extra_attendance_sessions s on s.class_id=l.class_id
 and s.class_type=l.report_kind and s.session_status='completed'
 and s.attendance_date>=l.period and s.attendance_date<(l.period+interval '1 month')::date
 and lower(regexp_replace(btrim(s.teacher_name),'\s+',' ','g'))=lower(regexp_replace(btrim(l.attendance_teacher_name),'\s+',' ','g'))
 )
 select jsonb_build_object(
 'sandbox_attendance_snapshots',coalesce((select jsonb_agg(jsonb_build_object(
 'task_id',t.id,'period',to_char(t.period,'YYYY-MM'),
 'teacherId',case when t.teacher_id=target then 'offline-demo-admin' else t.teacher_id::text end,
 'classes',coalesce((select jsonb_agg(jsonb_build_object('id',l.class_id,'name',l.class_name,'subject',l.subject,'grade',l.grade_level,'schoolYear',l.school_year,'active',l.active,'instructorName',l.attendance_teacher_name,'registered',l.registered) order by l.class_name) from links l where l.task_id=t.id),'[]'::jsonb),
 'sessions',coalesce((select jsonb_agg(jsonb_build_object('id',s.id,'classId',s.class_id,'date',s.attendance_date,'className',s.class_name,'instructorName',s.teacher_name,'periods',s.lesson_periods,'expected',s.total_students,'present',s.present_count,'absent',s.absent_count,'late',s.late_count,'onTime',greatest(0,s.present_count-s.late_count),'note','') order by s.attendance_date,s.id) from sessions s where s.task_id=t.id),'[]'::jsonb)
 )) from tasks t),'[]'::jsonb),
 'work_hub_notifications',coalesce((select jsonb_agg(to_jsonb(n)) from (
 select id,'offline-demo-admin'::text as user_id,item_id,notification_type,title,body,read_at,created_at
 from public.work_hub_notifications where user_id=target order by created_at desc limit 100
 ) n),'[]'::jsonb)
 )
 );
end $func$;
revoke all on function private.av_admin_sandbox_attendance_v9() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_attendance_v9() to authenticated;
create or replace function public.av_admin_sandbox_seed_v2()
returns jsonb language plpgsql stable security invoker set search_path='' as $func$
declare s jsonb;
begin
 s:=public.av_admin_sandbox_seed();
 s:=jsonb_set(s,'{presentation}',(s->'presentation')||private.av_admin_sandbox_bank()||private.av_admin_sandbox_reports()||private.av_admin_sandbox_attendance_v9());
 if octet_length(s::text)>12582912 then raise exception 'Sandbox snapshot exceeds safe size' using errcode='54000'; end if;
 return s;
end $func$;
revoke all on function public.av_admin_sandbox_seed_v2() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed_v2() to authenticated;
