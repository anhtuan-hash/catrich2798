-- Versioned snapshot: legacy 4 MiB clients keep their existing RPC.
create or replace function private.av_admin_sandbox_bank()
returns jsonb language plpgsql stable security definer set search_path='' as $func$
declare target uuid;
begin
 select g.source_id into target from private.av_admin_sandbox_grants g join public.profiles v on v.id=g.observer_id join public.profiles a on a.id=g.source_id
 where g.active and g.observer_id=auth.uid() and v.approved and v.must_change_password is false and v.username='vanthanhpek' and v.email='vanthanhpek@accounts.brianenglish.studio' and a.approved and a.email='anhtuan@pek.edu.vn' and a.role='admin';
 if target is null then raise exception 'Sandbox access denied' using errcode='42501'; end if;
 return jsonb_build_object(
 'assessment_items',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,visibility,status,question_type,stem,options,correct_answer,explanation,skill,cefr,topic,cognitive_level,difficulty,source,usage_count,statistics,created_at,updated_at,bundle_id,bundle_position,grade,unit_name,school_year,grammar_point,tags,source_kind,source_reference,fingerprint,review_note,reviewed_at,archived_at from public.assessment_items where owner_id=target order by updated_at desc limit 10000) t),'[]'::jsonb),
 'assessment_bundles',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,visibility,title,bundle_type,context_text,instructions,topic,skill,grade,unit_name,school_year,source,source_kind,source_reference,status,fingerprint,metadata,created_at,updated_at,review_note,reviewed_at,archived_at from public.assessment_bundles where owner_id=target order by updated_at desc limit 3000) t),'[]'::jsonb),
 'assessment_blueprints',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,visibility,title,total_items,criteria,created_at,updated_at from public.assessment_blueprints where owner_id=target limit 500) t),'[]'::jsonb),
 'assessment_tests',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,blueprint_id,visibility,title,status,settings,created_at,updated_at,grade,school_year,tags,source_kind,source_reference,exam_batch_id from public.assessment_tests where owner_id=target limit 1000) t),'[]'::jsonb),
 'assessment_test_items',coalesce((select jsonb_agg(to_jsonb(j)) from public.assessment_test_items j join public.assessment_tests t on t.id=j.test_id join public.assessment_items i on i.id=j.item_id where t.owner_id=target and i.owner_id=target),'[]'::jsonb),
 'assessment_taxonomy_terms',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,visibility,kind,canonical_value,aliases,active,metadata,created_at,updated_at from public.assessment_taxonomy_terms where owner_id=target limit 1000) t),'[]'::jsonb),
 'assessment_exam_batches',coalesce((select jsonb_agg(to_jsonb(t)) from (select id,'offline-demo-admin'::text as owner_id,blueprint_id,title,requested_count,created_count,max_overlap,difficulty_tolerance,status,settings,summary,created_at,updated_at from public.assessment_exam_batches where owner_id=target limit 200) t),'[]'::jsonb)
 );
end $func$;
revoke all on function private.av_admin_sandbox_bank() from public,anon,authenticated;
grant execute on function private.av_admin_sandbox_bank() to authenticated;
create or replace function public.av_admin_sandbox_seed_v2()
returns jsonb language plpgsql stable security invoker set search_path='' as $func$
declare s jsonb;
begin
 s:=public.av_admin_sandbox_seed();
 s:=jsonb_set(s,'{presentation}',(s->'presentation')||private.av_admin_sandbox_bank());
 if octet_length(s::text)>12582912 then raise exception 'Sandbox snapshot exceeds safe size' using errcode='54000'; end if;
 return s;
end $func$;
revoke all on function public.av_admin_sandbox_seed_v2() from public,anon,authenticated;
grant execute on function public.av_admin_sandbox_seed_v2() to authenticated;
