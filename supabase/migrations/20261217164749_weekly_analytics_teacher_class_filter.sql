CREATE OR REPLACE FUNCTION public.bes_weekly_learning_analytics_for_classes(p_year text, p_term text, p_week integer, p_grade text, p_class text, p_classes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10|11|12)[.][0-9]+$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'code'),''),lower(normalize(btrim(s->>'fullName'),NFC))) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.school_year=p_year and r.class_name=any(p_classes) and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and nullif(btrim(s->>'fullName'),'') is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,(i.opens_at is null or i.opens_at<=now()) as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5 and exists(select 1 from roster r where r.grade=i.grade)
), candidates as materialized (
 select r.practice_id,r.class_code,lower(normalize(btrim(r.student_name),NFC)) name_key,r.created_at as stamp,r.duration_seconds,r.score,r.max_score,1 as priority
 from public.weekly_practice_results r join lessons l on l.id=r.practice_id where r.created_at<=now()
 union all
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)),a.submitted_at,a.duration_seconds,a.score,a.max_score,0
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where a.submitted_at<=least(a.imported_at,now()) and (a.statistics_publish_at is null or a.statistics_publish_at<=now())
 and coalesce(a.recognition,'') !~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)'
 and coalesce(a.import_metadata->>'evidence_code','') !~* '^\s*SIM([-_:[:space:]]|$)'
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration from scope
)
select jsonb_build_object('summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where a.class_code=any(p_classes) and (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$
;
revoke all on function public.bes_weekly_learning_analytics_for_classes(text,text,integer,text,text,text[]) from public,anon;
grant execute on function public.bes_weekly_learning_analytics_for_classes(text,text,integer,text,text,text[]) to authenticated;

CREATE OR REPLACE FUNCTION public.bes_weekly_simulation_analytics_for_classes(p_year text, p_term text, p_week integer, p_grade text, p_class text, p_classes text[])
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
 SET enable_nestloop TO 'off'
AS $function$
declare output jsonb;
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 if p_year is null or p_year !~ '^[0-9]{4}-[0-9]{4}$' or p_term is null or p_term not in ('1','2') or p_week is null or p_week not between 0 and 21 or p_grade is null or p_grade not in ('','10','11','12') or p_class is null or (p_class<>'' and p_class !~ '^(10|11|12)[.][0-9]+$') or (p_grade<>'' and p_class<>'' and split_part(p_class,'.',1)<>p_grade) then raise exception 'Invalid analytics scope'; end if;
 with roster_raw as (
 select distinct r.grade,r.class_name,coalesce(nullif(btrim(s->>'rosterStudentId'),''),nullif(btrim(s->>'code'),''),lower(normalize(btrim(s->>'fullName'),NFC))) as sid,
 btrim(s->>'fullName') as name,lower(normalize(btrim(s->>'fullName'),NFC)) as name_key
 from public.bes_class_rosters r cross join lateral jsonb_array_elements(case when jsonb_typeof(r.students)='array' then r.students else '[]'::jsonb end) s
 where r.school_year=p_year and r.class_name=any(p_classes) and r.grade in ('10','11','12') and coalesce(s->>'active','true')='true' and coalesce(s->>'archivedAt','')='' and nullif(btrim(s->>'fullName'),'') is not null
), roster as materialized (
 select distinct on (class_name,sid) grade,class_name,sid,name,name_key from roster_raw order by class_name,sid,name
), names as (
 select class_name,name_key,min(sid) sid from roster group by class_name,name_key having count(*)=1
), lessons as materialized (
 select i.id,i.grade,i.day_index,substring(i.week_key from 'W([0-9]+)$')::integer as week,true as opened
 from public.weekly_practice_items i where i.school_year=p_year and i.status='published' and i.collect_results and i.week_key ~ ('^SY[0-9]+-HK'||p_term||'-W[0-9]+$') and i.day_index between 1 and 5 and exists(select 1 from roster r where r.grade=i.grade)
), candidates as materialized (
 select a.practice_id,a.class_code,lower(normalize(btrim(a.student_name),NFC)) name_key,a.submitted_at as stamp,a.duration_seconds,a.score,a.max_score,0 as priority
 from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id
 where (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)')
), latest as materialized (
 select distinct on (c.practice_id,c.class_code,n.sid) c.practice_id,c.class_code,n.sid,c.duration_seconds,
 case when c.max_score>0 and c.score between 0 and c.max_score then 10*c.score/c.max_score end as score
 from candidates c join names n on n.class_name=c.class_code and n.name_key=c.name_key
 order by c.practice_id,c.class_code,n.sid,c.stamp desc,c.priority desc
), roster_sizes as (
 select grade,class_name,count(*) as n from roster group by grade,class_name
), lesson_counts as (
 select grade,week,day_index,count(*) filter(where opened) as opened from lessons group by grade,week,day_index
), matched as materialized (
 select r.grade,r.class_name,r.sid,l.week,l.day_index,l.opened,a.score,a.duration_seconds
 from latest a join roster r on r.class_name=a.class_code and r.sid=a.sid join lessons l on l.id=a.practice_id and l.grade=r.grade
), completion_counts as (
 select grade,class_name,week,day_index,count(*) as completed,count(*) filter(where not opened) as early,sum(score) as score_sum,count(score) as score_n,sum(duration_seconds) as duration_sum,count(duration_seconds) as duration_n
 from matched group by grade,class_name,week,day_index
), fact as materialized (
 select r.grade,r.class_name,l.week,l.day_index,r.n*l.opened+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score_sum,coalesce(c.score_n,0) as score_n,c.duration_sum,coalesce(c.duration_n,0) as duration_n
 from roster_sizes r join lesson_counts l on l.grade=r.grade left join completion_counts c on c.grade=r.grade and c.class_name=r.class_name and c.week=l.week and c.day_index=l.day_index
), scope as materialized (
 select * from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week)
), scoped_roster as (
 select * from roster where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class)
), grade_assigned as (
 select grade,sum(opened) as assigned from lesson_counts where p_week=0 or week=p_week group by grade
), student_completed as (
 select class_name,sid,count(*) as completed,count(*) filter(where not opened) as early,round(avg(score),2) as score,round(avg(duration_seconds)) as duration
 from matched where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) and (p_week=0 or week=p_week) group by class_name,sid
), student_rows as materialized (
 select r.grade,r.class_name,r.sid,r.name,coalesce(g.assigned,0)+coalesce(c.early,0) as assigned,coalesce(c.completed,0) as completed,c.score,c.duration
 from scoped_roster r left join grade_assigned g on g.grade=r.grade left join student_completed c on c.class_name=r.class_name and c.sid=r.sid
), weekly as (
 select week,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score
 from fact where (p_grade='' or grade=p_grade) and (p_class='' or class_name=p_class) group by week
), daily as (
 select day_index,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from scope group by day_index
), compare_grade as (
 select grade as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) group by grade
), compare_class as (
 select class_name as label,sum(assigned) assigned,sum(completed) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score from fact where (p_week=0 or week=p_week) and (p_grade='' or grade=p_grade) group by class_name
), stats as (
 select coalesce(sum(assigned),0) assigned,coalesce(sum(completed),0) completed,round(sum(score_sum)/nullif(sum(score_n),0),2) score,round(sum(duration_sum)/nullif(sum(duration_n),0)) duration from scope
)
select jsonb_build_object('mode','simulation','summary',to_jsonb(stats)||jsonb_build_object('lessons',(select count(*) from lessons where (p_grade='' or grade=p_grade) and (p_class='' or grade=split_part(p_class,'.',1)) and (p_week=0 or week=p_week)),'students',(select count(*) from student_rows),'participants',(select count(*) from student_rows where completed>0),'missing',(select count(*) from student_rows where assigned>completed),'flagged',(select count(*) from public.weekly_practice_csv_imports a join lessons l on l.id=a.practice_id where a.class_code=any(p_classes) and (p_grade='' or l.grade=p_grade) and (p_class='' or a.class_code=p_class) and (p_week=0 or l.week=p_week) and (coalesce(a.recognition,'') ~* '(mô phỏng|simulation|synthetic|sandbox|giả định|kiểm thử)' or coalesce(a.import_metadata->>'evidence_code','') ~* '^\s*SIM([-_:[:space:]]|$)'))),
 'weekly',coalesce((select jsonb_agg(to_jsonb(w) order by w.week) from weekly w),'[]'::jsonb),
 'daily',coalesce((select jsonb_agg(to_jsonb(d) order by d.day_index) from daily d),'[]'::jsonb),
 'grades',coalesce((select jsonb_agg(to_jsonb(g) order by g.label) from compare_grade g),'[]'::jsonb),
 'classes',coalesce((select jsonb_agg(to_jsonb(c) order by c.label) from compare_class c),'[]'::jsonb),
 'class_options',coalesce((select jsonb_agg(c.class_name order by c.class_name) from (select distinct class_name from roster where p_grade='' or grade=p_grade)c),'[]'::jsonb),
 'students',coalesce((select jsonb_agg(to_jsonb(s) order by s.class_name,s.name,s.sid) from student_rows s),'[]'::jsonb)) into output from stats;
 return output;
