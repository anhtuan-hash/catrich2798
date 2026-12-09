begin;
create or replace function private.av_demo_native_question_bank(p_query text default '',p_grade text default '',p_cefr text default '',p_skill text default '',p_page integer default 1,p_page_size integer default 20)
returns jsonb language plpgsql stable security definer set search_path='' as $fn$
declare target uuid; page_size integer:=case when p_page_size in (10,20,50) then p_page_size else 20 end; page_offset integer; needle text:=lower(left(trim(coalesce(p_query,'')),120));
begin
 if public.av_admin_observer_read('access')->>'allowed' is distinct from 'true' then raise exception 'Observer access denied' using errcode='42501';end if;
 select g.source_id into target from private.av_admin_observer_grants g
 join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.email='demo@accounts.brianenglish.studio' and v.username='demo' and v.role='teacher' and v.approved and v.must_change_password is false and a.email='anhtuan@pek.edu.vn' and a.role='admin' and a.approved;
 if target is null then raise exception 'Observer access denied' using errcode='42501';end if;
 page_offset:=(greatest(1,least(coalesce(p_page,1),10000))-1)*page_size;
 return (with owned as (
  select id,bundle_id,bundle_position,status,question_type,stem,options,correct_answer,explanation,skill,cefr,topic,cognitive_level,difficulty,grade,unit_name,school_year,grammar_point,tags,source_kind,created_at,updated_at
  from public.assessment_items where owner_id=target
 ), filtered as (
  select * from owned o where (coalesce(p_grade,'')='' or o.grade::text=p_grade)
   and (coalesce(p_cefr,'')='' or upper(o.cefr)=upper(p_cefr))
   and (coalesce(p_skill,'')='' or lower(o.skill)=lower(p_skill))
   and (needle='' or strpos(lower(concat_ws(' ',o.stem,o.topic,o.grammar_point,o.skill,array_to_string(o.tags,' '))),needle)>0)
 ), paged as (select * from filtered order by updated_at desc nulls last,id limit page_size offset page_offset)
 select jsonb_build_object('rows',coalesce((select jsonb_agg(to_jsonb(x) order by x.updated_at desc nulls last,x.id) from paged x),'[]'::jsonb),'filteredCount',(select count(*) from filtered),
 'stats',jsonb_build_object('total',(select count(*) from owned),'chatgpt',(select count(*) from owned where source_kind like 'chatgpt%'),'bundles',(select count(*) from public.assessment_bundles where owner_id=target),'tests',(select count(*) from public.assessment_tests where owner_id=target)),
 'skills',(select jsonb_object_agg(k,(select count(*) from owned where lower(skill)=lower(k))) from unnest(array['Reading','Vocabulary','Grammar','Listening','Speaking','Writing']) k)));
end;
$fn$;
revoke all on function private.av_demo_native_question_bank(text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function private.av_demo_native_question_bank(text,text,text,text,integer,integer) to authenticated;
create or replace function public.av_demo_native_question_bank(p_query text default '',p_grade text default '',p_cefr text default '',p_skill text default '',p_page integer default 1,p_page_size integer default 20)
returns jsonb language sql stable security invoker set search_path='' as $wrap$
select private.av_demo_native_question_bank(p_query,p_grade,p_cefr,p_skill,p_page,p_page_size);
$wrap$;
revoke all on function public.av_demo_native_question_bank(text,text,text,text,integer,integer) from public,anon,authenticated;
grant execute on function public.av_demo_native_question_bank(text,text,text,text,integer,integer) to authenticated;
commit;
