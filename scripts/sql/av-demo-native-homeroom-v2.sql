-- Native homeroom observer: exact assigned class, restricted to DEMO.
begin;
create or replace function private.av_demo_native_homeroom()
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare subject_id uuid; result jsonb;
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
 select jsonb_build_object('workspaces',coalesce(jsonb_agg(x.workspace order by x.school_year desc,x.class_name,x.updated_at desc),'[]'::jsonb))
 into result from (
  select w.school_year,w.class_name,w.updated_at,
    private.av_admin_sandbox_workspace(w.payload,w.workspace_id,w.class_name,w.school_year,'homeroom') || jsonb_build_object(
      'updatedAt',w.updated_at,
      'conductSettings',coalesce((select jsonb_object_agg(k,v) from jsonb_each(case when jsonb_typeof(w.payload->'conductSettings')='object' then w.payload->'conductSettings' else '{}'::jsonb end) t(k,v)
        where k in ('weeklyBaseScore','academicCalendar','academicCalendarMode','academicPlanId','periodRanges','thresholds','carryBonusCap','autoLockWeeks','lockDay','lockTime')),'{}'::jsonb),
      'conductCustomRules',coalesce((select jsonb_agg(jsonb_build_object('id',r->>'id','code',r->>'code','title',r->>'title','category',r->>'category','severity',r->>'severity','personalDeduction',r->'personalDeduction','active',r->'active','description',r->>'description','reference',r->>'reference','effectiveDate',r->>'effectiveDate','source',r->>'source')) from jsonb_array_elements(case when jsonb_typeof(w.payload->'conductCustomRules')='array' then w.payload->'conductCustomRules' else '[]'::jsonb end) r),'[]'::jsonb),
      'conductWeekSummaries',coalesce((select jsonb_agg(jsonb_build_object(
        'id',s->>'id','weekStart',s->>'weekStart','weekEnd',s->>'weekEnd','status',s->>'status','lockedAt',s->>'lockedAt','automatic',s->'automatic',
        'rows',coalesce((select jsonb_agg(jsonb_build_object('studentId',r->>'studentId','baseScore',r->'baseScore','classification',r->'classification','critical',r->'critical','recordIds',r->'recordIds','score',r->'score','totalBonus',r->'totalBonus','totalDeduction',r->'totalDeduction')) from jsonb_array_elements(case when jsonb_typeof(s->'rows')='array' then s->'rows' else '[]'::jsonb end) r),'[]'::jsonb)))
        from jsonb_array_elements(case when jsonb_typeof(w.payload->'conductWeekSummaries')='array' then w.payload->'conductWeekSummaries' else '[]'::jsonb end) s),'[]'::jsonb),
      'attendanceLocks',coalesce((select jsonb_object_agg(k,jsonb_build_object('locked',v->'locked','lockedAt',v->>'lockedAt')) from jsonb_each(case when jsonb_typeof(w.payload->'attendanceLocks')='object' then w.payload->'attendanceLocks' else '{}'::jsonb end) t(k,v)),'{}'::jsonb)
    ) as workspace
  from public.bes_homeroom_workspaces w
  where w.owner_id=subject_id and w.status='active'
    and exists(select 1 from public.department_teacher_sync s
      where s.teacher_id=subject_id and lower(trim(s.member->>'homeroomClass'))=lower(trim(w.class_name)))
 ) x;
 return result;
end;
$fn$;
revoke all on function private.av_demo_native_homeroom() from public,anon,authenticated;
grant execute on function private.av_demo_native_homeroom() to authenticated;
create or replace function public.av_demo_native_homeroom()
returns jsonb language sql stable security invoker set search_path='' as $wrap$
select private.av_demo_native_homeroom();
$wrap$;
revoke all on function public.av_demo_native_homeroom() from public,anon,authenticated;
grant execute on function public.av_demo_native_homeroom() to authenticated;
commit;