end;
$function$
;
revoke all on function public.bes_weekly_simulation_analytics_for_classes(text,text,integer,text,text,text[]) from public,anon;
grant execute on function public.bes_weekly_simulation_analytics_for_classes(text,text,integer,text,text,text[]) to authenticated;

CREATE OR REPLACE FUNCTION public.bes_weekly_teacher_dashboard(p_year text, p_term text, p_week integer DEFAULT 0, p_grade text DEFAULT ''::text, p_class text DEFAULT ''::text, p_teacher uuid DEFAULT NULL::uuid)
 RETURNS jsonb
 LANGUAGE plpgsql
 SET search_path TO ''
AS $function$
declare teacher_options jsonb; selected_classes text[];
begin
 if auth.uid() is null or not coalesce(public.can_publish_department(),false) then raise exception 'Insufficient permissions' using errcode='42501'; end if;
 select coalesce(jsonb_agg(to_jsonb(t) order by t.name),'[]'::jsonb) into teacher_options from (
 select s.teacher_id as id,p.full_name as name,coalesce(array_agg(distinct c.class_name order by c.class_name) filter(where c.class_name ~ '^(10|11|12)[.][0-9]+$'),'{}'::text[]) classes
 from public.department_teacher_sync s join public.profiles p on p.id=s.teacher_id
 left join lateral jsonb_array_elements_text(case when jsonb_typeof(s.member->'teachingClasses')='array' then s.member->'teachingClasses' else '[]'::jsonb end) c(class_name) on true
 where p.approved=true and s.member->>'status'='active' and s.member->>'teachingSubject'='Tiếng Anh'
 group by s.teacher_id,p.full_name
 ) t;
 if p_teacher is null then return public.bes_weekly_dashboard_analytics(p_year,p_term,p_week,p_grade,p_class)||jsonb_build_object('teachers',teacher_options); end if;
 select array(select jsonb_array_elements_text(t->'classes')) into selected_classes from jsonb_array_elements(teacher_options)t where t->>'id'=p_teacher::text;
 if selected_classes is null then raise exception 'Teacher is outside available scope' using errcode='42501'; end if;
 return jsonb_build_object('official',public.bes_weekly_learning_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),'simulation',public.bes_weekly_simulation_analytics_for_classes(p_year,p_term,p_week,p_grade,p_class,selected_classes),'teachers',teacher_options,'teacher_classes',to_jsonb(selected_classes));
end;
$function$
;
revoke all on function public.bes_weekly_teacher_dashboard(text,text,integer,text,text,uuid) from public,anon;
grant execute on function public.bes_weekly_teacher_dashboard(text,text,integer,text,text,uuid) to authenticated;
