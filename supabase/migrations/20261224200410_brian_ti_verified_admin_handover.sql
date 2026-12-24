-- An administrator is a valid collaboration recipient only when they manage the
-- class/subject in Brian Team, not merely because they have global admin access.
create or replace function brian_ti_guard.can_handover(p_recipient uuid,p_class text,p_subject text) returns boolean language sql stable security definer set search_path='' as $$
 select auth.uid() is not null and p_recipient<>auth.uid()
 and brian_ti_guard.scope_for(auth.uid(),p_class,p_subject)<>''
 and brian_ti_guard.scope_for(p_recipient,p_class,p_subject)<>''
 and (
   brian_ti_guard.scope_for(p_recipient,p_class,p_subject)<>'admin'
   or exists (
     select 1 from public.department_team_workspaces w
     cross join lateral jsonb_array_elements(case when jsonb_typeof(w.payload->'departments')='array' then w.payload->'departments' else '[]'::jsonb end) d
     cross join lateral jsonb_array_elements(case when jsonb_typeof(d.value->'members')='array' then d.value->'members' else '[]'::jsonb end) m
     cross join lateral jsonb_array_elements_text(case when jsonb_typeof(m.value->'teachingClasses')='array' then m.value->'teachingClasses' else '[]'::jsonb end) c
     where w.owner_id=p_recipient and lower(btrim(c))=lower(btrim(p_class))
       and lower(btrim(m.value->>'teachingSubject'))=lower(btrim(p_subject))
   )
 )
$$;
create or replace function brian_ti_guard.contacts(p_class text,p_subject text)
returns table(account_id uuid,display_name text,scope text) language sql stable security definer set search_path='' as $$
 select p.id,coalesce(nullif(p.full_name,''),'Tài khoản Brian'),
 case when brian_ti_guard.scope_for(p.id,p_class,p_subject)='admin' then 'leader' else brian_ti_guard.scope_for(p.id,p_class,p_subject) end
 from public.profiles p
 where p.id<>auth.uid() and p.approved and lower(p.role) in ('teacher','department_head','admin')
 and brian_ti_guard.can_handover(p.id,p_class,p_subject)
 order by p.full_name
$$;
