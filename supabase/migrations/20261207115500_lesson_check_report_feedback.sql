-- Teacher-owned, current-year report feedback. Never changes assessment sessions or scores.
create table if not exists public.lesson_check_report_feedback (
  teacher_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  school_year text not null default public.bes_current_school_year(),
  class_name text not null check (char_length(class_name) between 1 and 80),
  student_ref text not null default '' check (char_length(student_ref)<=250),
  feedback text not null default '' check (char_length(feedback)<=1500),
  reinforcement text not null default '' check (char_length(reinforcement)<=1500),
  support text not null default '' check (char_length(support)<=1500),
  actions text not null default '' check (char_length(actions)<=1500),
  reassessment text not null default '' check (char_length(reassessment)<=1500),
  updated_at timestamptz not null default now(),
  primary key (teacher_id,school_year,class_name,student_ref),
  check (student_ref='' or support='')
);
alter table public.lesson_check_report_feedback enable row level security;
revoke all on public.lesson_check_report_feedback from public, anon, authenticated;
grant select,insert,update on public.lesson_check_report_feedback to authenticated;
create policy "teacher own assigned current feedback read" on public.lesson_check_report_feedback
for select to authenticated using (
 teacher_id=(select auth.uid()) and (select public.lesson_check_is_approved_user())
 and school_year=(select public.bes_current_school_year())
 and class_name in (select a.class_name from public.lesson_check_list_assigned_class_rosters() a)
);
create policy "teacher own assigned current feedback insert" on public.lesson_check_report_feedback
for insert to authenticated with check (
 teacher_id=(select auth.uid()) and (select public.lesson_check_is_approved_user())
 and school_year=(select public.bes_current_school_year())
 and class_name in (select a.class_name from public.lesson_check_list_assigned_class_rosters() a)
);
create policy "teacher own assigned current feedback update" on public.lesson_check_report_feedback
for update to authenticated using (
 teacher_id=(select auth.uid()) and (select public.lesson_check_is_approved_user())
 and school_year=(select public.bes_current_school_year())
 and class_name in (select a.class_name from public.lesson_check_list_assigned_class_rosters() a)
) with check (
 teacher_id=(select auth.uid()) and (select public.lesson_check_is_approved_user())
 and school_year=(select public.bes_current_school_year())
 and class_name in (select a.class_name from public.lesson_check_list_assigned_class_rosters() a)
);
create or replace function public.lesson_check_save_report_feedback(p_rows jsonb)
returns integer language plpgsql security invoker set search_path=pg_catalog,public as $$
declare
 v_uid uuid:=auth.uid();
 v_year text:=public.bes_current_school_year();
 v_row jsonb;
 v_class text;
 v_ref text;
 v_count integer:=0;
 v_rosters jsonb;
begin
 if v_uid is null or not public.lesson_check_is_approved_user() then raise exception 'Approved account required'; end if;
 if jsonb_typeof(p_rows) is distinct from 'array' or jsonb_array_length(p_rows)>2000 then raise exception 'Invalid feedback batch'; end if;
 select coalesce(jsonb_agg(jsonb_build_object('className',a.class_name,'students',coalesce(a.class_payload->'students','[]'::jsonb))),'[]'::jsonb) into v_rosters from public.lesson_check_list_assigned_class_rosters() a;
 for v_row in select value from jsonb_array_elements(p_rows) loop
  v_class:=btrim(coalesce(v_row->>'className',''));v_ref:=btrim(coalesce(v_row->>'studentRef',''));
  if v_row->>'schoolYear' is distinct from v_year then raise exception 'Wrong school year'; end if;
  if not exists (
   select 1 from jsonb_array_elements(v_rosters) a
   where a->>'className'=v_class and (
    v_ref='' or exists (
     select 1 from jsonb_array_elements(coalesce(a->'students','[]'::jsonb)) s
     where coalesce(nullif(btrim(s->>'id'),''),nullif(btrim(s->>'studentRef'),''),nullif(btrim(s->>'code'),''),nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'rosterPersonKey'),''))=v_ref
      and coalesce(s->>'active','true')<>'false' and coalesce(s->>'lifecycleStatus','')<>'deleted' and coalesce(s->>'deletedAt','')=''
    )
   )
  ) then raise exception 'Class/student outside assigned roster'; end if;
  insert into public.lesson_check_report_feedback as t
  (teacher_id,school_year,class_name,student_ref,feedback,reinforcement,support,actions,reassessment)
  values(v_uid,v_year,v_class,v_ref,coalesce(btrim(v_row->>'feedback'),''),coalesce(btrim(v_row->>'reinforcement'),''),coalesce(btrim(v_row->>'support'),''),coalesce(btrim(v_row->>'actions'),''),coalesce(btrim(v_row->>'reassessment'),''))
  on conflict(teacher_id,school_year,class_name,student_ref) do update set
   feedback=coalesce(nullif(excluded.feedback,''),t.feedback),
   reinforcement=coalesce(nullif(excluded.reinforcement,''),t.reinforcement),
   support=coalesce(nullif(excluded.support,''),t.support),
   actions=coalesce(nullif(excluded.actions,''),t.actions),
   reassessment=coalesce(nullif(excluded.reassessment,''),t.reassessment),
   updated_at=now();
  v_count:=v_count+1;
 end loop;
 return v_count;
end; $$;
revoke all on function public.lesson_check_save_report_feedback(jsonb) from public, anon;
grant execute on function public.lesson_check_save_report_feedback(jsonb) to authenticated;
